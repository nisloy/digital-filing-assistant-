from fastapi import APIRouter, UploadFile, File, HTTPException, Depends
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
import shutil
import os
import uuid
import hashlib
from pathlib import Path

from app.core.database import get_db
from app.models.document import Document
from app.schemas.document import DocumentResponse, DocumentUpdate, AskRequest, AskResponse
from app.api.auth import get_current_user
from app.models.user import User
from app.services.document_store import delete_all_user_documents
from typing import List, Optional

router = APIRouter()


def _get_user_doc(db: Session, user: User, document_id: str) -> Document:
    """Fetch a document only if it belongs to the logged-in user."""
    doc = db.query(Document).filter(Document.id == document_id, Document.user_id == user.id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    return doc


@router.get("/", response_model=List[DocumentResponse])
async def get_all_documents(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    docs = (db.query(Document)
              .filter(Document.user_id == user.id)
              .order_by(Document.created_at.desc())
              .all())
    return docs


@router.delete("/")
async def delete_all_documents(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    """Delete everything: all of the user's documents and their files."""
    count = delete_all_user_documents(db, user.id)
    return {"message": f"Deleted {count} document(s)", "deleted": count}

UPLOAD_DIR = Path("uploads")
# Ensure the directory exists (though main.py does it too)
UPLOAD_DIR.mkdir(exist_ok=True)

@router.post("/upload", response_model=DocumentResponse)
async def upload_document(
    file: UploadFile = File(...), 
    skip_ai: bool = False,
    allow_duplicate: bool = False,
    replace_id: Optional[str] = None,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    from datetime import datetime
    
    # Read file contents and compute SHA-256 fingerprint
    try:
        content = await file.read()
        file_hash = hashlib.sha256(content).hexdigest()
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Could not read upload stream: {e}")

    # Handle replacement of an existing document if requested
    if replace_id:
        target_doc = db.query(Document).filter(Document.id == replace_id, Document.user_id == user.id).first()
        if not target_doc:
            raise HTTPException(status_code=404, detail="Target document to replace was not found")

        # Overwrite physical file or save to a new path
        file_path = Path(target_doc.filepath)
        try:
            with file_path.open("wb") as buffer:
                buffer.write(content)
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Could not overwrite file on disk: {e}")

        metadata = None
        if not skip_ai:
            from app.services.ai_service import extract_document_metadata
            metadata = extract_document_metadata(str(file_path))
            if metadata and "ai_extraction_error" in metadata.get("extracted_data", {}):
                error_msg = metadata["extracted_data"]["ai_extraction_error"]
                raise HTTPException(
                    status_code=400, 
                    detail={"code": "AI_EXTRACTION_FAILED", "message": error_msg}
                )

        target_doc.filename = file.filename
        target_doc.file_type = file.content_type
        target_doc.file_hash = file_hash

        if metadata and not skip_ai:
            target_doc.category = metadata.get("category", "Uncategorized")
            issue_date_str = metadata.get("issue_date")
            if issue_date_str:
                try:
                    target_doc.issue_date = datetime.strptime(issue_date_str, "%Y-%m-%d").date()
                except ValueError:
                    target_doc.issue_date = None
            else:
                target_doc.issue_date = None

            exp_date_str = metadata.get("expiration_date")
            if exp_date_str:
                try:
                    target_doc.expiration_date = datetime.strptime(exp_date_str, "%Y-%m-%d").date()
                except ValueError:
                    target_doc.expiration_date = None
            else:
                target_doc.expiration_date = None

            target_doc.extracted_data = metadata.get("extracted_data", {})
        elif skip_ai:
            target_doc.extracted_data = {"note": "Stored without AI metadata"}

        db.commit()
        db.refresh(target_doc)
        return target_doc

    # Check for duplicates by SHA-256 fingerprint if not explicitly allowed
    if not allow_duplicate:
        existing_doc = (db.query(Document)
                          .filter(Document.file_hash == file_hash, Document.user_id == user.id)
                          .first())
        if existing_doc:
            raise HTTPException(
                status_code=409,
                detail={
                    "code": "DUPLICATE_DETECTED",
                    "message": f"A duplicate file '{existing_doc.filename}' already exists in your vault.",
                    "existing_document": {
                        "id": existing_doc.id,
                        "filename": existing_doc.filename,
                        "category": existing_doc.category,
                        "issue_date": existing_doc.issue_date.isoformat() if existing_doc.issue_date else None,
                        "expiration_date": existing_doc.expiration_date.isoformat() if existing_doc.expiration_date else None,
                        "created_at": existing_doc.created_at.isoformat() if existing_doc.created_at else None
                    }
                }
            )

    # 1. Generate unique filename to avoid disk collisions
    file_id = str(uuid.uuid4())
    extension = os.path.splitext(file.filename)[1]
    new_filename = f"{file_id}{extension}"
    file_path = UPLOAD_DIR / new_filename
    
    # 2. Save file to disk
    try:
        with file_path.open("wb") as buffer:
            buffer.write(content)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Could not save file to disk: {e}")
    
    # 3. Process with AI ("The Brain")
    metadata = None
    if not skip_ai:
        from app.services.ai_service import extract_document_metadata
        metadata = extract_document_metadata(str(file_path))
        
        # If AI extraction failed, don't store it yet. Tell the frontend to ask the user.
        if metadata and "ai_extraction_error" in metadata.get("extracted_data", {}):
            if os.path.exists(file_path):
                os.remove(file_path)
            error_msg = metadata["extracted_data"]["ai_extraction_error"]
            raise HTTPException(
                status_code=400, 
                detail={"code": "AI_EXTRACTION_FAILED", "message": error_msg}
            )
    
    # 4. Create database record
    new_doc = Document(
        id=file_id,
        filename=file.filename,
        filepath=str(file_path),
        file_type=file.content_type,
        file_hash=file_hash,
        category="Uncategorized",
        user_id=user.id
    )
    
    if metadata and not skip_ai:
        new_doc.category = metadata.get("category", "Uncategorized")
        
        # Parse dates safely
        issue_date_str = metadata.get("issue_date")
        if issue_date_str:
            try:
                new_doc.issue_date = datetime.strptime(issue_date_str, "%Y-%m-%d").date()
            except ValueError:
                pass
                
        expiration_date_str = metadata.get("expiration_date")
        if expiration_date_str:
            try:
                new_doc.expiration_date = datetime.strptime(expiration_date_str, "%Y-%m-%d").date()
            except ValueError:
                pass
                
        new_doc.extracted_data = metadata.get("extracted_data", {})
    elif skip_ai:
        new_doc.extracted_data = {"note": "Stored without AI metadata"}

    db.add(new_doc)
    db.commit()
    db.refresh(new_doc)
    
    return new_doc

@router.get("/{document_id}/file")
async def get_document_file(document_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    doc = _get_user_doc(db, user, document_id)
    
    if not os.path.exists(doc.filepath):
        raise HTTPException(status_code=404, detail="Actual file not found on disk")
        
    # Return the file directly for browser preview (PDF/Image)
    return FileResponse(
        doc.filepath, 
        media_type=doc.file_type, 
        content_disposition_type="inline"
    )

@router.put("/{document_id}", response_model=DocumentResponse)
async def update_document(
    document_id: str,
    update_data: DocumentUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    doc = _get_user_doc(db, user, document_id)

    if update_data.category is not None:
        doc.category = update_data.category
    if update_data.issue_date is not None:
        doc.issue_date = update_data.issue_date
    if update_data.expiration_date is not None:
        doc.expiration_date = update_data.expiration_date
    if update_data.extracted_data is not None:
        doc.extracted_data = update_data.extracted_data
    if update_data.is_archived is not None:
        doc.is_archived = update_data.is_archived

    db.commit()
    db.refresh(doc)
    return doc

@router.delete("/{document_id}")
async def delete_document(document_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    doc = _get_user_doc(db, user, document_id)

    # Safely remove physical attached file if it exists
    if doc.filepath and os.path.exists(doc.filepath):
        try:
            os.remove(doc.filepath)
        except OSError as e:
            print(f"Warning: Could not remove file {doc.filepath}: {e}")

    db.delete(doc)
    db.commit()
    return {"message": "Document and attached file deleted successfully", "id": document_id}


@router.post("/{document_id}/ask", response_model=AskResponse)
async def ask_about_document(
    document_id: str,
    body: AskRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    """Ask AI: answer a question about one document (sends the file to Google Gemini)."""
    doc = _get_user_doc(db, user, document_id)
    question = body.question.strip()
    if not question:
        raise HTTPException(status_code=400, detail="Please type a question.")
    if len(question) > 2000:
        raise HTTPException(status_code=400, detail="Your question is too long. Keep it under 2000 characters.")
    if not os.path.exists(doc.filepath):
        raise HTTPException(status_code=404, detail="The file for this document is missing.")

    from app.services.ai_service import ask_document_question
    answer, error = ask_document_question(doc.filepath, doc.file_type, question, body.history[-10:])
    if error:
        raise HTTPException(status_code=502, detail=error)
    return AskResponse(answer=answer)
