from typing import Annotated

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy.orm import Session

from app.database import get_session
from app.domain import (
    Employee,
    EmployeeCreate,
    EmployeePage,
    EmployeePatch,
    EmployeeSummary,
    EmploymentStatus,
)
from app.ports import SortOrder
from app.repositories import SqlAlchemyEmployeeRepository
from app.services import EmployeeService

router = APIRouter(prefix="/api/employees", tags=["Employees"])


def get_employee_service(session: Annotated[Session, Depends(get_session)]) -> EmployeeService:
    return EmployeeService(SqlAlchemyEmployeeRepository(session))


Service = Annotated[EmployeeService, Depends(get_employee_service)]


@router.get("", response_model=EmployeePage)
def list_employees(
    service: Service,
    search: str = Query(default="", max_length=150),
    department: str | None = Query(default=None, max_length=80),
    status: EmploymentStatus | None = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
    sort: SortOrder = "name",
):
    return service.list(search.strip(), department, status, page, page_size, sort)


@router.get("/summary", response_model=EmployeeSummary)
def employee_summary(service: Service):
    return service.summary()


@router.get("/{employee_id}", response_model=Employee)
def get_employee(employee_id: int, service: Service):
    return service.get(employee_id)


@router.post("", response_model=Employee, status_code=201)
def create_employee(data: EmployeeCreate, service: Service):
    return service.create(data)


@router.patch("/{employee_id}", response_model=Employee)
def update_employee(employee_id: int, data: EmployeePatch, service: Service):
    return service.update(employee_id, data)


@router.delete("/{employee_id}", status_code=204)
def delete_employee(employee_id: int, service: Service):
    service.delete(employee_id)
    return Response(status_code=204)