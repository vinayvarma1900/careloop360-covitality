
import pytest
from datetime import datetime, timedelta

from backend.database import get_db
from backend.doctor_models import Doctor
from backend.main import app


def get_test_db():
    db_generator = app.dependency_overrides[get_db]()
    db = next(db_generator)
    return db, db_generator


def setup_booking(client):
    patient_response = client.post(
        "/register",
        json={
            "full_name": "Appointment Test Patient",
            "email": "appointment-patient@example.com",
            "password": "PatientPass123"
        }
    )
    assert patient_response.status_code == 201

    patient_login = client.post(
        "/login",
        json={
            "email": "appointment-patient@example.com",
            "password": "PatientPass123"
        }
    )
    assert patient_login.status_code == 200

    patient_headers = {
        "Authorization": f"Bearer {patient_login.json()['access_token']}"
    }

    doctor_response = client.post(
        "/doctors/register",
        json={
            "full_name": "Appointment Test Doctor",
            "email": "appointment-doctor@example.com",
            "password": "DoctorPass123",
            "specialization": "General Medicine",
            "qualification": "MBBS",
            "hospital_name": "Test Hospital",
            "experience_years": 5,
            "phone": "9876543210"
        }
    )
    assert doctor_response.status_code == 201

    db, db_generator = get_test_db()
    try:
        doctor = db.query(Doctor).filter(
            Doctor.email == "appointment-doctor@example.com"
        ).first()
        doctor.verification_status = "approved"
        db.commit()
    finally:
        db.close()
        db_generator.close()

    doctor_login = client.post(
        "/doctors/login",
        json={
            "email": "appointment-doctor@example.com",
            "password": "DoctorPass123"
        }
    )
    assert doctor_login.status_code == 200

    doctor_headers = {
        "Authorization": f"Bearer {doctor_login.json()['access_token']}"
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

    return patient_headers, doctor_headers


def create_second_patient(client):
    register_response = client.post(
        "/register",
        json={
            "full_name": "Second Test Patient",
            "email": "second-patient@example.com",
            "password": "PatientPass123"
        }
    )
    assert register_response.status_code == 201

    login_response = client.post(
        "/login",
        json={
            "email": "second-patient@example.com",
            "password": "PatientPass123"
        }
    )
    assert login_response.status_code == 200

    return {
        "Authorization": (
            f"Bearer {login_response.json()['access_token']}"
        )
    }


def get_future_appointment_datetime(hour=9, minute=30):
    now = datetime.now().astimezone()

    # Python weekday: Monday=0, Tuesday=1.
    # The doctor in setup_booking is available on Tuesday.
    days_ahead = (1 - now.weekday()) % 7

    appointment_date = now.date() + timedelta(days=days_ahead)

    appointment_datetime = datetime.combine(
        appointment_date,
        datetime.min.time().replace(hour=hour, minute=minute),
        tzinfo=now.tzinfo
    )

    # If today's Tuesday slot has already passed, use next Tuesday.
    if appointment_datetime <= now:
        appointment_datetime += timedelta(days=7)

    return appointment_datetime.isoformat()


def book_test_slot(
    client,
    patient_headers,
    appointment_datetime=None
):
    if appointment_datetime is None:
        appointment_datetime = get_future_appointment_datetime()

    return client.post(
        "/appointments",
        headers=patient_headers,
        json={
            "doctor_id": 1,
            "appointment_datetime": appointment_datetime,
            "reason": "Routine follow-up test"
        }
    )


def set_appointment_status(appointment_id, new_status):
    db, db_generator = get_test_db()
    try:
        from backend.appointment_models import Appointment

        appointment = db.query(Appointment).filter(
            Appointment.id == appointment_id
        ).first()
        appointment.status = new_status
        db.commit()
    finally:
        db.close()
        db_generator.close()


@pytest.mark.parametrize(
    "occupied_status",
    ["pending", "accepted", "completed"]
)
def test_booking_rejects_occupied_appointment_slot(
    client,
    occupied_status
):
    patient_headers, _ = setup_booking(client)

    first_response = book_test_slot(client, patient_headers)
    assert first_response.status_code == 201

    set_appointment_status(first_response.json()["id"], occupied_status)

    duplicate_response = book_test_slot(client, patient_headers)

    assert duplicate_response.status_code == 409
    assert duplicate_response.json()["detail"] == (
        "This appointment slot is already booked"
    )


def test_rejected_appointment_releases_slot(client):
    patient_headers, _ = setup_booking(client)

    first_response = book_test_slot(client, patient_headers)
    assert first_response.status_code == 201

    set_appointment_status(first_response.json()["id"], "rejected")

    second_response = book_test_slot(client, patient_headers)

    assert second_response.status_code == 201
    assert second_response.json()["status"] == "pending"


def test_patient_can_cancel_pending_appointment(client):
    patient_headers, _ = setup_booking(client)

    booking_response = book_test_slot(client, patient_headers)
    assert booking_response.status_code == 201

    appointment_id = booking_response.json()["id"]

    cancel_response = client.patch(
        f"/appointments/{appointment_id}/cancel",
        headers=patient_headers
    )

    assert cancel_response.status_code == 200
    assert cancel_response.json()["status"] == "cancelled"


def test_cancelled_appointment_releases_slot(client):
    patient_headers, _ = setup_booking(client)

    first_response = book_test_slot(client, patient_headers)
    assert first_response.status_code == 201

    appointment_id = first_response.json()["id"]

    cancel_response = client.patch(
        f"/appointments/{appointment_id}/cancel",
        headers=patient_headers
    )

    assert cancel_response.status_code == 200
    assert cancel_response.json()["status"] == "cancelled"

    second_response = book_test_slot(client, patient_headers)

    assert second_response.status_code == 201
    assert second_response.json()["status"] == "pending"


def test_patient_cannot_cancel_completed_appointment(client):
    patient_headers, _ = setup_booking(client)

    booking_response = book_test_slot(client, patient_headers)
    assert booking_response.status_code == 201

    appointment_id = booking_response.json()["id"]

    set_appointment_status(appointment_id, "completed")

    cancel_response = client.patch(
        f"/appointments/{appointment_id}/cancel",
        headers=patient_headers
    )

    assert cancel_response.status_code == 400
    assert cancel_response.json()["detail"] == (
        "Only pending or accepted appointments can be cancelled"
    )


def test_patient_can_reschedule_pending_appointment(client):
    patient_headers, _ = setup_booking(client)

    booking_response = book_test_slot(client, patient_headers)
    assert booking_response.status_code == 201

    appointment_id = booking_response.json()["id"]

    new_appointment_datetime = get_future_appointment_datetime(10, 0)

    reschedule_response = client.patch(
        f"/appointments/{appointment_id}/reschedule",
        headers=patient_headers,
        json={
            "appointment_datetime": new_appointment_datetime
        }
    )

    assert reschedule_response.status_code == 200
    assert reschedule_response.json()["status"] == "pending"
    assert reschedule_response.json()["appointment_datetime"].startswith(
        new_appointment_datetime[:16]
    )


def test_patient_cannot_cancel_another_patients_appointment(client):
    patient_headers, _ = setup_booking(client)

    booking_response = book_test_slot(client, patient_headers)
    assert booking_response.status_code == 201

    appointment_id = booking_response.json()["id"]

    second_patient_headers = create_second_patient(client)

    cancel_response = client.patch(
        f"/appointments/{appointment_id}/cancel",
        headers=second_patient_headers
    )

    assert cancel_response.status_code == 404
    assert cancel_response.json()["detail"] == "Appointment not found"


def test_patient_cannot_reschedule_another_patients_appointment(client):
    patient_headers, _ = setup_booking(client)

    booking_response = book_test_slot(client, patient_headers)
    assert booking_response.status_code == 201

    appointment_id = booking_response.json()["id"]

    second_patient_headers = create_second_patient(client)

    reschedule_response = client.patch(
        f"/appointments/{appointment_id}/reschedule",
        headers=second_patient_headers,
        json={
            "appointment_datetime": get_future_appointment_datetime(10, 0)
        }
    )

    assert reschedule_response.status_code == 404
    assert reschedule_response.json()["detail"] == "Appointment not found"
