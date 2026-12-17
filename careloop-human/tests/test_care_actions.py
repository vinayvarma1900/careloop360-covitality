
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from backend.database import get_db
from backend.doctor_models import Doctor
from backend.main import app


def get_test_db():
    db_generator = app.dependency_overrides[get_db]()
    db = next(db_generator)
    return db, db_generator


def setup_care_action(client):
    # Register patient
    response = client.post(
        "/register",
        json={
            "full_name": "Care Action Test Patient",
            "email": "care-action-patient@example.com",
            "password": "PatientPass123"
        }
    )
    assert response.status_code == 201

    # Authenticate patient
    response = client.post(
        "/login",
        json={
            "email": "care-action-patient@example.com",
            "password": "PatientPass123"
        }
    )
    assert response.status_code == 200

    patient_headers = {
        "Authorization": f"Bearer {response.json()['access_token']}"
    }

    # Register doctor
    response = client.post(
        "/doctors/register",
        json={
            "full_name": "Care Action Test Doctor",
            "email": "care-action-doctor@example.com",
            "password": "DoctorPass123",
            "specialization": "General Medicine",
            "qualification": "MBBS",
            "hospital_name": "Test Hospital",
            "experience_years": 5,
            "phone": "9876543210"
        }
    )
    assert response.status_code == 201

    # Approve doctor in the isolated test database
    db, db_generator = get_test_db()
    try:
        doctor = db.query(Doctor).filter(
            Doctor.email == "care-action-doctor@example.com"
        ).first()
        doctor.verification_status = "approved"
        db.commit()
    finally:
        db.close()
        db_generator.close()

    # Authenticate doctor
    response = client.post(
        "/doctors/login",
        json={
            "email": "care-action-doctor@example.com",
            "password": "DoctorPass123"
        }
    )
    assert response.status_code == 200

    doctor_headers = {
        "Authorization": f"Bearer {response.json()['access_token']}"
    }

    # Create doctor availability for the appointment weekday
    india_timezone = ZoneInfo("Asia/Kolkata")
    appointment_datetime = (
        datetime.now(india_timezone) + timedelta(days=14)
    ).replace(hour=10, minute=0, second=0, microsecond=0)

    while appointment_datetime.weekday() != 0:
        appointment_datetime += timedelta(days=1)

    response = client.post(
        "/doctors/availability",
        headers=doctor_headers,
        json={
            "day_of_week": 0,
            "start_time": "09:00",
            "end_time": "12:00",
            "slot_duration_minutes": 30
        }
    )
    assert response.status_code == 201

    # Book appointment
    response = client.post(
        "/appointments",
        headers=patient_headers,
        json={
            "doctor_id": 1,
            "appointment_datetime": appointment_datetime.isoformat(),
            "reason": "Care action automated test"
        }
    )
    assert response.status_code == 201

    appointment_id = response.json()["id"]

    # Doctor accepts appointment
    response = client.patch(
        f"/doctors/appointments/{appointment_id}/status",
        headers=doctor_headers,
        json={"status": "accepted"}
    )
    assert response.status_code == 200

    # Doctor records consultation and completes appointment
    response = client.post(
        f"/doctors/appointments/{appointment_id}/consultation",
        headers=doctor_headers,
        json={
            "diagnosis": "Routine assessment",
            "consultation_notes": "Patient attended the scheduled consultation.",
            "treatment_plan": "Follow the clinician's instructions."
        }
    )
    assert response.status_code == 201

    # Doctor creates care plan
    response = client.post(
        f"/doctors/appointments/{appointment_id}/care-plan",
        headers=doctor_headers,
        json={
            "title": "Automated Test Care Plan",
            "summary": "Care plan created for automated testing.",
            "actions": [
                {
                    "action_type": "medication",
                    "title": "Take prescribed medication",
                    "instructions": "Follow the prescribed instructions."
                }
            ]
        }
    )
    assert response.status_code == 201

    action_id = response.json()["id"] if "id" in response.json() else None

    # Retrieve the action ID from the patient's care-plan response
    response = client.get(
        "/care-plans/mine",
        headers=patient_headers
    )
    assert response.status_code == 200

    action_id = response.json()[0]["actions"][0]["id"]

    return patient_headers, doctor_headers, action_id


def create_second_patient(client):
    response = client.post(
        "/register",
        json={
            "full_name": "Second Care Action Patient",
            "email": "second-care-action@example.com",
            "password": "PatientPass123"
        }
    )
    assert response.status_code == 201

    response = client.post(
        "/login",
        json={
            "email": "second-care-action@example.com",
            "password": "PatientPass123"
        }
    )
    assert response.status_code == 200

    return {
        "Authorization": f"Bearer {response.json()['access_token']}"
    }


def test_patient_can_complete_own_care_action(client):
    patient_headers, _, action_id = setup_care_action(client)

    response = client.patch(
        f"/care-actions/{action_id}/status",
        headers=patient_headers,
        json={"status": "completed"}
    )

    assert response.status_code == 200
    assert response.json()["status"] == "completed"
    assert response.json()["completed_at"] is not None


def test_patient_cannot_update_another_patients_care_action(client):
    patient_headers, _, action_id = setup_care_action(client)
    second_patient_headers = create_second_patient(client)

    response = client.patch(
        f"/care-actions/{action_id}/status",
        headers=second_patient_headers,
        json={"status": "completed"}
    )

    assert response.status_code == 404

    # Original owner can still update the action
    response = client.patch(
        f"/care-actions/{action_id}/status",
        headers=patient_headers,
        json={"status": "completed"}
    )

    assert response.status_code == 200


def test_care_action_update_requires_authentication(client):
    response = client.patch(
        "/care-actions/1/status",
        json={"status": "completed"}
    )

    assert response.status_code in [401, 403]


def test_invalid_care_action_status_is_rejected(client):
    patient_headers, _, action_id = setup_care_action(client)

    response = client.patch(
        f"/care-actions/{action_id}/status",
        headers=patient_headers,
        json={"status": "pending"}
    )

    assert response.status_code == 422


def test_completed_care_action_cannot_be_reverted(client):
    patient_headers, _, action_id = setup_care_action(client)

    response = client.patch(
        f"/care-actions/{action_id}/status",
        headers=patient_headers,
        json={"status": "completed"}
    )
    assert response.status_code == 200

    response = client.patch(
        f"/care-actions/{action_id}/status",
        headers=patient_headers,
        json={"status": "missed"}
    )

    assert response.status_code == 400
