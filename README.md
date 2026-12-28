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
