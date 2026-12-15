from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
import platform
import os
from datetime import datetime

from app.core.database import get_db
from app.models.document import Document
from app.models.user import User
from app.api.auth import get_current_user

router = APIRouter()

@router.get("/info")
def get_system_info(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    user_docs = db.query(Document).filter(Document.user_id == user.id)
    total_docs = user_docs.count()
    
    # Calculate expiring documents (within 30 days or expired)
    all_docs = user_docs.all()
    today = datetime.now().date()
    expiring_soon_count = 0
    expired_count = 0
    
    for doc in all_docs:
        if doc.expiration_date:
            diff = (doc.expiration_date - today).days
            if diff < 0:
                expired_count += 1
            elif diff <= 30:
                expiring_soon_count += 1

    return {
        "app_name": "Digital Filing Assistant",
        "version": "1.0.0",
        "institution": "University of Rwanda - College of Science and Technology",
        "default_system_type": "academic",
        "system_types": {
            "academic": {
                "id": "academic",
                "name": "Academic & Student Filing System",
                "badge": "University of Rwanda CST Edition",
                "icon": "academic",
                "welcome_title": "Welcome to your Academic Filing System",
                "tagline": "Specialized for managing course modules, student credentials, fee receipts, and academic submissions.",
                "description": "Engineered for students and faculty at the University of Rwanda. Streamlines transcript storage, exam card verification, and deadline tracking.",
                "recommended_categories": ["Certificate", "Student ID", "Transcript", "Fee Receipt", "Course Material", "Contract"],
                "accent_color": "#0A2A5E"
            },
            "personal": {
                "id": "personal",
                "name": "Personal & Financial Document Vault",
                "badge": "Private Vault Edition",
                "icon": "personal",
                "welcome_title": "Welcome to your Personal Document Vault",
                "tagline": "Private storage for identity cards, passports, receipts, warranties, and healthcare records. Files stay on this server; AI features are optional.",
                "description": "Files are saved on the computer running the Filing Assistant. Only AI reading and Ask AI send a file to Google Gemini, and you can upload without AI.",
                "recommended_categories": ["Passport", "ID Card", "Receipt", "Invoice", "Bank Statement", "Contract"],
                "accent_color": "#1B6E3C"
            },
            "enterprise": {
                "id": "enterprise",
                "name": "Institutional & Enterprise Archive",
                "badge": "Enterprise Edition",
                "icon": "enterprise",
                "welcome_title": "Welcome to your Enterprise Archive System",
                "tagline": "High-efficiency document processing for institutional policies, contracts, invoices, and audit filings.",
                "description": "Streamlined compliance archive with AI classification, audit tracking, and structured metadata extraction.",
                "recommended_categories": ["Contract", "Invoice", "Official Memo", "Bank Statement", "Certificate", "Other"],
                "accent_color": "#4A154B"
            }
        },
        "host": {
            "os_name": platform.system(),
            "os_release": platform.release(),
            "machine": platform.machine(),
            "python_version": platform.python_version(),
            "storage_mode": "Files stored on this server; AI features send the file to Google Gemini",
            "storage_path": os.path.abspath("uploads"),
            "ai_engine": "Google Gemini 3.5 Flash-Lite (cloud, optional)",
            "ai_status": "Connected & Operational" if os.getenv("GEMINI_API_KEY") else "API Key Pending",
            "db_type": "SQLite Local Database"
        },
        "stats": {
            "total_documents": total_docs,
            "expired_documents": expired_count,
            "expiring_soon_documents": expiring_soon_count
        }
    }

