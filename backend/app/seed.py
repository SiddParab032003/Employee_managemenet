from app.database import SessionLocal
from app.domain import EmployeeCreate
from app.repositories import SqlAlchemyEmployeeRepository
from app.services import EmployeeService

PEOPLE = [
    ("Alex", "Morgan", "Senior Product Designer", "Design", "San Francisco, US", "Active"),
    ("Amara", "Okafor", "Engineering Manager", "Engineering", "London, UK", "Active"),
    ("Daniel", "Kim", "Frontend Engineer", "Engineering", "Seoul, KR", "Active"),
    ("Elena", "Rodriguez", "Brand Strategist", "Marketing", "Barcelona, ES", "On leave"),
    ("Ethan", "Williams", "Financial Analyst", "Finance", "New York, US", "Active"),
    ("Isabella", "Rossi", "People Partner", "People", "Milan, IT", "Active"),
    ("James", "Wilson", "Account Executive", "Sales", "Austin, US", "Inactive"),
    ("Liam", "O'Connor", "Backend Engineer", "Engineering", "Dublin, IE", "Active"),
    ("Maya", "Chen", "Product Design Lead", "Design", "San Francisco, US", "Active"),
    ("Noah", "Patel", "Growth Manager", "Marketing", "Remote", "Active"),
    ("Olivia", "Taylor", "Operations Manager", "Operations", "London, UK", "On leave"),
    ("Priya", "Sharma", "Product Manager", "Product", "Bengaluru, IN", "Active"),
    ("Sofia", "Andersen", "UX Researcher", "Design", "Copenhagen, DK", "Active"),
    ("Theo", "Martin", "Data Analyst", "Operations", "Paris, FR", "Active"),
]


def seed():
    added = 0
    with SessionLocal() as session:
        repository = SqlAlchemyEmployeeRepository(session)
        service = EmployeeService(repository)
        for index, (first, last, title, department, location, status) in enumerate(PEOPLE):
            email = f"{first.lower()}.{last.lower().replace(chr(39), '')}@example.com"
            if repository.get_by_email(email):
                continue
            service.create(EmployeeCreate(
                first_name=first, last_name=last, email=email, job_title=title,
                department=department, location=location, status=status,
                phone=f"+1 415 555 {100 + index:04}",
                start_date=f"2025-{index % 12 + 1:02}-{index % 20 + 1:02}",
                salary=str(72000 + index * 3500), employment_type="Full-time",
            ))
            added += 1
    print(f"Added {added} sample employees. Existing employees were not changed.")


if __name__ == "__main__":
    seed()