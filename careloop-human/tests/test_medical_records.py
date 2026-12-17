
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


def upload_test_pdf(client, headers, filename="report.pdf"):
    return client.post(
        "/medical-records/upload",
        headers=headers,
        data={
            "title": "Blood Test Report",
            "record_type": "lab_report",
            "description": "Automated test report"
        },
        files={
            "file": (
                filename,
                b"%PDF-1.4\nMedical record test content",
                "application/pdf"
            )
        }
    )


def test_patient_can_upload_medical_record(client):
    headers = register_and_login_patient(
        client,
        "medical-upload@example.com"
    )

    response = upload_test_pdf(client, headers)

    assert response.status_code == 201
    assert response.json()["title"] == "Blood Test Report"
    assert response.json()["record_type"] == "lab_report"
    assert response.json()["uploaded_by_role"] == "patient"
    assert response.json()["original_filename"] == "report.pdf"
    assert "stored_filename" not in response.json()


def test_patient_can_list_own_medical_records(client):
    headers = register_and_login_patient(
        client,
        "medical-list@example.com"
    )

    upload_response = upload_test_pdf(client, headers)
    assert upload_response.status_code == 201

    response = client.get(
        "/medical-records/mine",
        headers=headers
    )

    assert response.status_code == 200
    assert len(response.json()) == 1
    assert response.json()[0]["title"] == "Blood Test Report"


def test_patient_can_download_own_medical_record(client):
    headers = register_and_login_patient(
        client,
        "medical-download@example.com"
    )

    upload_response = upload_test_pdf(client, headers)
    assert upload_response.status_code == 201

    record_id = upload_response.json()["id"]

    response = client.get(
        f"/medical-records/{record_id}/download",
        headers=headers
    )

    assert response.status_code == 200
    assert response.content.startswith(b"%PDF-1.4")
    assert "attachment" in response.headers["content-disposition"]


def test_patient_cannot_access_another_patients_record(client):
    first_headers = register_and_login_patient(
        client,
        "medical-owner@example.com"
    )

    upload_response = upload_test_pdf(client, first_headers)
    assert upload_response.status_code == 201

    record_id = upload_response.json()["id"]

    second_headers = register_and_login_patient(
        client,
        "medical-other@example.com"
    )

    list_response = client.get(
        "/medical-records/mine",
        headers=second_headers
    )

    assert list_response.status_code == 200
    assert list_response.json() == []

    download_response = client.get(
        f"/medical-records/{record_id}/download",
        headers=second_headers
    )

    assert download_response.status_code == 404


def test_medical_record_upload_requires_authentication(client):
    response = upload_test_pdf(client, {})

    assert response.status_code == 401


def test_medical_record_rejects_unsupported_file_type(client):
    headers = register_and_login_patient(
        client,
        "medical-invalid-type@example.com"
    )

    response = client.post(
        "/medical-records/upload",
        headers=headers,
        data={
            "title": "Unsupported File",
            "record_type": "other"
        },
        files={
            "file": (
                "report.txt",
                b"Some text",
                "text/plain"
            )
        }
    )

    assert response.status_code == 400


def test_medical_record_rejects_invalid_pdf_signature(client):
    headers = register_and_login_patient(
        client,
        "medical-invalid-signature@example.com"
    )

    response = client.post(
        "/medical-records/upload",
        headers=headers,
        data={
            "title": "Invalid PDF",
            "record_type": "lab_report"
        },
        files={
            "file": (
                "fake.pdf",
                b"This is not a real PDF",
                "application/pdf"
            )
        }
    )

    assert response.status_code == 400


def test_medical_record_rejects_file_over_10_mb(client):
    headers = register_and_login_patient(
        client,
        "medical-large-file@example.com"
    )

    oversized_content = (
        b"%PDF-1.4\n"
        + b"A" * (10 * 1024 * 1024)
    )

    response = client.post(
        "/medical-records/upload",
        headers=headers,
        data={
            "title": "Oversized Report",
            "record_type": "lab_report"
        },
        files={
            "file": (
                "large.pdf",
                oversized_content,
                "application/pdf"
            )
        }
    )

    assert response.status_code == 413
