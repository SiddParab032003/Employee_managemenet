# Folks Employee Management

Separate **React + TypeScript** frontend and **FastAPI** backend, backed by **MySQL 8.4**. Includes employee create, read, update and delete; profiles; search; status and department filters; sorting; pagination; CSV export; validation; and optional sample data.

## Run With MySQL (Recommended)

Requires Docker Engine and the Docker Compose plugin. Run from this directory:

```bash
cp .env.example .env
docker compose up --build -d
docker compose exec backend python -m app.seed
```

The seed command is optional and safe to rerun: it adds sample employees without changing existing records. Without seeding, the app opens with an empty directory.

- Frontend: http://localhost:5173
- Backend / Swagger documentation: http://localhost:8000/docs
- Database health: http://localhost:8000/api/health
- MySQL: localhost:3306 (credentials in your root `.env`)

The backend runs Alembic migrations before serving requests. MySQL data lives in the named `mysql_data` volume and survives container restarts. `docker compose down` stops the application without deleting that volume. Do not use `down -v` unless you intend to delete all database data.

Defaults are for local development only. Replace passwords before using real data. URL-encode special characters in the database URL, or use URL-safe local passwords. If preview servers are already using ports 8000 or 5173, stop those servers before starting the complete Compose stack.

## Local Development

Requires Python 3.11+, Node 22.12+ (Node 24 recommended), and MySQL 8.x. You can start only MySQL with `docker compose up -d mysql`, or create a `people` database and user in an existing MySQL installation.

Backend, in one terminal:

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -e '.[test]'
cp .env.example .env
# Set DATABASE_URL in .env to your MySQL connection.
alembic upgrade head
python -m app.seed
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Frontend, in a separate terminal:

```bash
cd frontend
npm ci
npm run dev -- --host 127.0.0.1 --port 5173
```

Vite forwards `/api` requests to port 8000. The Docker frontend uses Nginx to do the same, so the browser uses same-origin requests. Set `VITE_API_URL` at build time only if deploying the API at another address, and update backend `CORS_ORIGINS` accordingly. This value is public, never a secret.

### Preview Without MySQL

When MySQL/Docker is unavailable, an **explicit SQLite preview** can run the exact same application. This is a convenience for UI development, not a replacement for the requested MySQL deployment. From `backend`, after installing dependencies:

```bash
export DATABASE_URL=sqlite:///./preview.db
alembic upgrade head
python -m app.seed
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Run the frontend as above. MySQL remains the backend's default when `DATABASE_URL` is not overridden. There is no silent fallback to SQLite and no browser-only/mock employee storage.

## Architecture And SOLID

```text
frontend/
  src/components/    Accessible forms, dialogs, employee profiles
  src/pages/         Directory and view state
  src/lib/           API client, types, server-state hooks, formatting
backend/
  app/api.py         HTTP routes and dependency composition
  app/services.py    Employee use cases and business rules
  app/ports.py       EmployeeRepository protocol
  app/repositories.py  SQLAlchemy persistence adapter
  app/domain.py      Validated domain inputs, outputs, errors
  app/database.py    ORM mappings and request-scoped sessions
  migrations/       Versioned Alembic schema changes
  tests/            API, service, and opt-in MySQL tests
```

- **Single responsibility:** HTTP, business rules, persistence, configuration and presentation have separate owners.
- **Open/closed:** add another repository adapter without rewriting employee business rules.
- **Liskov substitution:** repository implementations must satisfy the same typed protocol and behavioral contract; service tests substitute a mock without using a database.
- **Interface segregation:** the repository exposes only employee operations; HTTP and health-check concerns do not leak into its contract.
- **Dependency inversion:** `EmployeeService` depends on the repository protocol, not SQLAlchemy. FastAPI's dependency provider chooses the concrete adapter.

The database has a unique email index as the final defense against concurrent duplicates. Emails are normalized to lowercase. Salaries use exact `DECIMAL(12,2)` storage and string JSON serialization. PATCH changes only supplied fields, rejects explicit nulls, and validates all updated values. CSV cells are escaped and protected against spreadsheet formula injection. Employee changes invalidate list, summary, and profile caches.

## API

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/employees` | Paginated list; `search`, `department`, `status`, `sort`, `page`, `page_size` |
| GET | `/api/employees/summary` | Global headcounts and department names |
| GET | `/api/employees/{id}` | Employee details |
| POST | `/api/employees` | Create employee (201) |
| PATCH | `/api/employees/{id}` | Update supplied fields |
| DELETE | `/api/employees/{id}` | Delete employee (204) |
| GET | `/api/health` | Database connectivity (200 or 503) |

Missing employees return 404, duplicate emails 409, and invalid input 422. Status values are `Active`, `On leave`, `Inactive`. Sort values are `name`, `newest`, `oldest` (the last two use employee start dates). Pages beyond the last page are clamped to the last valid page. Salary currency is USD.

## Verify

From the project root:

```bash
backend/.venv/bin/pytest backend/tests -q
backend/.venv/bin/ruff check backend/app backend/tests backend/migrations
npm run build --prefix frontend
npm run lint --prefix frontend
```

The default test suite uses isolated in-memory SQLite databases; it does not touch your application database. To additionally exercise an actual **migrated test MySQL database**, set `DATABASE_URL` to that database and run:

```bash
RUN_MYSQL_TESTS=1 backend/.venv/bin/pytest backend/tests -q
```

The opt-in test creates a uniquely named employee and cleans it up. Use a dedicated test database, not production. CI provisions MySQL 8.4 and runs this test along with migrations, lint, build and browser tests.

With frontend and backend servers running, install Chromium and run browser tests:

```bash
cd frontend
npx playwright install chromium
npm run test:e2e
```

These verify CRUD, persistence across reloads, validation, deletion cancellation, export, keyboard dismissal and overflow at desktop and mobile sizes. They create uniquely named records and clean up afterward. Set `E2E_BASE_URL` for another frontend URL.

For schema changes, update the ORM model, then run `alembic revision --autogenerate -m "describe change"` from `backend`, review the generated migration, and run `alembic upgrade head`.

## Deployment Boundary

This is a local/internal CRUD application, **not an authenticated HR system**. Authentication, role-based authorization, audit logging, TLS, backups and employee-data retention controls must be added before exposing it publicly or storing real personnel/salary information. Local Compose ports bind only to `127.0.0.1`. Sample identities are fictional; the workspace photograph is from [Unsplash](https://unsplash.com/photos/1497366754035-f200968a6e72).