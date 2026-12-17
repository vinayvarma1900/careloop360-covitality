
def request_password_reset_otp(
    client,
    email,
    purpose="patient_password_reset",
):
    return client.post(
        "/auth/otp/request",
        json={
            "email": email,
            "purpose": purpose,
        },
    )


def verify_password_reset_otp(client, email, purpose):
    otp = client.sent_otps[(email, purpose)]

    return client.post(
        "/auth/otp/verify",
        json={
            "email": email,
            "purpose": purpose,
            "otp": otp,
        },
    )


# ---------------- PATIENT PASSWORD RESET TESTS ----------------

def test_patient_password_reset_success(client):
    email = "reset-patient@example.com"
    old_password = "PatientPass123"
    new_password = "NewPatientPass456"

    registration = client.post(
        "/register",
        json={
            "full_name": "Reset Patient",
            "email": email,
            "password": old_password,
        },
    )
    assert registration.status_code == 201

    otp_response = request_password_reset_otp(client, email)
    assert otp_response.status_code == 200

    verification = verify_password_reset_otp(
        client,
        email,
        "patient_password_reset",
    )
    assert verification.status_code == 200

    reset_response = client.post(
        "/auth/password-reset",
        json={
            "email": email,
            "purpose": "patient_password_reset",
            "verification_token": verification.json()["verification_token"],
            "new_password": new_password,
        },
    )
    assert reset_response.status_code == 200

    old_login = client.post(
        "/login",
        json={
            "email": email,
            "password": old_password,
        },
    )
    assert old_login.status_code == 401

    new_login = client.post(
        "/login",
        json={
            "email": email,
            "password": new_password,
        },
    )
    assert new_login.status_code == 200


def test_patient_password_reset_rejects_invalid_token(client):
    email = "invalid-reset@example.com"

    registration = client.post(
        "/register",
        json={
            "full_name": "Invalid Reset Patient",
            "email": email,
            "password": "PatientPass123",
        },
    )
    assert registration.status_code == 201

    response = client.post(
        "/auth/password-reset",
        json={
            "email": email,
            "purpose": "patient_password_reset",
            "verification_token": "invalid-token-" + ("x" * 32),
            "new_password": "NewPatientPass456",
        },
    )

    assert response.status_code == 400


def test_patient_password_reset_token_cannot_be_reused(client):
    email = "reuse-reset@example.com"

    registration = client.post(
        "/register",
        json={
            "full_name": "Reuse Reset Patient",
            "email": email,
            "password": "PatientPass123",
        },
    )
    assert registration.status_code == 201

    request_password_reset_otp(client, email)

    verification = verify_password_reset_otp(
        client,
        email,
        "patient_password_reset",
    )
    assert verification.status_code == 200

    payload = {
        "email": email,
        "purpose": "patient_password_reset",
        "verification_token": verification.json()["verification_token"],
        "new_password": "NewPatientPass456",
    }

    first_reset = client.post(
        "/auth/password-reset",
        json=payload,
    )
    assert first_reset.status_code == 200

    second_reset = client.post(
        "/auth/password-reset",
        json={
            **payload,
            "new_password": "AnotherPatientPass789",
        },
    )
    assert second_reset.status_code == 400


def test_patient_password_reset_does_not_send_otp_for_doctor_only_account(
    client,
):
    email = "role-reset@example.com"

    registration = client.post(
        "/doctors/register",
        json={
            "full_name": "Role Test Doctor",
            "email": email,
            "password": "DoctorPass123",
            "specialization": "General Medicine",
            "qualification": "MBBS",
            "hospital_name": "Test Hospital",
            "experience_years": 5,
            "phone": "9876543210",
        },
    )
    assert registration.status_code == 201

    response = request_password_reset_otp(
        client,
        email,
        "patient_password_reset",
    )

    assert response.status_code == 200
    assert (
        email,
        "patient_password_reset",
    ) not in client.sent_otps


