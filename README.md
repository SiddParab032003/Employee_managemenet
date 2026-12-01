# Folks Employee Management

Separate **React + TypeScript** frontend and **FastAPI** backend, backed by **MySQL 8.4**. Includes employee create, read, update and delete; profiles; search; status and department filters; sorting; pagination; CSV export; validation; and optional sample data.

> This is a local/internal CRUD application, not an authenticated HR platform. Authentication, authorization, audit logging, TLS, backups, and retention controls are required before storing real personnel data or exposing it publicly.

## Contents

- [Features](#features)
- [Technology Stack](#technology-stack)
- [Architecture Flowchart](#architecture-flowchart)
- [Application Startup Flow](#application-startup-flow)
- [Directory and Search Flow](#directory-and-search-flow)
- [Create and Update Flow](#create-and-update-flow)
- [Delete Flow](#delete-flow)
- [Database Design](#database-design)
- [Frontend Responsibilities](#frontend-responsibilities)
- [Backend Responsibilities](#backend-responsibilities)
- [Run With MySQL](#run-with-mysql-recommended)
- [Local Development](#local-development)
- [Architecture and SOLID](#architecture-and-solid)
- [API Reference](#api)
- [Validation and Errors](#validation-and-errors)
- [Configuration](#configuration)
- [Testing and CI](#verify)
- [Troubleshooting](#troubleshooting)
- [Deployment Boundary](#deployment-boundary)

## Features

| Area | Implemented behavior |
| --- | --- |
| Create | Add personal and employment details through a validated form |
| Read | Browse employees and open a profile fetched by employee ID |
| Update | Edit employee information using the PATCH endpoint |
| Delete | Permanently remove a record after an explicit confirmation |
| Search | Search full name, email, and job title with a 300 ms debounce |
| Filters | Combine department and employment-status filters with search |
| Sorting | Name A-Z, newest joined, and oldest joined |
| Pagination | Server-side pagination; UI page sizes of 10, 25, or 50 |
| Summary | Organization-wide total, active, on-leave, and department counts |
| Export | Export all matching employees, not only the current page, as CSV |
| Feedback | Loading, empty, retry, validation, success, and error states |
| Accessibility | Labeled controls, native dialogs, keyboard dismissal, and a skip link |
| Responsive UI | Desktop/mobile layouts and an internally scrollable directory table |
| Persistence | MySQL, unique email index, exact decimal salaries, and migrations |
| Sample data | Optional, repeatable seeding of 14 fictional employees |

## Technology Stack

| Layer | Technologies | Purpose |
| --- | --- | --- |
| Frontend | React, TypeScript, Vite | Components, typed client code, development server, production build |
| Server state | TanStack React Query | Fetching, caching, mutation state, cancellation signals, invalidation |
| Presentation | CSS, Lucide React, local DM Sans and Manrope fonts | Responsive layout, icons, typography |
| API | FastAPI, Uvicorn | HTTP routing, dependency injection, OpenAPI documentation, ASGI serving |
| Validation | Pydantic, pydantic-settings, email-validator | Request/response models, configuration, email validation |
| Persistence | SQLAlchemy, PyMySQL | ORM mapping, sessions, queries, MySQL connections |
| Database | MySQL 8.4 | Employee records and database-level uniqueness |
| Schema management | Alembic | Versioned schema upgrades and model/schema comparison |
| Deployment | Docker Compose, Nginx | Service orchestration, static frontend serving, API proxying |
| Verification | Pytest, FastAPI TestClient, Playwright, Ruff, Oxlint | API/service tests, browser tests, static checks |

SQLite is used only when explicitly selected for the local preview or isolated tests. It is not a silent fallback when MySQL is unavailable.

## Architecture Flowchart

```mermaid
flowchart TB
  User["User in browser"]

  subgraph Frontend["React frontend"]
    direction LR
    View["Directory, forms, and profile dialogs"]
    Query["TanStack Query hooks"]
    Client["Typed API client using fetch"]
    View --> Query --> Client
  end

  Proxy["Vite development proxy or Nginx"]

  subgraph Backend["FastAPI backend"]
    direction TB
    Routes["Routes and Pydantic validation"]
    Service["EmployeeService: business rules"]
    Port["EmployeeRepository protocol"]
    Adapter["SqlAlchemyEmployeeRepository"]
    Session["SQLAlchemy session and ORM"]
    Routes --> Service
    Service -->|"Calls through contract"| Port
    Port -.->|"Implemented by injected adapter"| Adapter
    Adapter --> Session
  end

  Database[("MySQL: employees table")]
  User --> Frontend
  Frontend -->|"HTTP /api"| Proxy
  Proxy --> Backend
  Backend -->|"SQL via PyMySQL"| Database
```

React sends HTTP requests; it never connects to MySQL directly. FastAPI validates incoming data and delegates use cases to a service. The service uses a repository contract, and the dependency provider supplies its SQLAlchemy implementation. Results travel back as validated JSON, React Query stores the response, and React renders the current state.

The protocol is a Python typing contract, not another running service or network hop. At runtime, repository methods execute on the injected adapter.

The composition point is [`get_employee_service()`](backend/app/api.py). It receives the request-scoped session and constructs:

```text
EmployeeService(SqlAlchemyEmployeeRepository(session))
```

This keeps SQLAlchemy out of the service's source-level dependencies.

## Application Startup Flow

This diagram describes the **Docker Compose** path, not manually started development servers.

```mermaid
flowchart TD
  Start["docker compose up --build -d"] --> Build["Build backend and frontend images"]
  Build --> MySQL["Start MySQL with persistent volume"]
  MySQL --> DBHealth{"MySQL health check passes?"}
  DBHealth -->|"Not yet"| DBWait["Compose retries within configured limits"]
  DBWait --> DBHealth
  DBHealth -->|"Yes"| Migrate["Backend runs alembic upgrade head"]
  Migrate --> MigrationOK{"Migration succeeds?"}
  MigrationOK -->|"No"| Stop["API does not start; inspect backend logs"]
  MigrationOK -->|"Yes"| API["Start Uvicorn and FastAPI"]
  API --> APIHealth{"API database health check passes?"}
  APIHealth -->|"Not yet"| APIWait["Compose retries within configured limits"]
  APIWait --> APIHealth
  APIHealth -->|"Yes"| Web["Start Nginx frontend"]
  Web --> Browser["Open the employee directory"]
  Browser --> Fetch["Fetch employee list and global summary"]
```

1. MySQL stores records in the named `mysql_data` volume.
2. The backend waits for MySQL's health check before running its startup command.
3. Alembic applies pending migrations. Because startup uses `&&`, Uvicorn runs only if migration succeeds.
4. The backend health endpoint executes `SELECT 1` against its configured database.
5. Nginx serves the compiled React application and proxies `/api/` to FastAPI.
6. Opening the directory starts independent list and summary queries. The optional seed command adds sample records; startup itself does not seed data.

Health-check retries are bounded. Persistent failures leave services unhealthy or dependencies unable to start; the retry arrows do not mean unlimited readiness retries.

## Directory and Search Flow

```mermaid
flowchart TD
  Open["Open directory"] --> List["Query employee list"]
  Open --> Summary["Query organization-wide summary"]
  Controls["Change search, department, status, sort, or page"] --> Search{"Search text changed?"}
  Search -->|"Yes"| Debounce["Wait 300 ms; reset requested page to 1"]
  Search -->|"No"| Params["Build query key and URL parameters"]
  Debounce --> Params
  Params --> List
  List --> ListAPI["GET /api/employees"]
  ListAPI --> Validate["Validate query parameters"]
  Validate --> Repo["Apply search and filters; count matching rows"]
  Repo --> Page["Clamp page; apply stable ordering, offset, and limit"]
  Page --> ListJSON["Return items, total, page, and page_size"]
  Summary --> SummaryAPI["GET /api/employees/summary"]
  SummaryAPI --> Aggregate["Group status counts; select distinct departments"]
  Aggregate --> SummaryJSON["Return global counts and department names"]
  ListJSON --> Cache["Update the corresponding React Query caches"]
  SummaryJSON --> Cache
  Cache --> Render["Render rows, metrics, filters, and pagination"]
```

- A list cache key includes the filters, requested page, and page size. Different parameter combinations have separate cache entries.
- Search is case-insensitive substring matching over the combined first/last name, email, and job title. SQL wildcard characters in search text are escaped.
- Department and status are equality filters that can be combined with search.
- Name sorting uses first name and then last name. Join-date sorting uses `start_date`. Employee ID is an additional ordering key for deterministic page boundaries.
- The repository counts matching rows before applying pagination. Requests beyond the final page are clamped to the last valid page; an empty result uses page 1.
- Previous list data stays visible while another list request is pending. The table indicates that it is updating.
- Summary counts and available department names are **global**, not filtered to the currently visible list.
- Queries use a 30-second stale time, one automatic retry, and refetch-on-window-focus behavior for stale data.

### CSV Export

Export uses the current search, department, status, and sort values. The client requests batches of up to 100 employees until all matching pages have been fetched, then generates a CSV download. It escapes quoted values and prefixes potentially dangerous spreadsheet-formula cells with an apostrophe.

Export is a series of list requests, not a transactional database snapshot. Concurrent employee changes can affect the records included across pages.

## Create and Update Flow

```mermaid
flowchart TD
  Form["Open add or edit form"] --> Submit["Submit employee details"]
  Submit --> HTML{"Browser form constraints pass?"}
  HTML -->|"No"| Correct["Correct highlighted input"]
  Correct --> Submit
  HTML -->|"Yes"| Method{"New employee?"}
  Method -->|"Yes"| Post["POST /api/employees"]
  Method -->|"No"| Patch["PATCH /api/employees/id"]
  Post --> Validation{"Pydantic validation passes?"}
  Patch --> Validation
  Validation -->|"No"| Invalid["422: show validation error"]
  Validation -->|"Yes"| Editing{"Update request?"}
  Editing -->|"Yes"| Exists{"Employee exists?"}
  Exists -->|"No"| Missing["404: show employee-not-found error"]
  Exists -->|"Yes"| Duplicate{"Supplied email belongs to another employee?"}
  Editing -->|"No"| Duplicate
  Duplicate -->|"Yes"| Conflict["409: show duplicate-email error"]
  Duplicate -->|"No"| Write["Repository inserts or applies supplied changes"]
  Write --> Commit{"Database commit succeeds?"}
  Commit -->|"Duplicate key race"| Rollback["Rollback and return 409"]
  Commit -->|"Yes"| Record["Refresh ORM record; serialize employee"]
  Record --> Response["201 for create; 200 for update"]
  Response --> Invalidate["Invalidate list, summary, and profile queries"]
  Invalidate --> Refresh["Active queries refetch updated data"]
  Refresh --> Success["Close dialog and show success notification"]
```

### Create Walkthrough

1. [`EmployeeForm`](frontend/src/components/EmployeeForm.tsx) collects identity, contact, department, job, status, start date, and salary fields.
2. The API client serializes those values as JSON and sends a POST request.
3. FastAPI validates `EmployeeCreate`; strings are trimmed and the email is normalized to lowercase.
4. `EmployeeService.create()` checks whether the email is already in use.
5. The repository creates an `EmployeeRecord`, commits the transaction, refreshes the record, and maps it to the response model.
6. FastAPI returns the saved employee, including its generated ID, with status 201.
7. React Query invalidates employee-related caches. The UI closes the form and displays a success message after mutation success handling completes.

### Update Differences

- The service first checks that the target employee exists.
- Email conflict checks allow an employee to keep their own email address.
- The API accepts partial PATCH payloads. The repository uses `exclude_unset=True`, so omitted fields do not change; explicitly supplied null values are rejected.
- The current edit form submits all of its employee fields, even though external API clients may submit only changed fields.
- A successful update returns the complete employee with status 200.

The service's duplicate check gives a useful early error, but cannot prevent concurrent requests from racing. The **unique database email index** is the final protection. The repository rolls back a failed write and maps a duplicate-key error to the domain's `DuplicateEmail` exception.

Other database failures are not mislabeled as duplicate-email errors; they propagate as server failures. The flowchart focuses on expected CRUD outcomes.

## Delete Flow

```mermaid
flowchart TD
  Click["Select delete from row or profile"] --> Dialog["Show permanent-deletion confirmation"]
  Dialog --> Confirm{"Confirm deletion?"}
  Confirm -->|"No"| Cancel["Close dialog; no API request"]
  Confirm -->|"Yes"| Request["DELETE /api/employees/id"]
  Request --> Check["Service loads employee"]
  Check --> Exists{"Employee exists?"}
  Exists -->|"No"| Missing["404: keep dialog open and show error"]
  Exists -->|"Yes"| Delete["Repository deletes and commits"]
  Delete --> Response["204 No Content"]
  Response --> Cache["Invalidate employee-related queries"]
  Cache --> Updated["Refetch list and summary; clamp page if needed"]
  Updated --> Done["Close dialog and show deletion notification"]
```

Deletion is **hard deletion**: the database row is removed. Marking an employee `Inactive` is a separate update operation, not a delete. There is no recycle bin, undo operation, or soft-delete column.

The UI disables destructive actions while a mutation is pending. Failed deletion keeps the confirmation dialog open and displays an error instead of pretending that the operation succeeded.

## Database Design

```mermaid
erDiagram
  EMPLOYEES {
    int id PK
    varchar first_name
    varchar last_name
    varchar email UK
    varchar phone
    varchar job_title
    varchar department
    varchar location
    varchar status
    varchar employment_type
    date start_date
    decimal salary
  }
```

There is **one application table**, `employees`. Department and employment type are stored as strings, not as foreign keys to additional tables. Alembic also maintains its own `alembic_version` table to track the applied schema revision.

| Column | SQL storage | Meaning and constraints |
| --- | --- | --- |
| `id` | Integer primary key | Auto-generated employee identifier |
| `first_name` | `VARCHAR(80)` | Required first name |
| `last_name` | `VARCHAR(80)` | Required last name |
| `email` | `VARCHAR(254)` | Required email, normalized by API, unique indexed value |
| `phone` | `VARCHAR(30)` | Optional in create input; empty string when omitted |
| `job_title` | `VARCHAR(120)` | Required role or position |
| `department` | `VARCHAR(80)` | Required department name; indexed |
| `location` | `VARCHAR(120)` | Required city/country or remote location |
| `status` | `VARCHAR(20)` | API allows `Active`, `On leave`, or `Inactive`; indexed |
| `employment_type` | `VARCHAR(20)` | API allows `Full-time`, `Part-time`, or `Contract` |
| `start_date` | `DATE` | Required employment start date |
| `salary` | `DECIMAL(12,2)` | Required nonnegative annual salary in USD |

All employee columns are non-nullable. The MySQL migration uses `utf8mb4` and `utf8mb4_unicode_ci`. Status/type choices and most field rules are application validation rules; there are no lookup-table foreign keys or SQL CHECK constraints for those values.

Python uses `Decimal` for salary, and the API serializes it as a JSON string such as `"95000.00"`. The frontend formats that value as USD. Persisted salary amounts are not stored as binary floating-point values.

## Frontend Responsibilities

| File | Responsibility |
| --- | --- |
| [`main.tsx`](frontend/src/main.tsx) | Mount React, load local fonts/styles, configure the shared QueryClient |
| [`EmployeeDirectory.tsx`](frontend/src/pages/EmployeeDirectory.tsx) | Coordinate search/filter/page state, status views, dialogs, export, notifications |
| [`EmployeeForm.tsx`](frontend/src/components/EmployeeForm.tsx) | Collect create/edit values and display server-side save errors |
| [`EmployeeDetails.tsx`](frontend/src/components/EmployeeDetails.tsx) | Fetch an individual employee and render profile details |
| [`Dialog.tsx`](frontend/src/components/Dialog.tsx) | Open/close a native modal, handle Escape/backdrop dismissal, lock background scrolling |
| [`EmployeeIdentity.tsx`](frontend/src/components/EmployeeIdentity.tsx) | Render reusable initial avatars and employment-status badges |
| [`api.ts`](frontend/src/lib/api.ts) | Construct requests, parse errors, serialize writes, export CSV |
| [`queries.ts`](frontend/src/lib/queries.ts) | Define list/summary/profile queries, mutations, cache invalidation |
| [`types.ts`](frontend/src/lib/types.ts) | Define TypeScript employee, input, filter, page, summary contracts |
| [`format.ts`](frontend/src/lib/format.ts) | Format date-only values for display |
| [`styles.css`](frontend/src/styles.css) | Shared styles, layout, responsive rules, loading states, dialog behavior |

**Local UI state** includes the selected modal, search text, filters, requested page, and notifications. **Server state** includes lists, profiles, and summary results; TanStack Query owns that state. The browser does not act as the database.

## Backend Responsibilities

| File | Responsibility |
| --- | --- |
| [`main.py`](backend/app/main.py) | Create FastAPI, configure CORS, register routes/error handlers, expose health |
| [`api.py`](backend/app/api.py) | Declare endpoints and compose the service/repository/session dependency |
| [`config.py`](backend/app/config.py) | Load/cache environment settings and an optional `.env` file |
| [`domain.py`](backend/app/domain.py) | Validated inputs, employee/page/summary outputs, status enum, domain exceptions |
| [`ports.py`](backend/app/ports.py) | Employee repository protocol and allowed sort values |
| [`services.py`](backend/app/services.py) | CRUD use cases, existence checks, friendly email-conflict checks |
| [`repositories.py`](backend/app/repositories.py) | Database queries, writes, transaction commits/rollbacks, record mapping |
| [`database.py`](backend/app/database.py) | ORM mapping, engine, session factory, request-scoped session generator |
| [`seed.py`](backend/app/seed.py) | Add fictional sample employees through the service; skip existing matching emails |
| [`migrations/env.py`](backend/migrations/env.py) | Connect Alembic to the configured engine and ORM metadata |

Each persistence-backed request receives a session from `get_session()`. The session is closed when the dependency finishes. Write operations commit within repository methods; failures handled by `_commit()` roll back the transaction. This is a per-operation persistence boundary, not a multi-service unit-of-work framework.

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

If you do not have a local checkout yet:

```bash
git clone https://github.com/SiddParab032003/Employee_managemenet.git
cd Employee_managemenet
```

The backend connects to MySQL using the Compose hostname `mysql`; host-machine clients use `127.0.0.1`. These names refer to different network contexts.

Use `docker compose ps` to inspect service state, `docker compose logs -f backend` for API/migration logs, and `docker compose logs -f mysql` for database logs.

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

The relative SQLite path is resolved from the current working directory. Exported environment variables override `.env` settings; remove the override or start a fresh terminal when switching back to MySQL.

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

The protocol is in [`backend/app/ports.py`](backend/app/ports.py), its adapter is in [`backend/app/repositories.py`](backend/app/repositories.py), and the use cases are in [`backend/app/services.py`](backend/app/services.py).

A protocol supplies a typed structural contract; it does not automatically prove behavioral substitutability. Adapter implementations still need tests for uniqueness, persistence, pagination, and error semantics. Service tests demonstrate substitution with mocks; API and opt-in MySQL tests exercise persistence behavior.

The design avoids a generic repository framework, an inheritance-heavy service hierarchy, or an interface for every component. Those abstractions would add complexity without a current use case.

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

The interactive API reference is at http://localhost:8000/docs and the OpenAPI schema is at http://localhost:8000/openapi.json while the backend is running.

### List Parameters

| Parameter | Default | Behavior |
| --- | --- | --- |
| `search` | Empty string | Up to 150 characters; name, email, or job title |
| `department` | Omitted | Up to 80 characters; equality filter |
| `status` | Omitted | `Active`, `On leave`, or `Inactive` |
| `sort` | `name` | `name`, `newest`, or `oldest` |
| `page` | `1` | At least 1; requests past the last page are clamped |
| `page_size` | `10` | Between 1 and 100 |

### Example CRUD Requests

Create an employee:

```bash
curl -X POST http://localhost:8000/api/employees \
  -H 'Content-Type: application/json' \
  -d '{
    "first_name": "Maya",
    "last_name": "Chen",
    "email": "maya.chen@company.com",
    "phone": "+1 415 555 0100",
    "job_title": "Product Designer",
    "department": "Design",
    "location": "San Francisco, US",
    "status": "Active",
    "employment_type": "Full-time",
    "start_date": "2026-01-15",
    "salary": "95000.00"
  }'
```

Use the returned `id` in the following examples. The ID `1` is illustrative and is not guaranteed to be the ID you receive.

```bash
# Read a filtered page.
curl 'http://localhost:8000/api/employees?department=Design&status=Active&page=1&page_size=10'

# Read one employee.
curl http://localhost:8000/api/employees/1

# Update only the supplied fields.
curl -X PATCH http://localhost:8000/api/employees/1 \
  -H 'Content-Type: application/json' \
  -d '{"job_title":"Lead Product Designer","salary":"105000.00"}'

# Permanently delete that employee.
curl -i -X DELETE http://localhost:8000/api/employees/1
```

Example list-response structure:

```json
{
  "items": [],
  "total": 0,
  "page": 1,
  "page_size": 10
}
```

Example summary-response structure for an empty database:

```json
{
  "total": 0,
  "active": 0,
  "on_leave": 0,
  "inactive": 0,
  "departments": []
}
```

## Validation and Errors

| Rule or condition | Behavior |
| --- | --- |
| Required text fields | Nonempty after trimming; field-specific maximum lengths apply |
| Email | Valid email, lowercase normalization, database uniqueness |
| Salary | Decimal value from 0 to 9,999,999,999 inclusive, at most two fractional digits |
| Start date | Valid date; future dates are not prohibited by the current API |
| Employment status | Only the three defined enum values |
| Employment type | `Full-time`, `Part-time`, or `Contract` |
| Unexpected request fields | Rejected rather than silently ignored |
| PATCH omitted fields | Preserve existing values |
| PATCH explicit nulls | Rejected; omit a field to leave it unchanged |
| Unknown employee ID | 404 with `Employee not found.` |
| Duplicate email | 409 with a readable duplicate-email message |
| Invalid body/query values | 422 with FastAPI/Pydantic details |
| Database unavailable during health check | 503 with `Database unavailable.` |
| Other unexpected server failures | Server error; not translated into success |
| Browser network/request failure | Readable error with retry/correction controls where appropriate |

Create requests may omit `phone`, `status`, and `employment_type`; defaults are an empty phone, `Active`, and `Full-time`. Salary and start date must be supplied.

Validation is layered: browser constraints improve interaction, Pydantic validates requests, service checks enforce use-case rules, and the database protects persistence constraints. Browser-side validation alone is never trusted.

## Configuration

| Variable | Used by | Default or example |
| --- | --- | --- |
| `MYSQL_ROOT_PASSWORD` | Compose MySQL container | Local-only example in root `.env.example` |
| `MYSQL_DATABASE` | Compose initialization/backend URL | `people` |
| `MYSQL_USER` | Compose initialization/backend URL | `people` |
| `MYSQL_PASSWORD` | Compose initialization/backend URL | Local-only example in root `.env.example` |
| `DATABASE_URL` | Backend engine and Alembic | `mysql+pymysql://people:people_local@127.0.0.1:3306/people` |
| `CORS_ORIGINS` | FastAPI CORS middleware | JSON list of allowed localhost frontend origins |
| `VITE_API_URL` | Frontend build/dev client | `/api` |
| `RUN_MYSQL_TESTS` | Opt-in integration test | `1` enables the real-MySQL test |
| `E2E_BASE_URL` | Playwright | `http://127.0.0.1:5173` |

- Root `.env` supplies Compose interpolation. Backend `.env` is read by backend settings when launched from its directory. They serve different entry points.
- MySQL initialization variables apply to a fresh data directory. Changing them does not automatically change passwords/users inside an existing volume.
- Frontend `VITE_` variables are public and embedded at build time. Never put secrets in them.
- For a cross-origin deployment, set `VITE_API_URL` to the API base URL including `/api`, update `CORS_ORIGINS`, and rebuild. The supplied frontend Dockerfile uses the default same-origin path.
- Settings and the engine are initialized in the backend process; restart it after configuration changes.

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

| Test file | Coverage |
| --- | --- |
| [`test_employees.py`](backend/tests/test_employees.py) | CRUD, duplicate emails, conflicting edits, search/filter/sort/pagination, page clamping, invalid input, missing records |
| [`test_services.py`](backend/tests/test_services.py) | Business rules with a mocked repository and no database |
| [`test_mysql.py`](backend/tests/test_mysql.py) | Opt-in real-MySQL CRUD round trip, uniqueness, decimal persistence |
| [`employees.spec.ts`](frontend/tests/employees.spec.ts) | Desktop/mobile CRUD, reload persistence, validation, cancellation, export, keyboard dismissal, overflow |

With frontend and backend servers running, install Chromium and run browser tests:

```bash
cd frontend
npx playwright install chromium
npm run test:e2e
```

These verify CRUD, persistence across reloads, validation, deletion cancellation, export, keyboard dismissal and overflow at desktop and mobile sizes. They create uniquely named records and clean up afterward. Set `E2E_BASE_URL` for another frontend URL.

The Playwright configuration runs two scenarios on both desktop Chromium and an emulated iPhone-sized Chromium context, producing four test cases. The mobile project is device/viewport emulation, not a physical iPhone or Safari/WebKit test. Cleanup is attempted by the tests but can be interrupted by process failure.

### GitHub Actions

The workflow in [`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs on pushes and pull requests. It provisions MySQL 8.4, installs Python/Node dependencies, applies and checks migrations, runs backend tests including MySQL integration, builds/lints the frontend, installs Chromium, starts both development servers, and runs browser tests.

A committed workflow defines the checks; it is not evidence that a specific GitHub run passed. Check the repository's Actions tab for the uploaded revision's result.

### Schema Changes

For schema changes, update the ORM model, then run `alembic revision --autogenerate -m "describe change"` from `backend`, review the generated migration, and run `alembic upgrade head`.

Run `alembic check` to compare the configured database with ORM metadata. The application does not silently call `create_all()` on production startup; test fixtures use it to create isolated test databases. Back up real data before applying migrations. The initial downgrade drops the employees table and is destructive.

## Troubleshooting

| Symptom | Check or action |
| --- | --- |
| MySQL connection refused | Confirm MySQL is running and the URL uses the correct host/port for its network context |
| MySQL access denied | Verify credentials/permissions; existing volumes do not reinitialize users when `.env` changes |
| Employees table does not exist | Run `alembic upgrade head` against the API's configured database |
| Frontend cannot load employees | Inspect backend logs and `/api/health`; check the Vite/Nginx proxy target |
| Cross-origin request fails | Add the exact frontend origin to `CORS_ORIGINS` and restart the API |
| Port already in use | Stop the server using 3306, 8000, or 5173, or deliberately update port/proxy settings |
| Vite chooses another port | Use its printed URL and update `E2E_BASE_URL`; check CORS for cross-origin access |
| Export has more rows than the page | Expected: export includes all rows matching the current filters |
| Dashboard counts differ from filtered list | Expected: summary metrics are organization-wide |
| Playwright executable missing | Run `npx playwright install chromium` from `frontend` |
| Local run still uses SQLite | Remove an exported `DATABASE_URL` override and confirm backend settings |

## Deployment Boundary

This is a local/internal CRUD application, **not an authenticated HR system**. Authentication, role-based authorization, audit logging, TLS, backups and employee-data retention controls must be added before exposing it publicly or storing real personnel/salary information.

- Anyone who can reach the API can read salary information and change/delete employee records. CORS is not an access-control substitute.
- There is no audit trail, approval workflow, soft delete, or undo. Deletion is permanent and edits are not versioned.
- There is no optimistic concurrency control: concurrent edits do not use revision numbers to prevent lost updates.
- Departments are free-text employee attributes, not independent organization entities.
- CSV export is not a transactional snapshot and can be affected by concurrent writes.
- Local Compose ports bind only to `127.0.0.1`; keep them private until appropriate controls are implemented.
- SQLite test/preview success does not replace the real-MySQL integration check.

Sample identities are fictional. The workspace photograph is served locally from [`frontend/public/workspace.jpg`](frontend/public/workspace.jpg), originally downloaded from [Unsplash](https://images.unsplash.com/photo-1497366754035-f200968a6e72). Fonts are bundled locally, so the interface does not require third-party font requests at runtime.