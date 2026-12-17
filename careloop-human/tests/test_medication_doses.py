
def register_and_login_patient(client, email):
    response = client.post(
        "/register",
        json={
            "full_name": "Dose Tracking Test Patient",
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


def create_test_medication(client, headers):
    response = client.post(
        "/medications",
        headers=headers,
        json={
            "medicine_name": "Paracetamol",
            "dosage": "500 mg",
            "frequency": "Twice daily",
            "instructions": "After food",
            "start_date": "2026-12-05",
            "end_date": "2026-12-10"
        }
    )
    assert response.status_code == 201
    return response.json()["id"]


def test_patient_can_record_taken_dose(client):
    headers = register_and_login_patient(
        client, "dose-taken@example.com"
    )
    medication_id = create_test_medication(client, headers)

    response = client.post(
        f"/medications/{medication_id}/doses",
        headers=headers,
        json={
            "status": "taken",
            "notes": "Taken after breakfast"
        }
    )

    assert response.status_code == 201
    assert response.json()["medication_id"] == medication_id
    assert response.json()["status"] == "taken"
    assert response.json()["notes"] == "Taken after breakfast"


def test_patient_can_record_missed_dose(client):
    headers = register_and_login_patient(
        client, "dose-missed@example.com"
    )
    medication_id = create_test_medication(client, headers)

    response = client.post(
        f"/medications/{medication_id}/doses",
        headers=headers,
        json={
            "status": "missed",
            "notes": "Forgot to take the dose"
        }
    )

    assert response.status_code == 201
    assert response.json()["status"] == "missed"


def test_patient_can_view_own_dose_history(client):
    headers = register_and_login_patient(
        client, "dose-history@example.com"
    )
    medication_id = create_test_medication(client, headers)

    client.post(
        f"/medications/{medication_id}/doses",
        headers=headers,
        json={"status": "taken"}
    )

    client.post(
        f"/medications/{medication_id}/doses",
        headers=headers,
        json={"status": "missed"}
    )

    response = client.get(
        f"/medications/{medication_id}/doses",
        headers=headers
    )

    assert response.status_code == 200
    assert len(response.json()) == 2
    assert {dose["status"] for dose in response.json()} == {
        "taken", "missed"
    }


def test_patient_cannot_record_dose_for_another_patients_medication(client):
    first_headers = register_and_login_patient(
        client, "dose-owner@example.com"
    )
    second_headers = register_and_login_patient(
        client, "dose-other@example.com"
    )
    medication_id = create_test_medication(client, first_headers)

    response = client.post(
        f"/medications/{medication_id}/doses",
        headers=second_headers,
        json={"status": "taken"}
    )

    assert response.status_code == 404


def test_patient_cannot_view_another_patients_dose_history(client):
    first_headers = register_and_login_patient(
        client, "dose-history-owner@example.com"
    )
    second_headers = register_and_login_patient(
        client, "dose-history-other@example.com"
    )
    medication_id = create_test_medication(client, first_headers)

    response = client.get(
        f"/medications/{medication_id}/doses",
        headers=second_headers
    )

    assert response.status_code == 404


def test_dose_recording_requires_authentication(client):
    response = client.post(
        "/medications/1/doses",
        json={"status": "taken"}
    )

    assert response.status_code == 401


def test_invalid_dose_status_is_rejected(client):
    headers = register_and_login_patient(
        client, "dose-invalid@example.com"
    )
    medication_id = create_test_medication(client, headers)

    response = client.post(
        f"/medications/{medication_id}/doses",
        headers=headers,
        json={"status": "skipped"}
    )

    assert response.status_code == 422
