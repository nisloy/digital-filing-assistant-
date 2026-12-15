"""Simple email + password authentication.

Passwords are hashed with PBKDF2-SHA512 (Python standard library, no extra
dependencies). On login/register the server creates a random session token,
stores it, and returns it; the frontend sends it back as
`Authorization: Bearer <token>`.
"""
import hashlib
import hmac
import re
import secrets

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.user import AuthSession, User
from app.services.document_store import claim_unowned_documents, delete_all_user_documents

router = APIRouter()

PBKDF2_ITERATIONS = 200_000
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


# ---------- password helpers ----------

def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha512", password.encode(), salt.encode(), PBKDF2_ITERATIONS).hex()
    return f"{salt}${digest}"


def verify_password(password: str, stored: str) -> bool:
    try:
        salt, digest = stored.split("$", 1)
    except ValueError:
        return False
    check = hashlib.pbkdf2_hmac("sha512", password.encode(), salt.encode(), PBKDF2_ITERATIONS).hex()
    return hmac.compare_digest(check, digest)


# ---------- schemas ----------

class RegisterRequest(BaseModel):
    full_name: str
    email: str
    password: str


class LoginRequest(BaseModel):
    email: str
    password: str


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str


class PasswordConfirm(BaseModel):
    password: str


class UserOut(BaseModel):
    id: str
    full_name: str
    email: str
    is_admin: bool = False


class AuthResponse(BaseModel):
    token: str
    user: UserOut


def _user_out(user: User) -> UserOut:
    return UserOut(id=user.id, full_name=user.full_name, email=user.email, is_admin=bool(user.is_admin))


def _new_session(db: Session, user: User) -> AuthResponse:
    token = secrets.token_urlsafe(32)
    db.add(AuthSession(token=token, user_id=user.id))
    db.commit()
    return AuthResponse(token=token, user=_user_out(user))


# ---------- dependency ----------

def _token_from_header(authorization: str | None) -> str:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Not logged in")
    return authorization.split(" ", 1)[1].strip()


def get_current_user(
    authorization: str | None = Header(default=None),
    db: Session = Depends(get_db),
) -> User:
    token = _token_from_header(authorization)
    session = db.query(AuthSession).filter(AuthSession.token == token).first()
    if not session:
        raise HTTPException(status_code=401, detail="Session expired. Please log in again.")
    user = db.query(User).filter(User.id == session.user_id).first()
    if not user:
        raise HTTPException(status_code=401, detail="Account not found")
    if not user.is_active:
        raise HTTPException(status_code=401, detail="This account is deactivated.")
    return user


def get_current_admin(user: User = Depends(get_current_user)) -> User:
    if not user.is_admin:
        raise HTTPException(status_code=403, detail="Only administrators can do this.")
    return user


# ---------- routes ----------

@router.post("/register", response_model=AuthResponse)
def register(body: RegisterRequest, db: Session = Depends(get_db)):
    full_name = body.full_name.strip()
    email = body.email.strip().lower()

    if not full_name:
        raise HTTPException(status_code=400, detail="Please enter your full name.")
    if not EMAIL_RE.match(email):
        raise HTTPException(status_code=400, detail="Please enter a valid email address.")
    if len(body.password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters.")
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=400, detail="An account with this email already exists.")

    user = User(full_name=full_name, email=email, password_hash=hash_password(body.password))
    db.add(user)
    db.commit()
    db.refresh(user)
    claim_unowned_documents(db)  # only matters for the very first account
    return _new_session(db, user)


@router.post("/login", response_model=AuthResponse)
def login(body: LoginRequest, db: Session = Depends(get_db)):
    email = body.email.strip().lower()
    user = db.query(User).filter(User.email == email).first()
    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Incorrect email or password.")
    if not user.is_active:
        # Password was right: tell the frontend it can offer to reactivate
        raise HTTPException(status_code=403, detail={
            "code": "ACCOUNT_DEACTIVATED",
            "message": "This account is deactivated. Reactivate it to log in again — your documents are still here.",
        })
    return _new_session(db, user)


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return _user_out(user)


@router.post("/logout")
def logout(authorization: str | None = Header(default=None), db: Session = Depends(get_db)):
    token = _token_from_header(authorization)
    db.query(AuthSession).filter(AuthSession.token == token).delete()
    db.commit()
    return {"message": "Logged out"}


@router.delete("/account")
def delete_account(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Delete everything: all the user's documents and files, their logins, and the account itself."""
    count = delete_all_user_documents(db, user.id)
    db.query(AuthSession).filter(AuthSession.user_id == user.id).delete()
    db.delete(user)
    db.commit()
    return {"message": "Account and all documents deleted", "deleted_documents": count}


@router.post("/change-password")
def change_password(
    body: ChangePasswordRequest,
    authorization: str | None = Header(default=None),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Change the password. Other devices are logged out; this one stays logged in."""
    # 400 (not 401) for a wrong password, so the app does not log the user out
    if not verify_password(body.current_password, user.password_hash):
        raise HTTPException(status_code=400, detail="Your current password is incorrect.")
    if len(body.new_password) < 6:
        raise HTTPException(status_code=400, detail="New password must be at least 6 characters.")
    if body.new_password == body.current_password:
        raise HTTPException(status_code=400, detail="New password must be different from the current one.")

    user.password_hash = hash_password(body.new_password)
    current_token = _token_from_header(authorization)
    db.query(AuthSession).filter(AuthSession.user_id == user.id, AuthSession.token != current_token).delete()
    db.commit()
    return {"message": "Password changed. You were logged out on other devices."}


@router.post("/deactivate")
def deactivate_account(body: PasswordConfirm, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Deactivate: keep the documents, but lock the account and log out everywhere until reactivated."""
    if not verify_password(body.password, user.password_hash):
        raise HTTPException(status_code=400, detail="Incorrect password.")
    user.is_active = False
    user.deactivated_at = datetime.now(timezone.utc)
    db.query(AuthSession).filter(AuthSession.user_id == user.id).delete()
    db.commit()
    return {"message": "Account deactivated"}


@router.post("/reactivate", response_model=AuthResponse)
def reactivate_account(body: LoginRequest, db: Session = Depends(get_db)):
    """Turn a deactivated account back on (needs the email and password) and log in."""
    email = body.email.strip().lower()
    user = db.query(User).filter(User.email == email).first()
    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Incorrect email or password.")
    user.is_active = True
    user.deactivated_at = None
    db.commit()
    return _new_session(db, user)
