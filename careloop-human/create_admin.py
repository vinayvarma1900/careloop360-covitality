
import os
import sys

from sqlalchemy.exc import SQLAlchemyError

from backend.database import SessionLocal
from backend.admin_models import Admin
from backend.auth import hash_password


def create_admin():
    full_name = os.getenv("CARELOOP_ADMIN_NAME")
    email = os.getenv("CARELOOP_ADMIN_EMAIL")
    password = os.getenv("CARELOOP_ADMIN_PASSWORD")

    if not full_name or not email or not password:
        print("ERROR: Admin environment variables are missing.")
        print("Configure CARELOOP_ADMIN_NAME,")
        print("CARELOOP_ADMIN_EMAIL and CARELOOP_ADMIN_PASSWORD.")
        sys.exit(1)

    full_name = full_name.strip()
    email = email.strip().lower()

    if len(full_name) < 2 or len(full_name) > 100:
        print("ERROR: Admin name must contain 2 to 100 characters.")
        sys.exit(1)

    if len(password) < 12 or len(password) > 128:
        print("ERROR: Admin password must contain 12 to 128 characters.")
        sys.exit(1)

    db = SessionLocal()

    try:
        existing_admin = db.query(Admin).filter(
            Admin.email == email
        ).first()

        if existing_admin:
            print("ERROR: An Admin account with this email already exists.")
            sys.exit(1)

        new_admin = Admin(
            full_name=full_name,
            email=email,
            hashed_password=hash_password(password),
            is_active=True
        )

        db.add(new_admin)
        db.commit()

        print("ADMIN ACCOUNT CREATED SUCCESSFULLY")
        print("Admin ID:", new_admin.id)
        print("Admin email:", new_admin.email)
        print("Account active:", new_admin.is_active)

    except SQLAlchemyError:
        db.rollback()
        print("ERROR: Database operation failed.")
        sys.exit(1)

    finally:
        db.close()


if __name__ == "__main__":
    create_admin()
