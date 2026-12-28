# MedQueue

MedQueue is an appointment booking and live queue system for a multi-branch healthcare center. The focused workflow runs from finding a branch and booking a doctor through calling and completing the patient’s queue visit.

## Project structure

- `backend/` — Express, TypeScript, Prisma, PostgreSQL, Socket.io, Zod, JWT/RBAC
- `frontend/` — Next.js App Router, TypeScript, Tailwind CSS, DaisyUI, Socket.io client
- `postman_collection.json` — importable API requests for the core routes

## Requirements

- Node.js 20 or newer and npm
- PostgreSQL 15 or newer; a Neon PostgreSQL database works with the same connection string
- A separate empty PostgreSQL database for integration tests

## Local setup

### 1. Configure the backend

From the repository root, create the backend environment file:

```powershell
Copy-Item backend/.env.example backend/.env
```

Set `DATABASE_URL` to your PostgreSQL/Neon connection string, `JWT_SECRET` to a long random value (at least 32 characters), and leave `FRONTEND_ORIGIN` as `http://localhost:3000` for local development. Do not commit `.env` files.

Install dependencies and prepare the database from `backend/`:

```powershell
cd backend
npm install
npm run db:generate
npm run db:push
npm run db:seed
npm run db:check
```

`db:push` creates or updates tables from the multi-file schema in `prisma/schema/`. `db:seed` inserts the fictional demo branches, accounts, today’s appointments, and a sample active queue. Then start the API:

```powershell
npm run dev
```

The API listens at `http://localhost:4000`; `GET /health` checks the HTTP process. Socket.io is served by the same origin.

### 2. Configure and start the frontend

In another terminal, from the repository root:

```powershell
Copy-Item frontend/.env.example frontend/.env.local
cd frontend
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The frontend environment file points the API client to `http://localhost:4000/api` and Socket.io to `http://localhost:4000` by default.

### 3. Run integration tests

The Jest/Supertest suite uses real PostgreSQL transactions for the simultaneous booking test and exercises queue transitions and RBAC. It creates uniquely named fixtures and removes only those fixtures after the run.

1. Create a dedicated empty test database. Never use a development or production database for this suite.
2. Set `TEST_DATABASE_URL` in `backend/.env` to that database.
3. Prepare the test schema by temporarily setting `DATABASE_URL` in the shell to the same test database URL and running `npm run db:push` from `backend/`.
4. Run `npm test` from `backend/`.

Jest refuses to start if `TEST_DATABASE_URL` is missing. The setup assigns it to `DATABASE_URL` for the test process, even if the regular backend `.env` points elsewhere.

## Demo credentials

All seeded demo accounts use the password `MedQueueDemo2026!`.

| Role | Demo email(s) |
| --- | --- |
| Admin | `admin@medqueue.demo` |
| Receptionist | `reception.ctg@medqueue.demo`, `reception.dhaka@medqueue.demo` |
| Doctor | `samira@medqueue.demo`, `imran@medqueue.demo`, `rukaiya@medqueue.demo`, `tanvir@medqueue.demo` |
| Patient | `nabila@medqueue.demo`, `rafiul@medqueue.demo`, `sadia@medqueue.demo`, `mahmud@medqueue.demo`, `tania@medqueue.demo`, `arif@medqueue.demo` |

The seed script prints these credentials after a successful seed. Seeded branch and appointment data is fictional.

## API and realtime overview

Import [postman_collection.json](./postman_collection.json) into Postman. The collection includes example authentication, branch/doctor, appointment, queue, and audit requests. Protected routes use `Authorization: Bearer <accessToken>`.

