
def request_otp(client, email="otp@example.com", purpose="patient_registration"):
    return client.post(
        "/auth/otp/request",
        json={"email": email, "purpose": purpose},
    )


def test_email_otp_request_and_verification_success(client):
    email = "otp-success@example.com"
    purpose = "patient_registration"

    response = request_otp(client, email, purpose)

    assert response.status_code == 200

    otp = client.sent_otps[(email, purpose)]

    verification = client.post(
        "/auth/otp/verify",
        json={
            "email": email,
            "purpose": purpose,
            "otp": otp,
        },
    )

    assert verification.status_code == 200
    assert len(verification.json()["verification_token"]) >= 32


def test_email_otp_rejects_incorrect_code(client):
    email = "otp-wrong@example.com"
    purpose = "patient_registration"

    request_otp(client, email, purpose)

    response = client.post(
        "/auth/otp/verify",
        json={
            "email": email,
            "purpose": purpose,
            "otp": "000000",
        },
    )

    assert response.status_code == 400
    assert response.json()["detail"] == "Invalid verification code."


def test_email_otp_limits_incorrect_attempts(client):
    email = "otp-attempts@example.com"
    purpose = "patient_registration"

    request_otp(client, email, purpose)

    for _ in range(5):
        response = client.post(
            "/auth/otp/verify",
            json={
                "email": email,
                "purpose": purpose,
                "otp": "000000",
            },
        )
        assert response.status_code == 400

    blocked_response = client.post(
        "/auth/otp/verify",
        json={
            "email": email,
            "purpose": purpose,
            "otp": client.sent_otps[(email, purpose)],
        },
    )

    assert blocked_response.status_code == 429


def test_email_otp_resend_cooldown(client):
    email = "otp-cooldown@example.com"
    purpose = "patient_registration"

    first_response = request_otp(client, email, purpose)
    second_response = request_otp(client, email, purpose)

    assert first_response.status_code == 200
    assert second_response.status_code == 429


def test_email_otp_cannot_be_used_for_another_purpose(client):
    email = "otp-purpose@example.com"

    request_otp(
        client,
        email,
        "patient_registration",
    )

    otp = client.sent_otps[(email, "patient_registration")]

    response = client.post(
        "/auth/otp/verify",
        json={
            "email": email,
            "purpose": "doctor_registration",
            "otp": otp,
        },
    )

    assert response.status_code == 400

def test_registration_rejects_unverified_email(client):
    response = client.post(
        "/register",
        json={
            "full_name": "Unverified Patient",
            "email": "unverified@example.com",
            "password": "PatientPass123",
            "verification_token": "invalid-test-token-" + ("x" * 32),
        },
    )

    assert response.status_code == 400
    assert response.json()["detail"] == (
        "Please verify your email before registering."
    )