# ---------------- DOCTOR PASSWORD RESET TESTS ----------------

def test_doctor_password_reset_success(client):
    email = "reset-doctor@example.com"
    old_password = "DoctorPass123"
    new_password = "NewDoctorPass456"

    registration = client.post(
        "/doctors/register",
        json={
            "full_name": "Reset Doctor",
            "email": email,
            "password": old_password,
            "specialization": "General Medicine",
            "qualification": "MBBS",
            "hospital_name": "Test Hospital",
            "experience_years": 5,
            "phone": "9876543210",
        },
    )
    assert registration.status_code == 201

    otp_response = request_password_reset_otp(
        client,
        email,
        "doctor_password_reset",
    )
    assert otp_response.status_code == 200

    verification = verify_password_reset_otp(
        client,
        email,
        "doctor_password_reset",
    )
    assert verification.status_code == 200

    reset_response = client.post(
        "/auth/password-reset",
        json={
            "email": email,
            "purpose": "doctor_password_reset",
            "verification_token": verification.json()["verification_token"],
            "new_password": new_password,
        },
    )
    assert reset_response.status_code == 200

    old_login = client.post(
        "/doctors/login",
        json={
            "email": email,
            "password": old_password,
        },
    )
    assert old_login.status_code == 401

    new_login = client.post(
        "/doctors/login",
        json={
            "email": email,
            "password": new_password,
        },
    )
    assert new_login.status_code == 200


def test_doctor_password_reset_rejects_invalid_token(client):
    email = "invalid-doctor-reset@example.com"

    registration = client.post(
        "/doctors/register",
        json={
            "full_name": "Invalid Reset Doctor",
            "email": email,
            "password": "DoctorPass123",
            "specialization": "General Medicine",
            "qualification": "MBBS",
            "hospital_name": "Test Hospital",
            "experience_years": 5,
            "phone": "9876543210",
        },
    )
    assert registration.status_code == 201

    response = client.post(
        "/auth/password-reset",
        json={
            "email": email,
            "purpose": "doctor_password_reset",
            "verification_token": "invalid-doctor-token-" + ("x" * 32),
            "new_password": "NewDoctorPass456",
        },
    )

    assert response.status_code == 400


def test_doctor_password_reset_token_cannot_be_reused(client):
    email = "reuse-doctor-reset@example.com"

    registration = client.post(
        "/doctors/register",
        json={
            "full_name": "Reuse Reset Doctor",
            "email": email,
            "password": "DoctorPass123",
            "specialization": "General Medicine",
            "qualification": "MBBS",
            "hospital_name": "Test Hospital",
            "experience_years": 5,
            "phone": "9876543210",
        },
    )
    assert registration.status_code == 201

    request_password_reset_otp(
        client,
        email,
        "doctor_password_reset",
    )

    verification = verify_password_reset_otp(
        client,
        email,
        "doctor_password_reset",
    )
    assert verification.status_code == 200

    payload = {
        "email": email,
        "purpose": "doctor_password_reset",
        "verification_token": verification.json()["verification_token"],
        "new_password": "NewDoctorPass456",
    }

    first_reset = client.post(
        "/auth/password-reset",
        json=payload,
    )
    assert first_reset.status_code == 200

    second_reset = client.post(
        "/auth/password-reset",
        json={
            **payload,
            "new_password": "AnotherDoctorPass789",
        },
    )
    assert second_reset.status_code == 400


def test_doctor_password_reset_does_not_send_otp_for_patient_only_account(
    client,
):
    email = "patient-only-reset@example.com"

    registration = client.post(
        "/register",
        json={
            "full_name": "Patient Only Account",
            "email": email,
            "password": "PatientPass123",
        },
    )
    assert registration.status_code == 201

    response = request_password_reset_otp(
        client,
        email,
        "doctor_password_reset",
    )

    assert response.status_code == 200
    assert (
        email,
        "doctor_password_reset",
    ) not in client.sent_otps
