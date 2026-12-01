from app.domain import (
    DuplicateEmail,
    Employee,
    EmployeeCreate,
    EmployeeNotFound,
    EmployeePage,
    EmployeePatch,
    EmployeeSummary,
    EmploymentStatus,
)
from app.ports import EmployeeRepository, SortOrder


class EmployeeService:
    def __init__(self, repository: EmployeeRepository):
        self.repository = repository

    def list(
        self, search: str, department: str | None, status: EmploymentStatus | None,
        page: int, page_size: int, sort: SortOrder,
    ) -> EmployeePage:
        return self.repository.list(search, department, status, page, page_size, sort)

    def get(self, employee_id: int) -> Employee:
        employee = self.repository.get(employee_id)
        if employee is None:
            raise EmployeeNotFound
        return employee

    def create(self, data: EmployeeCreate) -> Employee:
        if self.repository.get_by_email(str(data.email)):
            raise DuplicateEmail
        return self.repository.create(data)

    def update(self, employee_id: int, data: EmployeePatch) -> Employee:
        self.get(employee_id)
        if data.email:
            existing = self.repository.get_by_email(str(data.email))
            if existing and existing.id != employee_id:
                raise DuplicateEmail
        return self.repository.update(employee_id, data)

    def delete(self, employee_id: int) -> None:
        self.get(employee_id)
        self.repository.delete(employee_id)

    def summary(self) -> EmployeeSummary:
        return self.repository.summary()