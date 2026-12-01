from unittest.mock import create_autospec

import pytest

from app.domain import DuplicateEmail, EmployeeCreate, EmployeeNotFound
from app.ports import EmployeeRepository
from app.services import EmployeeService


def test_missing_employee_does_not_call_delete():
    repository = create_autospec(EmployeeRepository, instance=True)
    repository.get.return_value = None
    with pytest.raises(EmployeeNotFound):
        EmployeeService(repository).delete(42)
    repository.delete.assert_not_called()


def test_duplicate_is_rejected_without_database():
    repository = create_autospec(EmployeeRepository, instance=True)
    data = EmployeeCreate(
        first_name="Maya", last_name="Chen", email="maya@example.com",
        job_title="Designer", department="Design", location="Remote",
        start_date="2025-01-15", salary="95000",
    )
    repository.get_by_email.return_value = object()
    with pytest.raises(DuplicateEmail):
        EmployeeService(repository).create(data)
    repository.create.assert_not_called()