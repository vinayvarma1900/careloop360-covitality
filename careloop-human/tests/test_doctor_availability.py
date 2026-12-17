
from backend.auth import hash_password
from backend.admin_models import Admin
from backend.database import get_db
from backend.doctor_models import Doctor
from backend.main import app


def create_approved_doctor(
    client,
    email="availability@example.com",
    full_name="Availability Doctor",
    phone="9876543210"
):
    response = client.post(
        "/doctors/register",
        json={
            "full_name": full_name,
            "email": email,
            "password": "DoctorPass123",
            "specialization": "General Medicine",
            "qualification": "MBBS",
            "hospital_name": "Test Hospital",
            "experience_years": 5,
            "phone": phone
        }
    )

    assert response.status_code == 201, response.text

    test_db_factory = app.dependency_overrides[get_db]
    db_generator = test_db_factory()
    db = next(db_generator)

    try:
        doctor = db.query(Doctor).filter(
            Doctor.email == email
        ).first()

        assert doctor is not None

        doctor.verification_status = "approved"

        admin = Admin(
            full_name="Test Admin",
            email=f"admin-{email}",
            hashed_password=hash_password("AdminPass123"),
            is_active=True
        )

        db.add(admin)
        db.commit()
    finally:
        db_generator.close()

    login_response = client.post(
        "/doctors/login",
        json={
            "email": email,
            "password": "DoctorPass123"
        }
    )

    assert login_response.status_code == 200, login_response.text

    return login_response.json()["access_token"]


def create_schedule(client, headers):
    return client.post(
        "/doctors/availability",
        headers=headers,
        json={
            "day_of_week": 0,
            "start_time": "09:00",
            "end_time": "12:00",
            "slot_duration_minutes": 30
        }
    )


def test_doctor_can_view_own_availability(client):
    token = create_approved_doctor(client)

    response = client.get(
        "/doctors/availability",
        headers={"Authorization": f"Bearer {token}"}
    )

    assert response.status_code == 200
    assert response.json() == []


def test_doctor_can_create_and_view_availability(client):
    token = create_approved_doctor(client)
    headers = {"Authorization": f"Bearer {token}"}

    create_response = create_schedule(client, headers)

    assert create_response.status_code == 201

    created_schedule = create_response.json()

    assert created_schedule["day_of_week"] == 0
    assert created_schedule["start_time"] == "09:00:00"
    assert created_schedule["end_time"] == "12:00:00"
    assert created_schedule["slot_duration_minutes"] == 30
    assert created_schedule["is_active"] is True

    list_response = client.get(
        "/doctors/availability",
        headers=headers
    )

    assert list_response.status_code == 200
    assert len(list_response.json()) == 1
    assert list_response.json()[0]["id"] == created_schedule["id"]


def test_doctor_cannot_view_availability_without_login(client):
    response = client.get("/doctors/availability")

    assert response.status_code == 401


def test_patient_cannot_view_doctor_management_availability(client):
    patient_response = client.post(
        "/register",
        json={
            "full_name": "Test Patient",
            "email": "availability-patient@example.com",
            "password": "PatientPass123"
        }
    )

    assert patient_response.status_code == 201

    login_response = client.post(
        "/login",
        json={
            "email": "availability-patient@example.com",
            "password": "PatientPass123"
        }
    )

    assert login_response.status_code == 200

    token = login_response.json()["access_token"]

    response = client.get(
        "/doctors/availability",
        headers={"Authorization": f"Bearer {token}"}
    )

    assert response.status_code == 403


def test_doctor_cannot_create_overlapping_availability(client):
    token = create_approved_doctor(client)
    headers = {"Authorization": f"Bearer {token}"}

    first_response = create_schedule(client, headers)

    assert first_response.status_code == 201

    overlapping_response = client.post(
        "/doctors/availability",
        headers=headers,
        json={
            "day_of_week": 0,
            "start_time": "11:00",
            "end_time": "14:00",
            "slot_duration_minutes": 30
        }
    )

    assert overlapping_response.status_code == 409


def test_doctor_cannot_create_invalid_availability_time(client):
    token = create_approved_doctor(client)
    headers = {"Authorization": f"Bearer {token}"}

    response = client.post(
        "/doctors/availability",
        headers=headers,
        json={
            "day_of_week": 0,
            "start_time": "14:00",
            "end_time": "12:00",
            "slot_duration_minutes": 30
        }
    )

    assert response.status_code == 400


def test_doctor_can_deactivate_own_availability(client):
    token = create_approved_doctor(client)
    headers = {"Authorization": f"Bearer {token}"}

    create_response = create_schedule(client, headers)
    assert create_response.status_code == 201

    schedule_id = create_response.json()["id"]

    deactivate_response = client.delete(
        f"/doctors/availability/{schedule_id}",
        headers=headers
    )

    assert deactivate_response.status_code == 200
    assert deactivate_response.json()["is_active"] is False

    # The schedule should remain in the doctor's management history.
    list_response = client.get(
        "/doctors/availability",
        headers=headers
    )

    assert list_response.status_code == 200
    assert len(list_response.json()) == 1
    assert list_response.json()[0]["is_active"] is False


def test_doctor_cannot_deactivate_another_doctors_availability(client):
    first_token = create_approved_doctor(
        client,
        email="first-availability@example.com",
        full_name="First Doctor",
        phone="9876543210"
    )

    first_headers = {
        "Authorization": f"Bearer {first_token}"
    }

    create_response = create_schedule(client, first_headers)
    assert create_response.status_code == 201

    schedule_id = create_response.json()["id"]

    second_token = create_approved_doctor(
        client,
        email="second-availability@example.com",
        full_name="Second Doctor",
        phone="9843575246"
    )

    second_headers = {
        "Authorization": f"Bearer {second_token}"
    }

    response = client.delete(
        f"/doctors/availability/{schedule_id}",
        headers=second_headers
    )

    assert response.status_code == 404

    # The original doctor's schedule must remain active.
    original_list = client.get(
        "/doctors/availability",
        headers=first_headers
    )

    assert original_list.status_code == 200
    assert len(original_list.json()) == 1
    assert original_list.json()[0]["is_active"] is True


def test_inactive_schedule_is_hidden_from_patients(client):
    doctor_token = create_approved_doctor(client)
    doctor_headers = {
        "Authorization": f"Bearer {doctor_token}"
    }

    create_response = create_schedule(client, doctor_headers)
    assert create_response.status_code == 201

    created_schedule = create_response.json()
    doctor_id = created_schedule["doctor_id"]
    schedule_id = created_schedule["id"]

    deactivate_response = client.delete(
        f"/doctors/availability/{schedule_id}",
        headers=doctor_headers
    )

    assert deactivate_response.status_code == 200

    patient_registration = client.post(
        "/register",
        json={
            "full_name": "Availability Patient",
            "email": "availability-visibility@example.com",
            "password": "PatientPass123"
        }
    )

    assert patient_registration.status_code == 201

    patient_login = client.post(
        "/login",
        json={
            "email": "availability-visibility@example.com",
            "password": "PatientPass123"
        }
    )

    assert patient_login.status_code == 200

    patient_headers = {
        "Authorization": (
            f"Bearer {patient_login.json()['access_token']}"
        )
    }

    patient_response = client.get(
        f"/doctors/{doctor_id}/availability",
        headers=patient_headers
    )

    assert patient_response.status_code == 200
    assert patient_response.json() == []
