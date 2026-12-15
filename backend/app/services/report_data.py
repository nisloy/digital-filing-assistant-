"""Collects system statistics for the Admin Panel and for PDF reports.

Everything here is read-only. Admins see account details and document
*information* (names, categories, dates, sizes) - never the file contents.
"""
import os
from collections import Counter, defaultdict
from datetime import date, datetime, timedelta

from sqlalchemy.orm import Session

from app.models.document import Document
from app.models.report import Report
from app.models.user import User

FILE_TYPE_LABELS = {
    "application/pdf": "PDF",
    "image/jpeg": "JPG",
    "image/jpg": "JPG",
    "image/png": "PNG",
    "image/webp": "WEBP",
}

EXPIRY_ORDER = ["Expired", "Expiring within 30 days", "Valid", "No expiry date"]


def _as_date(value):
    if value is None:
        return None
    if isinstance(value, datetime):
        return value.date()
    return value


def _file_size(path):
    try:
        return os.path.getsize(path) if path and os.path.exists(path) else 0
    except OSError:
        return 0


def _file_type(doc):
    if doc.file_type in FILE_TYPE_LABELS:
        return FILE_TYPE_LABELS[doc.file_type]
    ext = os.path.splitext(doc.filename or "")[1].lstrip(".").upper()
    return ext or "Other"


def _expiry_status(doc, today):
    if not doc.expiration_date:
        return "No expiry date"
    days = (doc.expiration_date - today).days
    if days < 0:
        return "Expired"
    if days <= 30:
        return "Expiring within 30 days"
    return "Valid"


def _ai_processed(doc):
    data = doc.extracted_data or {}
    if not isinstance(data, dict) or not data:
        return False
    if "ai_extraction_error" in data:
        return False
    note = str(data.get("note", ""))
    return "without AI" not in note


def _timeline(docs, date_from, date_to, today):
    """Uploads per day (short periods) or per month (long periods), zero-filled."""
    if date_from:
        start = date_from
    else:
        # No start date: go back to the first upload (at least 30 days)
        dates = [_as_date(d.created_at) for d in docs if d.created_at]
        start = min(dates + [today - timedelta(days=29)])
    end = date_to or today
    if start > end:
        start, end = end, start
    by_day = (end - start).days <= 62
    counts = Counter()
    for d in docs:
        created = _as_date(d.created_at)
        if not created or created < start or created > end:
            continue
        counts[created if by_day else (created.year, created.month)] += 1

    points = []
    if by_day:
        cur = start
        while cur <= end:
            points.append({"label": cur.isoformat(), "count": counts.get(cur, 0)})
            cur += timedelta(days=1)
    else:
        y, m = start.year, start.month
        while (y, m) <= (end.year, end.month):
            points.append({"label": f"{y}-{m:02d}", "count": counts.get((y, m), 0)})
            m += 1
            if m == 13:
                y, m = y + 1, 1
    return {"unit": "day" if by_day else "month", "start": start.isoformat(), "end": end.isoformat(), "points": points}


def build_stats(db: Session, date_from: date | None = None, date_to: date | None = None) -> dict:
    """All numbers for the Admin Panel and reports.
    date_from / date_to (inclusive) limit which *documents* and *new users* are counted."""
    today = date.today()
    users = db.query(User).order_by(User.created_at.asc()).all()
    all_docs = db.query(Document).order_by(Document.created_at.desc()).all()

    def in_period(dt):
        d = _as_date(dt)
        if d is None:
            return date_from is None and date_to is None
        if date_from and d < date_from:
            return False
        if date_to and d > date_to:
            return False
        return True

    docs = [d for d in all_docs if in_period(d.created_at)]
    user_by_id = {u.id: u for u in users}
    sizes = {d.id: _file_size(d.filepath) for d in docs}

    # Per-user numbers
    per_user_docs = Counter(d.user_id for d in docs)
    per_user_bytes = defaultdict(int)
    per_user_last = {}
    for d in docs:
        per_user_bytes[d.user_id] += sizes[d.id]
        created = d.created_at
        if d.user_id not in per_user_last or (created and created > per_user_last[d.user_id]):
            per_user_last[d.user_id] = created

    users_out = [{
        "id": u.id,
        "full_name": u.full_name,
        "email": u.email,
        "created_at": u.created_at.isoformat() if u.created_at else None,
        "is_active": bool(u.is_active),
        "is_admin": bool(u.is_admin),
        "documents": per_user_docs.get(u.id, 0),
        "storage_bytes": per_user_bytes.get(u.id, 0),
        "last_upload": per_user_last[u.id].isoformat() if per_user_last.get(u.id) else None,
    } for u in users]

    thirty_days_ago = today - timedelta(days=30)
    new_users_period = [u for u in users if in_period(u.created_at)] if (date_from or date_to) else \
        [u for u in users if _as_date(u.created_at) and _as_date(u.created_at) >= thirty_days_ago]

    categories = Counter((d.category or "Uncategorized") for d in docs)
    file_types = Counter(_file_type(d) for d in docs)
    expiry = Counter(_expiry_status(d, today) for d in docs)
    ai_count = sum(1 for d in docs if _ai_processed(d))

    # Per-document records for the expiry section. File names are left out on purpose:
    # reports must never show what users' documents are called.
    documents_out = [{
        "owner": user_by_id[d.user_id].full_name if d.user_id in user_by_id else "(no owner)",
        "category": d.category or "Uncategorized",
        "file_type": _file_type(d),
        "uploaded": d.created_at.isoformat() if d.created_at else None,
        "expiration_date": d.expiration_date.isoformat() if d.expiration_date else None,
        "status": _expiry_status(d, today),
        "archived": bool(d.is_archived),
        "size_bytes": sizes[d.id],
    } for d in docs]

    return {
        "generated_at": datetime.now().isoformat(timespec="seconds"),
        "period": {"from": date_from.isoformat() if date_from else None,
                   "to": date_to.isoformat() if date_to else None},
        "overview": {
            "users_total": len(users),
            "users_active": sum(1 for u in users if u.is_active),
            "users_deactivated": sum(1 for u in users if not u.is_active),
            "admins": sum(1 for u in users if u.is_admin),
            "new_users": len(new_users_period),
            "new_users_label": "in this period" if (date_from or date_to) else "in the last 30 days",
            "documents_total": len(docs),
            "documents_active": sum(1 for d in docs if not d.is_archived),
            "documents_archived": sum(1 for d in docs if d.is_archived),
            "expired": expiry.get("Expired", 0),
            "expiring_soon": expiry.get("Expiring within 30 days", 0),
            "ai_processed": ai_count,
            "manual": len(docs) - ai_count,
            "storage_bytes": sum(sizes.values()),
            "reports_total": db.query(Report).count(),
        },
        "categories": [{"label": k, "count": v} for k, v in categories.most_common()],
        "file_types": [{"label": k, "count": v} for k, v in file_types.most_common()],
        "expiry": [{"label": k, "count": expiry.get(k, 0)} for k in EXPIRY_ORDER],
        "timeline": _timeline(docs, date_from, date_to, today),
        "users": users_out,
        "documents": documents_out,
    }


def human_size(num_bytes: int) -> str:
    size = float(num_bytes)
    for unit in ["B", "KB", "MB", "GB"]:
        if size < 1024 or unit == "GB":
            return f"{size:.0f} {unit}" if unit == "B" else f"{size:.1f} {unit}"
        size /= 1024
    return f"{num_bytes} B"
