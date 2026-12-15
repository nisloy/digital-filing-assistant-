"""Helpers shared by the documents and auth routes."""
import os

from sqlalchemy.orm import Session

from app.models.document import Document
from app.models.user import User


def delete_all_user_documents(db: Session, user_id: str) -> int:
    """Delete every document (database row and file on disk) that belongs to one user."""
    docs = db.query(Document).filter(Document.user_id == user_id).all()
    for doc in docs:
        if doc.filepath and os.path.exists(doc.filepath):
            try:
                os.remove(doc.filepath)
            except OSError as e:
                print(f"Warning: Could not remove file {doc.filepath}: {e}")
        db.delete(doc)
    db.commit()
    return len(docs)


def claim_unowned_documents(db: Session) -> int:
    """Documents uploaded before accounts existed have no owner.
    Give them to the oldest account so they don't disappear."""
    unowned = db.query(Document).filter(Document.user_id.is_(None)).all()
    if not unowned:
        return 0
    oldest = db.query(User).order_by(User.created_at.asc()).first()
    if not oldest:
        return 0
    for doc in unowned:
        doc.user_id = oldest.id
    db.commit()
    return len(unowned)
