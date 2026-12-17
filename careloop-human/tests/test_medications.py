
def register_and_login_patient(client, email):
    response = client.post(
        "/register",
        json={
            "full_name": "Medication Test Patient",
            "email": email,
            "password": "PatientPass123"
        }
    )
    assert response.status_code == 201

    response = client.post(
        "/login",
        json={
            "email": email,
            "password": "PatientPass123"
        }
    )
    assert response.status_code == 200

    return {
        "Authorization": f"Bearer {response.json()['access_token']}"
    }


def valid_medication_data():
    return {
        "medicine_name": "Paracetamol",
        "dosage": "500 mg",
        "frequency": "Twice daily",
        "instructions": "After food",
        "start_date": "2026-12-05",
        "end_date": "2026-12-10"
    }


def test_patient_can_add_medication(client):
    headers = register_and_login_patient(
        client, "medication-add@example.com"
    )

    response = client.post(
        "/medications",
        headers=headers,
        json=valid_medication_data()
    )

    assert response.status_code == 201
    assert response.json()["medicine_name"] == "Paracetamol"
    assert response.json()["dosage"] == "500 mg"


def test_patient_can_view_own_medications(client):
    headers = register_and_login_patient(
        client, "medication-view@example.com"
    )

    create_response = client.post(
        "/medications",
        headers=headers,
        json=valid_medication_data()
    )
    assert create_response.status_code == 201

    response = client.get("/medications", headers=headers)

    assert response.status_code == 200
    assert len(response.json()) == 1
    assert response.json()[0]["medicine_name"] == "Paracetamol"


def test_patient_cannot_view_another_patients_medications(client):
    first_headers = register_and_login_patient(
        client, "medication-first@example.com"
    )
    second_headers = register_and_login_patient(
        client, "medication-second@example.com"
    )

    create_response = client.post(
        "/medications",
        headers=first_headers,
        json=valid_medication_data()
    )
    assert create_response.status_code == 201

    response = client.get(
        "/medications",
        headers=second_headers
    )

    assert response.status_code == 200
    assert response.json() == []


def test_medication_api_rejects_invalid_dates(client):
    headers = register_and_login_patient(
        client, "medication-invalid@example.com"
    )

    data = valid_medication_data()
    data["start_date"] = "2026-12-10"
    data["end_date"] = "2026-12-05"

    response = client.post(
        "/medications",
        headers=headers,
        json=data
    )

    assert response.status_code == 422


def test_unauthenticated_patient_cannot_add_medication(client):
    response = client.post(
        "/medications",
        json=valid_medication_data()
    )

    assert response.status_code == 401


def test_unauthenticated_patient_cannot_view_medications(client):
    response = client.get("/medications")

    assert response.status_code == 401
