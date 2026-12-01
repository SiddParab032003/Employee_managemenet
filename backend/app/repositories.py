from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import EmployeeRecord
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
from app.ports import SortOrder


class SqlAlchemyEmployeeRepository:
    def __init__(self, session: Session):
        self.session = session

    def list(
        self, search: str, department: str | None, status: EmploymentStatus | None,
        page: int, page_size: int, sort: SortOrder,
    ) -> EmployeePage:
        query = select(EmployeeRecord)
        if search:
            query = query.where(or_(
                (EmployeeRecord.first_name + " " + EmployeeRecord.last_name)
                .icontains(search, autoescape=True),
                EmployeeRecord.email.icontains(search, autoescape=True),
                EmployeeRecord.job_title.icontains(search, autoescape=True),
            ))
        if department:
            query = query.where(EmployeeRecord.department == department)
        if status:
            query = query.where(EmployeeRecord.status == status.value)
        total = self.session.scalar(select(func.count()).select_from(query.subquery())) or 0
        page = min(page, max(1, (total + page_size - 1) // page_size))
        ordering = {
            "name": (EmployeeRecord.first_name.asc(), EmployeeRecord.last_name.asc()),
            "newest": (EmployeeRecord.start_date.desc(),),
            "oldest": (EmployeeRecord.start_date.asc(),),
        }
        records = self.session.scalars(
            query.order_by(*ordering[sort], EmployeeRecord.id.asc())
            .offset((page - 1) * page_size).limit(page_size)
        ).all()
        return EmployeePage(
            items=[Employee.model_validate(record) for record in records],
            total=total, page=page, page_size=page_size,
        )

    def get(self, employee_id: int) -> Employee | None:
        record = self.session.get(EmployeeRecord, employee_id)
        return Employee.model_validate(record) if record else None

    def get_by_email(self, email: str) -> Employee | None:
        record = self.session.scalar(select(EmployeeRecord).where(EmployeeRecord.email == email))
        return Employee.model_validate(record) if record else None

    def create(self, data: EmployeeCreate) -> Employee:
        record = EmployeeRecord(**data.model_dump())
        self.session.add(record)
        self._commit()
        self.session.refresh(record)
        return Employee.model_validate(record)

    def update(self, employee_id: int, data: EmployeePatch) -> Employee:
        record = self.session.get(EmployeeRecord, employee_id)
        if record is None:
            raise EmployeeNotFound
        for field, value in data.model_dump(exclude_unset=True).items():
            setattr(record, field, value)
        self._commit()
        self.session.refresh(record)
        return Employee.model_validate(record)

    def delete(self, employee_id: int) -> None:
        record = self.session.get(EmployeeRecord, employee_id)
        if record is not None:
            self.session.delete(record)
            self._commit()

    def summary(self) -> EmployeeSummary:
        counts = dict(self.session.execute(
            select(EmployeeRecord.status, func.count()).group_by(EmployeeRecord.status)
        ).all())
        departments = list(self.session.scalars(
            select(EmployeeRecord.department).distinct().order_by(EmployeeRecord.department)
        ).all())
        return EmployeeSummary(
            total=sum(counts.values()), active=counts.get("Active", 0),
            on_leave=counts.get("On leave", 0), inactive=counts.get("Inactive", 0),
            departments=departments,
        )

    def _commit(self) -> None:
        try:
            self.session.commit()
        except IntegrityError as exc:
            self.session.rollback()
            if "UNIQUE constraint failed" in str(exc.orig) or exc.orig.args[0] == 1062:
                raise DuplicateEmail from None
            raise