from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.database import engine, Base
import os
from dotenv import load_dotenv

# Load environment variables (.env)
load_dotenv()

# Create the uploads directory if it doesn't exist
os.makedirs("uploads", exist_ok=True)

# Import models so SQLAlchemy registers them before creating tables
from app.models.document import Document
from app.models.user import User, AuthSession
from app.models.report import Report

# Create database tables
Base.metadata.create_all(bind=engine)

# Ensure file_hash column exists for duplicate detection
def ensure_file_hash_column():
    try:
        with engine.connect() as conn:
            from sqlalchemy import text
            res = conn.execute(text("PRAGMA table_info(documents)")).fetchall()
            cols = [r[1] for r in res]
            if "file_hash" not in cols:
                conn.execute(text("ALTER TABLE documents ADD COLUMN file_hash VARCHAR"))
                conn.commit()
    except Exception as e:
        print("Note on file_hash column check:", e)

ensure_file_hash_column()

# Ensure user_id column exists so documents belong to an account
def ensure_user_id_column():
    try:
        with engine.connect() as conn:
            from sqlalchemy import text
            cols = [r[1] for r in conn.execute(text("PRAGMA table_info(documents)")).fetchall()]
            if "user_id" not in cols:
                conn.execute(text("ALTER TABLE documents ADD COLUMN user_id VARCHAR REFERENCES users(id)"))
                conn.execute(text("CREATE INDEX IF NOT EXISTS ix_documents_user_id ON documents (user_id)"))
                conn.commit()
    except Exception as e:
        print("Note on user_id column check:", e)

ensure_user_id_column()

# Ensure users table has the account deactivation columns
def ensure_user_status_columns():
    try:
        with engine.connect() as conn:
            from sqlalchemy import text
            cols = [r[1] for r in conn.execute(text("PRAGMA table_info(users)")).fetchall()]
            if "is_active" not in cols:
                conn.execute(text("ALTER TABLE users ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT 1"))
            if "deactivated_at" not in cols:
                conn.execute(text("ALTER TABLE users ADD COLUMN deactivated_at DATETIME"))
            if "is_admin" not in cols:
                conn.execute(text("ALTER TABLE users ADD COLUMN is_admin BOOLEAN NOT NULL DEFAULT 0"))
            conn.commit()
    except Exception as e:
        print("Note on users status columns check:", e)

ensure_user_status_columns()

# Documents uploaded before accounts existed go to the oldest account
from app.core.database import SessionLocal
from app.services.document_store import claim_unowned_documents
with SessionLocal() as _db:
    _claimed = claim_unowned_documents(_db)
    if _claimed:
        print(f"Assigned {_claimed} document(s) without an owner to the oldest account.")

app = FastAPI(
    title="Digital Filing Assistant API",
    description="Backend API for managing and analyzing documents.",
    version="1.0.0"
)

# Enable CORS for local React development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def read_root():
    return {"message": "Welcome to the Digital Filing Assistant API"}

from app.api import documents, system, auth, admin
app.include_router(admin.router, prefix="/api/admin", tags=["Admin"])
app.include_router(auth.router, prefix="/api/auth", tags=["Auth"])
app.include_router(documents.router, prefix="/api/documents", tags=["Documents"])
app.include_router(system.router, prefix="/api/system", tags=["System"])
