from backend.auth import hash_password
from backend.admin_models import Admin
from backend.database import get_db
from backend.main import app


def register_test_doctor(client):
    return client.post(
        "/doctors/register",
        json={
            "full_name": "Test Doctor",
            "email": "doctor@example.com",
            "password": "DoctorPass123",
            "specialization": "General Medicine",
            "qualification": "MBBS",
            "hospital_name": "Test Hospital",
            "experience_years": 5,
            "phone": "9876543210"
        }
    )


def create_test_admin(client):
    test_db_factory = app.dependency_overrides[get_db]
    db_generator = test_db_factory()
    db = next(db_generator)

    try:
        admin = Admin(
            full_name="Test Admin",
            email="admin@example.com",
            hashed_password=hash_password("AdminPass123"),
            is_active=True
        )
        db.add(admin)
        db.commit()
    finally:
        db_generator.close()


def login_test_admin(client):
    return client.post(
        "/admin/login",
        json={
            "email": "admin@example.com",
            "password": "AdminPass123"
        }
    )


def test_doctor_registration_success(client):
    response = register_test_doctor(client)

    assert response.status_code == 201
    data = response.json()
    assert data["full_name"] == "Test Doctor"
    assert data["email"] == "doctor@example.com"
    assert data["is_verified"] is False
    assert "hashed_password" not in data


def test_doctor_duplicate_registration(client):
    first_response = register_test_doctor(client)
    second_response = register_test_doctor(client)

    assert first_response.status_code == 201
    assert second_response.status_code == 409


def test_doctor_login_success_while_pending(client):
    register_test_doctor(client)

    response = client.post(
        "/doctors/login",
        json={
            "email": "doctor@example.com",
            "password": "DoctorPass123"
        }
    )

    assert response.status_code == 200
    assert "access_token" in response.json()
    assert response.json()["token_type"] == "bearer"
    assert response.json()["is_verified"] is False
    assert response.json()["verification_status"] == "pending"


def test_doctor_login_wrong_password(client):
    register_test_doctor(client)

    response = client.post(
        "/doctors/login",
        json={
            "email": "doctor@example.com",
            "password": "WrongPass123"
        }
    )

    assert response.status_code == 401


def test_pending_doctor_cannot_access_profile(client):
    register_test_doctor(client)

    login_response = client.post(
        "/doctors/login",
        json={
            "email": "doctor@example.com",
            "password": "DoctorPass123"
        }
    )

    token = login_response.json()["access_token"]

    response = client.get(
        "/doctors/me",
        headers={"Authorization": f"Bearer {token}"}
    )

    assert response.status_code == 403


def test_admin_can_approve_doctor(client):
    register_test_doctor(client)
    create_test_admin(client)

    admin_login = login_test_admin(client)
    assert admin_login.status_code == 200

    admin_token = admin_login.json()["access_token"]

    doctors_response = client.get(
        "/admin/doctors",
        headers={"Authorization": f"Bearer {admin_token}"}
    )

    assert doctors_response.status_code == 200
    doctor_id = doctors_response.json()[0]["id"]

    approval_response = client.patch(
        f"/admin/doctors/{doctor_id}/verification",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={"verification_status": "approved"}
    )

    assert approval_response.status_code == 200
    assert approval_response.json()["verification_status"] == "approved"


def test_approved_doctor_can_access_profile(client):
    register_test_doctor(client)
    create_test_admin(client)

    admin_login = login_test_admin(client)
    admin_token = admin_login.json()["access_token"]

    doctors_response = client.get(
        "/admin/doctors",
        headers={"Authorization": f"Bearer {admin_token}"}
    )
    doctor_id = doctors_response.json()[0]["id"]

    approval_response = client.patch(
        f"/admin/doctors/{doctor_id}/verification",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={"verification_status": "approved"}
    )
    assert approval_response.status_code == 200

    doctor_login = client.post(
        "/doctors/login",
        json={
            "email": "doctor@example.com",
            "password": "DoctorPass123"
        }
    )
    doctor_token = doctor_login.json()["access_token"]

    profile_response = client.get(
        "/doctors/me",
        headers={"Authorization": f"Bearer {doctor_token}"}
    )

    assert profile_response.status_code == 200
    assert profile_response.json()["email"] == "doctor@example.com"


def test_rejected_doctor_cannot_access_profile(client):
    register_test_doctor(client)
    create_test_admin(client)

    admin_login = login_test_admin(client)
    admin_token = admin_login.json()["access_token"]

    doctors_response = client.get(
        "/admin/doctors",
        headers={"Authorization": f"Bearer {admin_token}"}
    )
    doctor_id = doctors_response.json()[0]["id"]

    rejection_response = client.patch(
        f"/admin/doctors/{doctor_id}/verification",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={"verification_status": "rejected"}
    )
    assert rejection_response.status_code == 200

    doctor_login = client.post(
        "/doctors/login",
        json={
            "email": "doctor@example.com",
            "password": "DoctorPass123"
        }
    )
    doctor_token = doctor_login.json()["access_token"]

    profile_response = client.get(
        "/doctors/me",
        headers={"Authorization": f"Bearer {doctor_token}"}
    )

    assert profile_response.status_code == 403


def test_unauthenticated_user_cannot_approve_doctor(client):
    register_test_doctor(client)

    response = client.patch(
        "/admin/doctors/1/verification",
        json={"verification_status": "approved"}
    )

    assert response.status_code == 401

