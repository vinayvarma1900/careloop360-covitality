
import pytest
from datetime import datetime, timedelta

from backend.database import get_db
from backend.doctor_models import Doctor
from backend.appointment_models import Appointment
from backend.video_session_models import VideoSession
from backend.main import app


def get_test_db():
    db_generator = app.dependency_overrides[get_db]()
    db = next(db_generator)
    return db, db_generator


def get_future_appointment_datetime(hour=9, minute=30):
    now = datetime.now().astimezone()

    # Python weekday: Monday=0, Tuesday=1.
    # The doctor is available on Tuesday.
    days_ahead = (1 - now.weekday()) % 7

    appointment_date = now.date() + timedelta(days=days_ahead)

    appointment_datetime = datetime.combine(
        appointment_date,
        datetime.min.time().replace(hour=hour, minute=minute),
        tzinfo=now.tzinfo
    )

    # If today's Tuesday slot has passed, use next Tuesday.
    if appointment_datetime <= now:
        appointment_datetime += timedelta(days=7)

    return appointment_datetime.isoformat()


def setup_video_booking(client):
    patient_response = client.post(
        "/register",
        json={
            "full_name": "Video Test Patient",
            "email": "video-patient@example.com",
            "password": "PatientPass123"
        }
    )
    assert patient_response.status_code == 201

    patient_login = client.post(
        "/login",
        json={
            "email": "video-patient@example.com",
            "password": "PatientPass123"
        }
    )
    assert patient_login.status_code == 200

    patient_headers = {
        "Authorization": (
            f"Bearer {patient_login.json()['access_token']}"
        )
    }

    doctor_response = client.post(
        "/doctors/register",
        json={
            "full_name": "Video Test Doctor",
            "email": "video-doctor@example.com",
            "password": "DoctorPass123",
            "specialization": "General Medicine",
            "qualification": "MBBS",
            "hospital_name": "Video Test Hospital",
            "experience_years": 5,
            "phone": "9876543210"
        }
    )
    assert doctor_response.status_code == 201

    db, db_generator = get_test_db()
    try:
        doctor = db.query(Doctor).filter(
            Doctor.email == "video-doctor@example.com"
        ).first()
        doctor.verification_status = "approved"
        db.commit()
    finally:
        db.close()
        db_generator.close()

    doctor_login = client.post(
        "/doctors/login",
        json={
            "email": "video-doctor@example.com",
            "password": "DoctorPass123"
        }
    )
    assert doctor_login.status_code == 200

    doctor_headers = {
        "Authorization": (
            f"Bearer {doctor_login.json()['access_token']}"
        )
    }

    schedule_response = client.post(
        "/doctors/availability",
        headers=doctor_headers,
        json={
            "day_of_week": 1,
            "start_time": "09:00",
            "end_time": "12:00",
            "slot_duration_minutes": 30
        }
    )
    assert schedule_response.status_code == 201

    appointment_response = client.post(
        "/appointments",
        headers=patient_headers,
        json={
            "doctor_id": 1,
            "appointment_datetime": get_future_appointment_datetime(),
            "reason": "Video consultation test"
        }
    )
    assert appointment_response.status_code == 201

    appointment_id = appointment_response.json()["id"]

    db, db_generator = get_test_db()
    try:
        appointment = db.query(Appointment).filter(
            Appointment.id == appointment_id
        ).first()
        appointment.status = "accepted"
        db.commit()
    finally:
        db.close()
        db_generator.close()

    return patient_headers, doctor_headers, appointment_id


def test_patient_creates_video_session(client):
    patient_headers, _, appointment_id = setup_video_booking(client)

    response = client.post(
        f"/appointments/{appointment_id}/video-session",
        headers=patient_headers
    )

    assert response.status_code == 200

    data = response.json()

    assert data["appointment_id"] == appointment_id
    assert data["status"] == "scheduled"
    assert data["room_id"].startswith("careloop-")
    assert data["patient_id"] > 0
    assert data["doctor_id"] > 0


def test_patient_reuses_existing_video_session(client):
    patient_headers, _, appointment_id = setup_video_booking(client)

    first_response = client.post(
        f"/appointments/{appointment_id}/video-session",
        headers=patient_headers
    )
    second_response = client.post(
        f"/appointments/{appointment_id}/video-session",
        headers=patient_headers
    )

    assert first_response.status_code == 200
    assert second_response.status_code == 200
    assert first_response.json()["id"] == second_response.json()["id"]
    assert first_response.json()["room_id"] == second_response.json()["room_id"]


def test_assigned_doctor_can_access_patient_video_session(client):
    patient_headers, doctor_headers, appointment_id = setup_video_booking(client)

    patient_response = client.post(
        f"/appointments/{appointment_id}/video-session",
        headers=patient_headers
    )
    assert patient_response.status_code == 200

    doctor_response = client.post(
        f"/doctors/appointments/{appointment_id}/video-session",
        headers=doctor_headers
    )

    assert doctor_response.status_code == 200
    assert doctor_response.json()["room_id"] == patient_response.json()["room_id"]


def test_other_patient_cannot_access_video_session(client):
    patient_headers, _, appointment_id = setup_video_booking(client)

    response = client.post(
        "/register",
        json={
            "full_name": "Other Video Patient",
            "email": "other-video-patient@example.com",
            "password": "PatientPass123"
        }
    )
    assert response.status_code == 201

    login_response = client.post(
        "/login",
        json={
            "email": "other-video-patient@example.com",
            "password": "PatientPass123"
        }
    )
    assert login_response.status_code == 200

    other_patient_headers = {
        "Authorization": (
            f"Bearer {login_response.json()['access_token']}"
        )
    }

    response = client.post(
        f"/appointments/{appointment_id}/video-session",
        headers=other_patient_headers
    )

    assert response.status_code == 404


