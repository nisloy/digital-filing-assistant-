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

from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, Header, HTTPException, Request
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.user import AuthSession, PasswordReset, User
from app.services.document_store import claim_unowned_documents, delete_all_user_documents
from app.services.mailer import demo_email_enabled, email_configured, send_email

router = APIRouter()

PBKDF2_ITERATIONS = 200_000
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
RESET_CODE_MINUTES = 15
RESET_MAX_ATTEMPTS = 5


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


class ForgotPasswordRequest(BaseModel):
    email: str


class ResetPasswordRequest(BaseModel):
    email: str
    code: str
    new_password: str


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
    db.query(PasswordReset).filter(PasswordReset.user_id == user.id).delete()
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


# ---------- forgot password ----------

def _utcnow() -> datetime:
    # SQLite gives back naive datetimes, so reset times are stored and compared as naive UTC
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _hash_reset_code(user_id: str, code: str) -> str:
    return hashlib.sha256(f"{user_id}:{code}".encode()).hexdigest()


LOOPBACK_HOSTS = {"127.0.0.1", "::1", "localhost"}


@router.post("/forgot-password")
def forgot_password(body: ForgotPasswordRequest, request: Request, db: Session = Depends(get_db)):
    """Email a one-time 6-digit code for resetting the password.

    With a real email server, the answer is the same whether or not an account
    uses the email, so the page cannot be used to find out who has an account.

    In demo email mode (DEMO_EMAIL_MODE=true and no SMTP server) the email is not
    sent; it comes back as `demo_email` so the app can show it on screen. That
    hands the code to whoever asked, so demo mode only answers requests made on
    the same computer as the backend. With neither set up, reset is refused.
    """
    email = body.email.strip().lower()
    if not EMAIL_RE.match(email):
        raise HTTPException(status_code=400, detail="Please enter a valid email address.")

    demo = demo_email_enabled()
    client_host = request.client.host if request.client else ""
    if not email_configured() and not (demo and client_host in LOOPBACK_HOSTS):
        raise HTTPException(status_code=503, detail=(
            "Password reset is not available because email is not set up. "
            "Ask an administrator for help."
        ))

    response = {
        "message": f"If an account uses this email, we have sent it a 6-digit code. "
                   f"The code works for {RESET_CODE_MINUTES} minutes.",
        "demo_mode": demo,
    }
    user = db.query(User).filter(User.email == email).first()
    if not user:
        return response

    # Only the newest code works
    db.query(PasswordReset).filter(PasswordReset.user_id == user.id, PasswordReset.used.is_(False)) \
        .update({PasswordReset.used: True})
    code = f"{secrets.randbelow(1_000_000):06d}"
    db.add(PasswordReset(
        user_id=user.id,
        code_hash=_hash_reset_code(user.id, code),
        expires_at=_utcnow() + timedelta(minutes=RESET_CODE_MINUTES),
    ))
    db.commit()

    subject = "Your Filing Assistant password reset code"
    text = (
        f"Hello {user.full_name},\n\n"
        f"We received a request to reset the password for your Filing Assistant account.\n\n"
        f"Your reset code is: {code}\n\n"
        f"The code works for {RESET_CODE_MINUTES} minutes and can be used once. "
        f"If you did not ask to reset your password, ignore this email and your password will stay the same.\n\n"
        f"Filing Assistant"
    )
    try:
        sent = send_email(user.email, subject, text)
    except Exception as e:  # real email server set up but not working
        print("Could not send password reset email:", e)
        raise HTTPException(status_code=503, detail="We could not send the email right now. Please try again later.")

    if not sent:
        response["demo_email"] = {"to": user.email, "subject": subject, "body": text}
    return response


@router.post("/reset-password")
def reset_password(body: ResetPasswordRequest, db: Session = Depends(get_db)):
    """Set a new password using the emailed code. Logs the account out everywhere."""
    email = body.email.strip().lower()
    code = body.code.strip()
    expired = HTTPException(status_code=400, detail="This code is wrong or has expired. Ask for a new code.")

    if len(body.new_password) < 6:
        raise HTTPException(status_code=400, detail="New password must be at least 6 characters.")

    user = db.query(User).filter(User.email == email).first()
    if not user:
        raise expired
    reset = (db.query(PasswordReset)
             .filter(PasswordReset.user_id == user.id, PasswordReset.used.is_(False))
             .order_by(PasswordReset.created_at.desc())
             .first())
    if not reset or reset.expires_at < _utcnow():
        raise expired

    if not hmac.compare_digest(reset.code_hash, _hash_reset_code(user.id, code)):
        reset.attempts += 1
        left = RESET_MAX_ATTEMPTS - reset.attempts
        if left <= 0:
            reset.used = True
            db.commit()
            raise HTTPException(status_code=400, detail="Too many wrong tries. Ask for a new code.")
        db.commit()
        raise HTTPException(status_code=400,
                            detail=f"That code is not right. You have {left} {'try' if left == 1 else 'tries'} left.")

    user.password_hash = hash_password(body.new_password)
    reset.used = True
    db.query(AuthSession).filter(AuthSession.user_id == user.id).delete()
    db.commit()
    return {"message": "Your password has been reset. Log in with your new password."}
