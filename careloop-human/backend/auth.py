

import os
from datetime import datetime, timedelta, timezone

import jwt
from dotenv import load_dotenv
from pwdlib import PasswordHash


# Load environment variables from the project-root .env file.
if os.getenv("CARELOOP_TEST_MODE", "0") != "1":
    load_dotenv()


# Password hashing using Argon2
password_hash = PasswordHash.recommended()


# JWT configuration
SECRET_KEY = os.getenv("CARELOOP_SECRET_KEY")

if not SECRET_KEY:
    raise RuntimeError(
        "CARELOOP_SECRET_KEY environment variable is not configured."
    )

ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 30


def hash_password(password: str) -> str:
    """Securely hash a password using Argon2."""
    return password_hash.hash(password)


def verify_password(
    plain_password: str,
    hashed_password: str
) -> bool:
    """Verify a password against its stored hash."""
    return password_hash.verify(
        plain_password,
        hashed_password
    )


def create_access_token(
    subject: str,
    role: str = "patient"
) -> str:
    """Create a JWT access token with an account role."""

    allowed_roles = {"patient", "doctor", "admin"}

    if role not in allowed_roles:
        raise ValueError("Invalid account role")

    expires_at = datetime.now(timezone.utc) + timedelta(
        minutes=ACCESS_TOKEN_EXPIRE_MINUTES
    )

    payload = {
        "sub": subject,
        "role": role,
        "exp": expires_at
    }

    return jwt.encode(
        payload,
        SECRET_KEY,
        algorithm=ALGORITHM
    )

