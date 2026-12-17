def test_health_endpoint(client):
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {
        "project": "CARELOOP 360",
        "status": "healthy"
    }


def test_home_endpoint(client):
    response = client.get("/")

    assert response.status_code == 200
    assert response.json()["project"] == "CARELOOP 360"
    assert response.json()["status"] == (
        "Backend is running successfully"
    )
