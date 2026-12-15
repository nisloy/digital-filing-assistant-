"""Admin Panel: statistics and PDF reports. Every route needs an administrator."""
import os
import re
import uuid
from datetime import date
from pathlib import Path
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.auth import get_current_admin
from app.core.database import get_db
from app.models.report import Report
from app.models.user import User
from app.services.report_data import build_stats
from app.services.report_pdf import SECTIONS, build_report_pdf

router = APIRouter()

REPORTS_DIR = Path("reports")
REPORTS_DIR.mkdir(exist_ok=True)


class ReportRequest(BaseModel):
    title: str = Field(default="System Report", max_length=120)
    sections: List[str]
    date_from: Optional[date] = None
    date_to: Optional[date] = None
    notes: str = Field(default="", max_length=2000)


class ReportOut(BaseModel):
    id: str
    title: str
    sections: List[str]
    date_from: Optional[date] = None
    date_to: Optional[date] = None
    size_bytes: int
    created_by_name: Optional[str] = None
    created_at: str


def _report_out(r: Report) -> ReportOut:
    return ReportOut(id=r.id, title=r.title, sections=r.sections or [], date_from=r.date_from, date_to=r.date_to,
                     size_bytes=r.size_bytes or 0, created_by_name=r.created_by_name,
                     created_at=r.created_at.isoformat() if r.created_at else "")


@router.get("/stats")
def get_stats(date_from: Optional[date] = None, date_to: Optional[date] = None,
              db: Session = Depends(get_db), admin: User = Depends(get_current_admin)):
    if date_from and date_to and date_from > date_to:
        raise HTTPException(status_code=400, detail="The start date must be before the end date.")
    stats = build_stats(db, date_from, date_to)
    stats.pop("documents", None)  # the panel doesn't need the full document list
    return stats


@router.get("/report-sections")
def list_sections(admin: User = Depends(get_current_admin)):
    return [{"id": sid, "title": t, "description": d} for sid, (t, d) in SECTIONS.items()]


@router.get("/reports", response_model=List[ReportOut])
def list_reports(db: Session = Depends(get_db), admin: User = Depends(get_current_admin)):
    return [_report_out(r) for r in db.query(Report).order_by(Report.created_at.desc()).all()]


@router.post("/reports", response_model=ReportOut)
def create_report(body: ReportRequest, db: Session = Depends(get_db), admin: User = Depends(get_current_admin)):
    title = body.title.strip() or "System Report"
    sections = [s for s in SECTIONS if s in set(body.sections)]
    if not sections:
        raise HTTPException(status_code=400, detail="Choose at least one section for the report.")
    if body.date_from and body.date_to and body.date_from > body.date_to:
        raise HTTPException(status_code=400, detail="The start date must be before the end date.")

    report_id = str(uuid.uuid4())
    path = REPORTS_DIR / f"{report_id}.pdf"
    stats = build_stats(db, body.date_from, body.date_to)
    try:
        build_report_pdf(str(path), title, sections, stats, admin.full_name, body.date_from, body.date_to,
                         body.notes.strip())
    except Exception as e:
        if path.exists():
            path.unlink()
        print(f"Report generation failed: {e}")
        raise HTTPException(status_code=500, detail="Could not generate the report. Please try again.")

    report = Report(id=report_id, title=title, sections=sections, date_from=body.date_from, date_to=body.date_to,
                    filepath=str(path), size_bytes=path.stat().st_size, created_by=admin.id,
                    created_by_name=admin.full_name)
    db.add(report)
    db.commit()
    db.refresh(report)
    return _report_out(report)


def _get_report(db: Session, report_id: str) -> Report:
    report = db.query(Report).filter(Report.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    return report


@router.get("/reports/{report_id}/download")
def download_report(report_id: str, db: Session = Depends(get_db), admin: User = Depends(get_current_admin)):
    report = _get_report(db, report_id)
    if not os.path.exists(report.filepath):
        raise HTTPException(status_code=404, detail="The report file is missing. Generate it again.")
    safe = re.sub(r"[^A-Za-z0-9 _-]+", "", report.title).strip().replace(" ", "_") or "report"
    stamp = report.created_at.strftime("%Y-%m-%d") if report.created_at else ""
    return FileResponse(report.filepath, media_type="application/pdf", filename=f"{safe}_{stamp}.pdf")


@router.delete("/reports/{report_id}")
def delete_report(report_id: str, db: Session = Depends(get_db), admin: User = Depends(get_current_admin)):
    report = _get_report(db, report_id)
    if report.filepath and os.path.exists(report.filepath):
        os.remove(report.filepath)
    db.delete(report)
    db.commit()
    return {"message": "Report deleted"}
