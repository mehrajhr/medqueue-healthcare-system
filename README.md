# MedQueue

Appointment booking and live queue management for multi-branch healthcare centers.

## Project structure

- `backend/` — Express, TypeScript, Prisma, PostgreSQL
- `frontend/` — Next.js app (scaffold follows in a later step)

## Backend setup

1. Copy `backend/.env.example` to `backend/.env` and set a PostgreSQL `DATABASE_URL`.
2. From `backend/`, run `npm install`.
3. Run `npm run db:generate` to generate the Prisma client.
4. Run `npm run dev` to start the API at `http://localhost:4000`.

The Prisma schema is split across `backend/prisma/schema/`. The appointment unique constraint is a database-level guard against duplicate doctor/date/time bookings.

## Backend integration tests

The Jest/Supertest integration suite exercises simultaneous appointment booking, queue state transitions, and role/branch authorization against PostgreSQL. It creates uniquely named fixtures and removes those fixtures after the run.

1. Create a **dedicated empty test database**; do not point the suite at a development or production database.
2. Set `TEST_DATABASE_URL` in `backend/.env` to that database.
3. Prepare its schema by setting `DATABASE_URL` to the same test URL in the shell and running `npm run db:push` from `backend/`.
4. Run `npm test` from `backend/`.

The test setup refuses to start unless `TEST_DATABASE_URL` is present.

## Frontend setup

1. Copy `frontend/.env.example` to `frontend/.env.local`.
2. From `frontend/`, run `npm install` and then `npm run dev`.
3. Open `http://localhost:3000`. Set the API and Socket.io URLs in `.env.local` if the backend runs elsewhere.
