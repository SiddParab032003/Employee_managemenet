import os
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app.main import app


@pytest.mark.skipif(
    os.getenv("RUN_MYSQL_TESTS") != "1", reason="Requires a migrated MySQL database"
)
def test_mysql_crud_round_trip():
    email = f"integration-{uuid4().hex}@example.com"
    payload = {
        "first_name": "MySQL", "last_name": "Integration", "email": email,
        "job_title": "Engineer", "department": "Engineering", "location": "Remote",
        "start_date": "2026-01-15", "salary": "123456.78",
    }
    with TestClient(app) as client:
        response = client.post("/api/employees", json=payload)
        assert response.status_code == 201
        employee_id = response.json()["id"]
        try:
            assert response.json()["salary"] == "123456.78"
            assert client.get(f"/api/employees/{employee_id}").status_code == 200
            search = client.get("/api/employees", params={"search": email}).json()
            assert search["total"] == 1
            assert client.post("/api/employees", json=payload).status_code == 409
            update = client.patch(
                f"/api/employees/{employee_id}", json={"salary": "98765.43", "status": "On leave"}
            )
            assert update.status_code == 200
            assert update.json()["salary"] == "98765.43"
            assert update.json()["status"] == "On leave"
        finally:
            assert client.delete(f"/api/employees/{employee_id}").status_code == 204
        assert client.get(f"/api/employees/{employee_id}").status_code == 404