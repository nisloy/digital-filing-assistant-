"""Sending email, with an opt-in demo mode for when no email server is set up.

If SMTP_HOST is set in backend/.env, emails are really sent through that server
(see .env.example for the settings).

If it is not set and DEMO_EMAIL_MODE=true is set, the app runs in "demo email"
mode: nothing leaves the computer. The email is printed in the backend console,
added to backend/outbox/outbox.log, and handed back to the API so the app can
show it on screen, like an inbox. Because that shows the reset code to whoever
asked for it, demo mode is for local demos only: it is off unless switched on,
and the API only uses it for requests from the same computer.

With neither set, emails cannot be sent and password reset is not available.
"""
import os
import smtplib
from datetime import datetime
from email.message import EmailMessage

OUTBOX_DIR = "outbox"
OUTBOX_FILE = os.path.join(OUTBOX_DIR, "outbox.log")
DEFAULT_SENDER = "Filing Assistant <no-reply@filing-assistant.local>"


def email_configured() -> bool:
    """True when a real email server is set up in backend/.env."""
    return bool(os.getenv("SMTP_HOST"))


def demo_email_enabled() -> bool:
    """True when demo email mode is switched on and no real email server is set up."""
    flag = os.getenv("DEMO_EMAIL_MODE", "").strip().lower() in ("1", "true", "yes")
    return flag and not email_configured()


def send_email(to: str, subject: str, body: str) -> bool:
    """Send an email. Returns True if it was really sent, False if it went to the demo outbox.

    Raises an exception if sending fails or if no way of sending is set up.
    """
    if email_configured():
        _send_smtp(to, subject, body)
        return True
    if demo_email_enabled():
        _save_to_outbox(to, subject, body)
        return False
    raise RuntimeError("No email server set up (SMTP_HOST) and demo email mode is off")


def _send_smtp(to: str, subject: str, body: str) -> None:
    host = os.getenv("SMTP_HOST")
    port = int(os.getenv("SMTP_PORT", "587"))
    username = os.getenv("SMTP_USER")
    password = os.getenv("SMTP_PASSWORD")

    msg = EmailMessage()
    msg["From"] = os.getenv("SMTP_FROM") or username or DEFAULT_SENDER
    msg["To"] = to
    msg["Subject"] = subject
    msg.set_content(body)

    if port == 465:  # SSL from the start
        with smtplib.SMTP_SSL(host, port, timeout=15) as server:
            if username:
                server.login(username, password)
            server.send_message(msg)
    else:  # plain connection upgraded with STARTTLS
        with smtplib.SMTP(host, port, timeout=15) as server:
            server.starttls()
            if username:
                server.login(username, password)
            server.send_message(msg)


def _save_to_outbox(to: str, subject: str, body: str) -> None:
    os.makedirs(OUTBOX_DIR, exist_ok=True)
    stamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    entry = f"===== {stamp} =====\nFrom: {DEFAULT_SENDER}\nTo: {to}\nSubject: {subject}\n\n{body}\n\n"
    with open(OUTBOX_FILE, "a", encoding="utf-8") as f:
        f.write(entry)
    print(f"[demo email] Not sent (no SMTP_HOST set). Saved to {OUTBOX_FILE}:\n{entry}")
