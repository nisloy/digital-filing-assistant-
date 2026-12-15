"""Give (or remove) administrator rights for an account.

Usage, from the backend folder:
    ./venv/bin/python make_admin.py someone@example.com           # make admin
    ./venv/bin/python make_admin.py someone@example.com --remove  # remove admin
    ./venv/bin/python make_admin.py --list                        # show all accounts
"""
import sys

from app.core.database import SessionLocal
import app.main  # noqa: F401  (creates tables / columns if needed)
from app.models.user import User


def main():
    args = sys.argv[1:]
    with SessionLocal() as db:
        if not args or args[0] == "--list":
            for u in db.query(User).order_by(User.created_at).all():
                role = "admin" if u.is_admin else "user"
                status = "active" if u.is_active else "deactivated"
                print(f"{u.email:40} {role:6} {status:12} {u.full_name}")
            return
        email = args[0].strip().lower()
        user = db.query(User).filter(User.email == email).first()
        if not user:
            sys.exit(f"No account with email {email}. Run with --list to see accounts.")
        user.is_admin = "--remove" not in args
        db.commit()
        print(f"{email} is {'now an administrator' if user.is_admin else 'no longer an administrator'}.")
        print("Log out and log in again (or refresh the page) to see the Admin Panel.")


if __name__ == "__main__":
    main()
