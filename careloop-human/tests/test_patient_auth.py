
def register_patient(client):
    return client.post(
        "/register",
        json={
            "full_name": "Test Patient",
            "email": "patient@example.com",
            "password": "PatientPass123",
        },
    )


def login_patient(client):
    response = client.post(
        "/login",
        json={
            "email": "patient@example.com",
            "password": "PatientPass123",
        },
    )
    assert response.status_code == 200
    return response.json()["access_token"]


def auth_headers(token):
    return {"Authorization": f"Bearer {token}"}


def test_patient_registration_success(client):
    response = register_patient(client)

    assert response.status_code == 201
    data = response.json()
    assert data["full_name"] == "Test Patient"
    assert data["email"] == "patient@example.com"
    assert "hashed_password" not in data


def test_patient_duplicate_registration(client):
    first_response = register_patient(client)
    second_response = register_patient(client)

    assert first_response.status_code == 201
    assert second_response.status_code == 409


def test_patient_login_success(client):
    register_patient(client)

    response = client.post(
        "/login",
        json={
            "email": "patient@example.com",
            "password": "PatientPass123",
        },
    )

    assert response.status_code == 200
    assert "access_token" in response.json()
    assert response.json()["token_type"] == "bearer"


def test_patient_login_wrong_password(client):
    register_patient(client)

    response = client.post(
        "/login",
        json={
            "email": "patient@example.com",
            "password": "WrongPass123",
        },
    )

    assert response.status_code == 401


def test_patient_profile_requires_authentication(client):
    response = client.get("/patients/me")

    assert response.status_code == 401


def test_patient_profile_with_valid_token(client):
    register_patient(client)
    token = login_patient(client)

    response = client.get(
        "/patients/me",
        headers=auth_headers(token),
    )

    assert response.status_code == 200
    assert response.json()["full_name"] == "Test Patient"
    assert response.json()["email"] == "patient@example.com"


def test_patient_onboarding_requires_authentication(client):
    response = client.put(
        "/patients/me/onboarding",
        json={
            "preferred_language": "English",
            "location_type": "manual",
            "location_name": "Vijayawada",
        },
    )

    assert response.status_code == 401


def test_patient_can_complete_manual_location_onboarding(client):
    register_patient(client)
    token = login_patient(client)

    response = client.put(
        "/patients/me/onboarding",
        headers=auth_headers(token),
        json={
            "preferred_language": "Telugu",
            "location_type": "manual",
            "location_name": "Vijayawada",
        },
    )

    assert response.status_code == 200

    data = response.json()
    assert data["preferred_language"] == "Telugu"
    assert data["location_type"] == "manual"
    assert data["location_name"] == "Vijayawada"
    assert data["onboarding_completed"] is True

    profile = client.get(
        "/patients/me",
        headers=auth_headers(token),
    )

    assert profile.status_code == 200
    assert profile.json()["preferred_language"] == "Telugu"
    assert profile.json()["location_name"] == "Vijayawada"
    assert profile.json()["onboarding_completed"] is True


def test_patient_can_complete_current_location_onboarding(client):
    register_patient(client)
    token = login_patient(client)

    response = client.put(
        "/patients/me/onboarding",
        headers=auth_headers(token),
        json={
            "preferred_language": "English",
            "location_type": "current",
            "location_name": "Vijayawada",
            "latitude": 16.5062,
            "longitude": 80.6480,
        },
    )

    assert response.status_code == 200
    data = response.json()

    assert data["location_type"] == "current"
    assert data["latitude"] == 16.5062
    assert data["longitude"] == 80.6480
    assert data["onboarding_completed"] is True


def test_patient_current_location_requires_coordinates(client):
    register_patient(client)
    token = login_patient(client)

    response = client.put(
        "/patients/me/onboarding",
        headers=auth_headers(token),
        json={
            "preferred_language": "English",
            "location_type": "current",
            "location_name": "Vijayawada",
        },
    )

    assert response.status_code == 422


def test_patient_location_rejects_incomplete_coordinates(client):
    register_patient(client)
    token = login_patient(client)

    response = client.put(
        "/patients/me/onboarding",
        headers=auth_headers(token),
        json={
            "preferred_language": "English",
            "location_type": "manual",
            "location_name": "Vijayawada",
            "latitude": 16.5062,
        },
    )

    assert response.status_code == 422


def test_patient_location_rejects_invalid_coordinates(client):
    register_patient(client)
    token = login_patient(client)

    response = client.put(
        "/patients/me/onboarding",
        headers=auth_headers(token),
        json={
            "preferred_language": "English",
            "location_type": "current",
            "location_name": "Vijayawada",
            "latitude": 120,
            "longitude": 80.6480,
        },
    )

    assert response.status_code == 422


def test_patient_onboarding_rejects_invalid_location_type(client):
    register_patient(client)
    token = login_patient(client)

    response = client.put(
        "/patients/me/onboarding",
        headers=auth_headers(token),
        json={
            "preferred_language": "English",
            "location_type": "unknown",
            "location_name": "Vijayawada",
        },
    )

    assert response.status_code == 422
