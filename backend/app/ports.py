from typing import Literal, Protocol

from app.domain import (
    Employee,
    EmployeeCreate,
    EmployeePage,
    EmployeePatch,
    EmployeeSummary,
    EmploymentStatus,
)

SortOrder = Literal["name", "newest", "oldest"]


class EmployeeRepository(Protocol):
    def list(
        self, search: str, department: str | None, status: EmploymentStatus | None,
        page: int, page_size: int, sort: SortOrder,
    ) -> EmployeePage: ...

    def get(self, employee_id: int) -> Employee | None: ...

    def get_by_email(self, email: str) -> Employee | None: ...

    def create(self, data: EmployeeCreate) -> Employee: ...

    def update(self, employee_id: int, data: EmployeePatch) -> Employee: ...

    def delete(self, employee_id: int) -> None: ...

    def summary(self) -> EmployeeSummary: ...