def test_other_doctor_cannot_access_video_session(client):
    patient_headers, _, appointment_id = setup_video_booking(client)

    patient_response = client.post(
        f"/appointments/{appointment_id}/video-session",
        headers=patient_headers
    )
    assert patient_response.status_code == 200

    response = client.post(
        "/doctors/register",
        json={
            "full_name": "Other Video Doctor",
            "email": "other-video-doctor@example.com",
            "password": "DoctorPass123",
            "specialization": "General Medicine",
            "qualification": "MBBS",
            "hospital_name": "Other Hospital",
            "experience_years": 4,
            "phone": "9876543211"
        }
    )
    assert response.status_code == 201

    db, db_generator = get_test_db()
    try:
        doctor = db.query(Doctor).filter(
            Doctor.email == "other-video-doctor@example.com"
        ).first()
        doctor.verification_status = "approved"
        db.commit()
    finally:
        db.close()
        db_generator.close()

    login_response = client.post(
        "/doctors/login",
        json={
            "email": "other-video-doctor@example.com",
            "password": "DoctorPass123"
        }
    )
    assert login_response.status_code == 200

    other_doctor_headers = {
        "Authorization": (
            f"Bearer {login_response.json()['access_token']}"
        )
    }

    response = client.post(
        f"/doctors/appointments/{appointment_id}/video-session",
        headers=other_doctor_headers
    )

    assert response.status_code == 404


def test_patient_cannot_start_video_before_appointment_acceptance(client):
    patient_headers, _, appointment_id = setup_video_booking(client)

    db, db_generator = get_test_db()
    try:
        appointment = db.query(Appointment).filter(
            Appointment.id == appointment_id
        ).first()
        appointment.status = "pending"
        db.commit()
    finally:
        db.close()
        db_generator.close()

    response = client.post(
        f"/appointments/{appointment_id}/video-session",
        headers=patient_headers
    )

    assert response.status_code == 400


def test_doctor_cannot_access_video_before_patient_creates_session(client):
    _, doctor_headers, appointment_id = setup_video_booking(client)

    response = client.post(
        f"/doctors/appointments/{appointment_id}/video-session",
        headers=doctor_headers
    )

    assert response.status_code == 404


def test_ended_video_session_cannot_be_reused(client):
    patient_headers, _, appointment_id = setup_video_booking(client)

    first_response = client.post(
        f"/appointments/{appointment_id}/video-session",
        headers=patient_headers
    )
    assert first_response.status_code == 200

    db, db_generator = get_test_db()
    try:
        video_session = db.query(VideoSession).filter(
            VideoSession.appointment_id == appointment_id
        ).first()
        video_session.status = "ended"
        db.commit()
    finally:
        db.close()
        db_generator.close()

    response = client.post(
        f"/appointments/{appointment_id}/video-session",
        headers=patient_headers
    )

    assert response.status_code == 409


def test_patient_can_join_video_session(client):
    patient_headers, _, appointment_id = setup_video_booking(client)

    create_response = client.post(
        f"/appointments/{appointment_id}/video-session",
        headers=patient_headers
    )
    assert create_response.status_code == 200
    assert create_response.json()["status"] == "scheduled"

    join_response = client.post(
        f"/appointments/{appointment_id}/video-session/join",
        headers=patient_headers
    )

    assert join_response.status_code == 200

    data = join_response.json()

    assert data["status"] == "active"
    assert data["started_at"] is not None
    assert data["ended_at"] is None


def test_doctor_can_join_video_session(client):
    patient_headers, doctor_headers, appointment_id = setup_video_booking(client)

    create_response = client.post(
        f"/appointments/{appointment_id}/video-session",
        headers=patient_headers
    )
    assert create_response.status_code == 200

    join_response = client.post(
        f"/doctors/appointments/{appointment_id}/video-session/join",
        headers=doctor_headers
    )

    assert join_response.status_code == 200

    data = join_response.json()

    assert data["status"] == "active"
    assert data["started_at"] is not None
    assert data["ended_at"] is None


def test_patient_can_end_video_session(client):
    patient_headers, _, appointment_id = setup_video_booking(client)

    create_response = client.post(
        f"/appointments/{appointment_id}/video-session",
        headers=patient_headers
    )
    assert create_response.status_code == 200

    join_response = client.post(
        f"/appointments/{appointment_id}/video-session/join",
        headers=patient_headers
    )
    assert join_response.status_code == 200

    end_response = client.post(
        f"/appointments/{appointment_id}/video-session/end",
        headers=patient_headers
    )

    assert end_response.status_code == 200

    data = end_response.json()

    assert data["status"] == "ended"
    assert data["started_at"] is not None
    assert data["ended_at"] is not None


def test_doctor_can_end_video_session(client):
    patient_headers, doctor_headers, appointment_id = setup_video_booking(client)

    create_response = client.post(
        f"/appointments/{appointment_id}/video-session",
        headers=patient_headers
    )
    assert create_response.status_code == 200

    join_response = client.post(
        f"/doctors/appointments/{appointment_id}/video-session/join",
        headers=doctor_headers
    )
    assert join_response.status_code == 200

    end_response = client.post(
        f"/doctors/appointments/{appointment_id}/video-session/end",
        headers=doctor_headers
    )

    assert end_response.status_code == 200

    data = end_response.json()

    assert data["status"] == "ended"
    assert data["started_at"] is not None
    assert data["ended_at"] is not None
