import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.database import Base, get_session
from app.main import app


@pytest.fixture
def client():
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )

    Base.metadata.create_all(engine)

    def session_override():
        with Session(engine) as session:
            yield session

    app.dependency_overrides[get_session] = session_override
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
    engine.dispose()


@pytest.fixture
def employee():
    return {
        "first_name": "Maya", "last_name": "Chen", "email": "maya@example.com",
        "phone": "+1 555 0100", "job_title": "Product Designer", "department": "Design",
        "location": "New York, US", "status": "Active", "employment_type": "Full-time",
        "start_date": "2025-01-15", "salary": "95000.00",
    }


def test_complete_crud(client, employee):
    response = client.post("/api/employees", json=employee)
    assert response.status_code == 201
    record = response.json()
    employee_id = record["id"]
    assert record["salary"] == "95000.00"
    assert client.get(f"/api/employees/{employee_id}").json()["first_name"] == "Maya"
    assert client.get("/api/employees").json()["total"] == 1
    response = client.patch(
        f"/api/employees/{employee_id}", json={"job_title": "Lead Designer", "status": "On leave"}
    )
    assert response.status_code == 200
    assert response.json()["job_title"] == "Lead Designer"
    assert response.json()["first_name"] == "Maya"
    assert client.get("/api/employees/summary").json() == {
        "total": 1, "active": 0, "on_leave": 1, "inactive": 0, "departments": ["Design"]
    }
    assert client.delete(f"/api/employees/{employee_id}").status_code == 204
    assert client.get(f"/api/employees/{employee_id}").status_code == 404
    assert client.get("/api/employees").json()["total"] == 0


def test_duplicate_email_is_case_insensitive(client, employee):
    assert client.post("/api/employees", json=employee).status_code == 201
    employee["email"] = "MAYA@example.com"
    assert client.post("/api/employees", json=employee).status_code == 409


def test_conflicting_update_preserves_employee(client, employee):
    first = client.post("/api/employees", json=employee).json()
    second = client.post("/api/employees", json={**employee, "email": "second@example.com"}).json()
    response = client.patch(f"/api/employees/{second['id']}", json={"email": first["email"]})
    assert response.status_code == 409
    assert client.get(f"/api/employees/{second['id']}").json()["email"] == "second@example.com"


def test_filter_search_sort_and_pagination(client, employee):
    client.post("/api/employees", json=employee)
    client.post("/api/employees", json={
        **employee, "first_name": "Alex", "email": "alex@example.com",
        "department": "Engineering", "status": "Inactive", "start_date": "2026-02-01",
    })
    assert client.get("/api/employees?search=Maya%20Chen").json()["total"] == 1
    assert client.get("/api/employees?search=%25").json()["total"] == 0
    assert client.get("/api/employees?department=Design&status=Active").json()["total"] == 1
    assert client.get("/api/employees?status=On%20leave").json()["total"] == 0
    page = client.get("/api/employees?page_size=1&page=2").json()
    assert page["total"] == 2
    assert page["items"][0]["first_name"] == "Maya"
    newest = client.get("/api/employees?sort=newest").json()
    assert newest["items"][0]["first_name"] == "Alex"


def test_out_of_range_page_is_clamped_after_deletion(client, employee):
    client.post("/api/employees", json=employee)
    response = client.get("/api/employees?page=99&page_size=1").json()
    assert response["page"] == 1
    assert len(response["items"]) == 1


@pytest.mark.parametrize("patch", [
    {"first_name": "   "}, {"salary": "-1"}, {"salary": "1.001"},
    {"status": "Unknown"}, {"email": "not-an-email"}, {"first_name": None},
    {"salary": None}, {"unexpected": "value"},
])
def test_patch_validation(client, employee, patch):
    employee_id = client.post("/api/employees", json=employee).json()["id"]
    assert client.patch(f"/api/employees/{employee_id}", json=patch).status_code == 422


def test_missing_records_and_invalid_page(client):
    assert client.get("/api/employees/123").status_code == 404
    assert client.patch("/api/employees/123", json={"first_name": "Sam"}).status_code == 404
    assert client.delete("/api/employees/123").status_code == 404
    assert client.get("/api/employees?page=0").status_code == 422
    assert client.get("/api/employees?page_size=101").status_code == 422


def test_create_validation(client, employee):
    assert client.post("/api/employees", json={}).status_code == 422
    assert client.post("/api/employees", json={**employee, "salary": "-1"}).status_code == 422