| Area | Routes |
| --- | --- |
| Health | `GET /health` |
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout` |
| Branches | `GET /api/branches`, `POST /api/branches` (admin) |
| Doctors | `GET /api/doctors`, `GET /api/doctors/me` (doctor), `POST /api/doctors` (admin), `PATCH /api/doctors/:doctorId/schedule`, `PATCH /api/doctors/:doctorId/availability`, `POST /api/doctors/:doctorId/emergency` |
| Appointments | `POST /api/appointments` (patient), `POST /api/appointments/walk-in` (receptionist/admin), `GET /api/appointments`, `DELETE /api/appointments/:appointmentId` |
| Queue | `GET /api/queue/doctor/:doctorId?date=YYYY-MM-DD`, `GET /api/queue/mine?date=YYYY-MM-DD`, `POST /api/queue/doctor/:doctorId/call-next?date=YYYY-MM-DD`, `PATCH /api/queue/entries/:entryId/complete`, `PATCH /api/queue/entries/:entryId/no-show` |
| Audit | `GET /api/audit?page=1&limit=25` with optional `entity` and `action` filters; admin sees all branches, staff see their assigned branch |

Clients join public Socket.io rooms by emitting `queue:subscribe` with `doctorId`, `date`, and/or `branchId`. The server publishes `queue:updated`, `queue:called`, `queue:completed`, `queue:no-show`, `doctor:schedule-updated`, `doctor:availability-updated`, and `doctor:emergency`. The public waiting-room view is `/queue-board/[branchId]` and does not show patient names.

## Data model

```mermaid
erDiagram
    BRANCH o|--o{ USER : assigns
    BRANCH ||--o{ DOCTOR : hosts
    BRANCH o|--o{ AUDIT_LOG : scopes
    USER ||--o| DOCTOR : has_profile
    USER ||--o{ APPOINTMENT : books
    DOCTOR ||--o{ APPOINTMENT : receives
    APPOINTMENT ||--o| QUEUE_ENTRY : enters
    DOCTOR ||--o{ QUEUE_ENTRY : runs
    USER ||--o{ AUDIT_LOG : acts

    BRANCH {
      string id PK
      string name
      string city
      boolean isActive
    }
    USER {
      string id PK
      string email UK
      string role
      string branchId FK
    }
    DOCTOR {
      string id PK
      string userId FK,UK
      string branchId FK
      string department
      json schedule
      string emergency
    }
    APPOINTMENT {
      string id PK
      string patientId FK
      string doctorId FK
      date appointmentDate
      string slotTime
      string status
    }
    QUEUE_ENTRY {
      string id PK
      string appointmentId FK,UK
      string doctorId FK
      date queueDate
      int serial
      string status
    }
    AUDIT_LOG {
      string id PK
      string actorId FK
      string branchId FK
      string action
      string entity
      json previousState
      json newState
      datetime createdAt
    }
```

The database has a unique constraint on `(doctorId, appointmentDate, slotTime)` for appointments and `(doctorId, queueDate, serial)` for queue positions. Booking creates the appointment, queue entry, and audit record in a serializable Prisma transaction. The database constraint remains the final guard against two requests claiming the same slot.

## Verification status

- Frontend production build: passed.
- Frontend lint: passed.
- Backend build and Prisma validation: blocked in this environment because Prisma Client generation cannot download the query engine from `binaries.prisma.sh` (`getaddrinfo ENOTFOUND`). The build therefore sees the ungenerated placeholder client types.
- Integration tests and live database connection: not run here because no `TEST_DATABASE_URL` or `DATABASE_URL` is configured. See the test setup above.

## Scope and future roadmap

MedQueue prioritizes the Appointment + Live Queue track because it is one complete, high-frequency care workflow: claim a doctor time safely, arrive, and see the queue progress. Double-booking prevention, role-aware queue actions, and instant status updates are the reliability risks that matter most inside that loop. Focusing there keeps the product and data model small enough to harden before adding adjacent systems.

Future work can extend this foundation with appointment reminders, richer recurring schedules and holiday closures, queue wait-time calibration from completed visits, branch utilization reporting, and later integrations such as lab results or billing if clinics need them. Those additions remain outside this release’s focused scope.
