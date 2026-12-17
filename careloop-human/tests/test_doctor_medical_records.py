
from datetime import datetime, timezone

from backend.database import get_db
from backend.doctor_models import Doctor
from backend.appointment_models import Appointment
from backend.main import app


def get_test_db():
    db_generator = app.dependency_overrides[get_db]()
    db = next(db_generator)
    return db, db_generator


def register_and_login_patient(client, email):
    response = client.post(
        "/register",
        json={
            "full_name": "Medical Record Test Patient",
            "email": email,
            "password": "PatientPass123"
        }
    )
    assert response.status_code == 201

    login_response = client.post(
        "/login",
        json={
            "email": email,
            "password": "PatientPass123"
        }
    )
    assert login_response.status_code == 200

    return {
        "Authorization": (
            f"Bearer {login_response.json()['access_token']}"
        )
    }


def register_and_login_approved_doctor(client, email):
    response = client.post(
        "/doctors/register",
        json={
            "full_name": "Medical Record Test Doctor",
            "email": email,
            "password": "DoctorPass123",
            "specialization": "General Medicine",
            "qualification": "MBBS",
            "hospital_name": "Test Hospital",
            "experience_years": 5,
            "phone": "9876543210"
        }
    )
    assert response.status_code == 201

    db, db_generator = get_test_db()
    try:
        doctor = db.query(Doctor).filter(
            Doctor.email == email
        ).first()

        doctor.verification_status = "approved"
        db.commit()
    finally:
        db.close()
        db_generator.close()

    login_response = client.post(
        "/doctors/login",
        json={
            "email": email,
            "password": "DoctorPass123"
        }
    )
    assert login_response.status_code == 200

    return {
        "Authorization": (
            f"Bearer {login_response.json()['access_token']}"
        )
    }


def create_appointment_relationship(
    patient_headers,
    doctor_headers,
    client,
    appointment_status="accepted"
):
    patient_response = client.get(
        "/patients/me",
        headers=patient_headers
    )
    assert patient_response.status_code == 200
    patient_id = patient_response.json()["id"]

    doctor_response = client.get(
        "/doctors/me",
        headers=doctor_headers
    )
    assert doctor_response.status_code == 200
    doctor_id = doctor_response.json()["id"]

    db, db_generator = get_test_db()
    try:
        appointment = Appointment(
            patient_id=patient_id,
            doctor_id=doctor_id,
            appointment_datetime=datetime.now(timezone.utc),
            reason="Medical record access test",
            status=appointment_status
        )
        db.add(appointment)
        db.commit()
    finally:
        db.close()
        db_generator.close()

    return patient_id


def upload_test_pdf(client, patient_headers):
    return client.post(
        "/medical-records/upload",
        headers=patient_headers,
        data={
            "title": "Doctor Access Test Report",
            "record_type": "lab_report",
            "description": "Test report for doctor access"
        },
        files={
            "file": (
                "doctor-access-report.pdf",
                b"%PDF-1.4\nDoctor access test content",
                "application/pdf"
            )
        }
    )


def test_approved_doctor_can_view_patient_records(client):
    patient_headers = register_and_login_patient(
        client,
        "doctor-access-patient@example.com"
    )
    doctor_headers = register_and_login_approved_doctor(
        client,
        "doctor-access-doctor@example.com"
    )

    patient_id = create_appointment_relationship(
        patient_headers,
        doctor_headers,
        client,
        "accepted"
    )

    upload_response = upload_test_pdf(client, patient_headers)
    assert upload_response.status_code == 201

    response = client.get(
        f"/doctors/patients/{patient_id}/medical-records",
        headers=doctor_headers
    )

    assert response.status_code == 200
    assert len(response.json()) == 1
    assert response.json()[0]["title"] == "Doctor Access Test Report"


def test_approved_doctor_can_download_patient_record(client):
    patient_headers = register_and_login_patient(
        client,
        "doctor-download-patient@example.com"
    )
    doctor_headers = register_and_login_approved_doctor(
        client,
        "doctor-download-doctor@example.com"
    )

    create_appointment_relationship(
        patient_headers,
        doctor_headers,
        client,
        "completed"
    )

    upload_response = upload_test_pdf(client, patient_headers)
    assert upload_response.status_code == 201
    record_id = upload_response.json()["id"]

    response = client.get(
        f"/doctors/medical-records/{record_id}/download",
        headers=doctor_headers
    )

    assert response.status_code == 200
    assert response.content.startswith(b"%PDF-1.4")
    assert "attachment" in response.headers["content-disposition"]


def test_unrelated_doctor_cannot_view_patient_records(client):
    patient_headers = register_and_login_patient(
        client,
        "unrelated-view-patient@example.com"
    )
    doctor_headers = register_and_login_approved_doctor(
        client,
        "unrelated-view-doctor@example.com"
    )

    patient_response = client.get(
        "/patients/me",
        headers=patient_headers
    )
    patient_id = patient_response.json()["id"]

    upload_response = upload_test_pdf(client, patient_headers)
    assert upload_response.status_code == 201

    response = client.get(
        f"/doctors/patients/{patient_id}/medical-records",
        headers=doctor_headers
    )

    assert response.status_code == 403


def test_unrelated_doctor_cannot_download_patient_record(client):
    patient_headers = register_and_login_patient(
        client,
        "unrelated-download-patient@example.com"
    )
    doctor_headers = register_and_login_approved_doctor(
        client,
        "unrelated-download-doctor@example.com"
    )

    upload_response = upload_test_pdf(client, patient_headers)
    assert upload_response.status_code == 201
    record_id = upload_response.json()["id"]

    response = client.get(
        f"/doctors/medical-records/{record_id}/download",
        headers=doctor_headers
    )

    assert response.status_code == 403


def test_patient_cannot_use_doctor_record_endpoint(client):
    patient_headers = register_and_login_patient(
        client,
        "patient-doctor-route@example.com"
    )

    patient_response = client.get(
        "/patients/me",
        headers=patient_headers
    )
    patient_id = patient_response.json()["id"]

    response = client.get(
        f"/doctors/patients/{patient_id}/medical-records",
        headers=patient_headers
    )

    assert response.status_code == 403


def test_pending_appointment_does_not_grant_record_access(client):
    patient_headers = register_and_login_patient(
        client,
        "pending-access-patient@example.com"
    )
    doctor_headers = register_and_login_approved_doctor(
        client,
        "pending-access-doctor@example.com"
    )

    patient_id = create_appointment_relationship(
        patient_headers,
        doctor_headers,
        client,
        "pending"
    )

    upload_response = upload_test_pdf(client, patient_headers)
    assert upload_response.status_code == 201

    response = client.get(
        f"/doctors/patients/{patient_id}/medical-records",
        headers=doctor_headers
    )

    assert response.status_code == 403
