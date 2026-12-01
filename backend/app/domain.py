from datetime import date
from decimal import Decimal
from enum import Enum

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


class EmploymentStatus(str, Enum):
    ACTIVE = "Active"
    ON_LEAVE = "On leave"
    INACTIVE = "Inactive"


class EmployeeCreate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    first_name: str = Field(min_length=1, max_length=80)
    last_name: str = Field(min_length=1, max_length=80)
    email: EmailStr = Field(max_length=254)
    phone: str = Field(default="", max_length=30)
    job_title: str = Field(min_length=1, max_length=120)
    department: str = Field(min_length=1, max_length=80)
    location: str = Field(min_length=1, max_length=120)
    status: EmploymentStatus = EmploymentStatus.ACTIVE
    employment_type: str = Field(default="Full-time", pattern="^(Full-time|Part-time|Contract)$")
    start_date: date
    salary: Decimal = Field(ge=0, le=9999999999, max_digits=12, decimal_places=2)

    @field_validator("email", mode="after")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        return value.lower()


class EmployeePatch(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    first_name: str | None = Field(default=None, min_length=1, max_length=80)
    last_name: str | None = Field(default=None, min_length=1, max_length=80)
    email: EmailStr | None = Field(default=None, max_length=254)
    phone: str | None = Field(default=None, max_length=30)
    job_title: str | None = Field(default=None, min_length=1, max_length=120)
    department: str | None = Field(default=None, min_length=1, max_length=80)
    location: str | None = Field(default=None, min_length=1, max_length=120)
    status: EmploymentStatus | None = None
    employment_type: str | None = Field(
        default=None, pattern="^(Full-time|Part-time|Contract)$"
    )
    start_date: date | None = None
    salary: Decimal | None = Field(
        default=None, ge=0, le=9999999999, max_digits=12, decimal_places=2
    )

    @field_validator("*", mode="before")
    @classmethod
    def reject_explicit_null(cls, value: object) -> object:
        if value is None:
            raise ValueError("Fields cannot be null; omit fields that should not change")
        return value

    @field_validator("email", mode="after")
    @classmethod
    def normalize_email(cls, value: str | None) -> str | None:
        return value.lower() if value else value


class Employee(EmployeeCreate):
    id: int
    model_config = ConfigDict(from_attributes=True)


class EmployeePage(BaseModel):
    items: list[Employee]
    total: int
    page: int
    page_size: int


class EmployeeSummary(BaseModel):
    total: int
    active: int
    on_leave: int
    inactive: int
    departments: list[str]


class EmployeeNotFound(Exception):
    pass


class DuplicateEmail(Exception):
    pass