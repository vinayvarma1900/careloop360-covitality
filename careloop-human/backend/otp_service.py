
import hashlib
import hmac
import secrets

from backend.auth import SECRET_KEY


OTP_LENGTH = 6
OTP_EXPIRY_MINUTES = 10
OTP_MAX_ATTEMPTS = 5
OTP_RESEND_COOLDOWN_SECONDS = 60


def generate_otp() -> str:
    """Generate a cryptographically secure six-digit OTP."""
    return f"{secrets.randbelow(1_000_000):06d}"


def generate_verification_token() -> str:
    """Generate a secure one-time registration verification token."""
    return secrets.token_urlsafe(48)


def hash_otp(email: str, purpose: str, otp: str) -> str:
    """Create a keyed hash of an OTP."""
    message = f"otp:{email.strip().lower()}:{purpose}:{otp}"
    return hmac.new(
        SECRET_KEY.encode("utf-8"),
        message.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()


def verify_otp_hash(
    email: str,
    purpose: str,
    otp: str,
    stored_hash: str,
) -> bool:
    """Compare an OTP with its stored hash safely."""
    expected_hash = hash_otp(email, purpose, otp)
    return hmac.compare_digest(expected_hash, stored_hash)


def hash_verification_token(token: str) -> str:
    """Hash a registration verification token before database storage."""
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def verify_token_hash(token: str, stored_hash: str) -> bool:
    """Compare a verification token with its stored hash."""
    return hmac.compare_digest(
        hash_verification_token(token),
        stored_hash,
    )
