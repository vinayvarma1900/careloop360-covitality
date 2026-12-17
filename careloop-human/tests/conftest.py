

import os

import pytest
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from fastapi.testclient import TestClient

# Activate isolated testing before importing the application.
os.environ["CARELOOP_TEST_MODE"] = "1"

# Never inherit the development authentication secret.
os.environ["CARELOOP_SECRET_KEY"] = (
    "careloop-360-automated-test-secret-only-2026"
)

# Prevent automated tests from inheriting live service credentials.
_EXTERNAL_SERVICE_VARIABLES = (
    "GROQ_API_KEY",
    "HINDSIGHT_API_KEY",
    "OPENAI_API_KEY",
    "SMTP_HOST",
    "SMTP_PORT",
    "SMTP_USERNAME",
    "SMTP_PASSWORD",
    "SMTP_FROM_EMAIL",
    "SMTP_PASS",
    "CARELOOP_MEMORY_NAMESPACE",
)

for variable in _EXTERNAL_SERVICE_VARIABLES:
    os.environ.pop(variable, None)

# Use a dedicated namespace for automated tests.
os.environ["CARELOOP_MEMORY_NAMESPACE"] = "careloop-automated-tests"

from backend.database import Base, get_db
from backend.main import app


def create_test_database():
    test_engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool
    )

    @event.listens_for(test_engine, "connect")
    def enable_foreign_keys(dbapi_connection, connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    Base.metadata.create_all(bind=test_engine)
    return test_engine


def override_get_db(test_engine):
    TestingSessionLocal = sessionmaker(
        autocommit=False,
        autoflush=False,
        bind=test_engine
    )

    def get_test_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    return get_test_db


class OTPTestClient(TestClient):
    """Automatically simulate email verification for legacy registration tests."""

    def __init__(self, *args, sent_otps=None, **kwargs):
        super().__init__(*args, **kwargs)
        self.sent_otps = sent_otps if sent_otps is not None else {}

    def post(self, url, *args, **kwargs):
        if url not in ("/register", "/doctors/register"):
            return super().post(url, *args, **kwargs)

        payload = dict(kwargs.get("json") or {})

        # Allow explicit OTP tests to provide their own verification token.
        if payload.get("verification_token"):
            return super().post(url, *args, **kwargs)

        email = str(payload.get("email", "")).strip().lower()

        purpose = (
            "patient_registration"
            if url == "/register"
            else "doctor_registration"
        )

        # Request a test OTP using the actual application endpoint.
        super().post(
            "/auth/otp/request",
            json={
                "email": email,
                "purpose": purpose,
            },
        )

        otp = self.sent_otps.get((email, purpose))

        if otp:
            verification_response = super().post(
                "/auth/otp/verify",
                json={
                    "email": email,
                    "purpose": purpose,
                    "otp": otp,
                },
            )

            if verification_response.status_code == 200:
                payload["verification_token"] = (
                    verification_response.json()["verification_token"]
                )

        # Duplicate-account tests must reach the existing duplicate check.
        # A valid-length dummy token is sufficient because duplicate checking
        # happens before registration-token validation.
        if not payload.get("verification_token"):
            payload["verification_token"] = "test-only-invalid-token-" + ("x" * 32)

        kwargs["json"] = payload
        return super().post(url, *args, **kwargs)


@pytest.fixture
def client(tmp_path, monkeypatch):
    test_engine = create_test_database()

    # Keep uploaded test files separate from real medical records.
    test_storage = tmp_path / "medical_records"
    test_storage.mkdir()

    monkeypatch.setattr(
        "backend.main.MEDICAL_RECORD_STORAGE",
        test_storage
    )

    # Simulate SMTP delivery without sending real emails.
    sent_otps = {}

    def fake_send_otp_email(email, otp, purpose):
        normalized_email = email.strip().lower()
        sent_otps[(normalized_email, purpose)] = otp

    monkeypatch.setattr(
        "backend.main.send_otp_email",
        fake_send_otp_email
    )

    app.dependency_overrides[get_db] = override_get_db(test_engine)

    try:
        with OTPTestClient(
            app,
            sent_otps=sent_otps
        ) as test_client:
            yield test_client
    finally:
        app.dependency_overrides.clear()
        Base.metadata.drop_all(bind=test_engine)
        test_engine.dispose()





@pytest.fixture(autouse=True)
def block_external_network(monkeypatch):
    """Prevent automated tests from making live network connections."""
    import socket

    def blocked_connection(*args, **kwargs):
        raise RuntimeError(
            "External network access is disabled during automated tests."
        )

    monkeypatch.setattr(
        socket.socket,
        "connect",
        blocked_connection
    )

    monkeypatch.setattr(
        socket.socket,
        "connect_ex",
        blocked_connection
    )

    monkeypatch.setattr(
        socket,
        "create_connection",
        blocked_connection
    )
