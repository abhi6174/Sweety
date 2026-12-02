# Sweety — Blood Glucose Tracker

## Tech Stack

- **Runtime**: Node.js `24.7.0` (`20-alpine` in Docker), npm `11.5.1`
- **Database**: PostgreSQL `16` (`postgres:16-alpine` via Docker)
- **Backend**: Express `4.22.3`, TypeScript `5.9.3`, `pg` `8.23.1`, Zod `3.25.76`, `jsonwebtoken` `9.0.3`, `bcryptjs` `2.4.3`, `cors` `2.8.6`, `helmet` `8.3.0`, `dotenv` `16.6.1`, `tsx` `4.23.15`
- **Frontend**: React `18.3.1`, React Router DOM `6.30.6`, Vite `6.4.6`, TypeScript `5.9.3`, Axios `1.21.1`, Tailwind CSS `3.4.19`, Recharts `3.11.3`
- **Testing**:
  - Backend: Vitest `2.1.9`, Supertest `7.3.2`
  - Frontend: Vitest `5.1.2`, React Testing Library `16.3.3`, `@testing-library/user-event` `14.6.14`, `@testing-library/jest-dom` `8.0.0`, `jsdom` `29.1.1`

## Option A: Full-Stack Docker (One Command)

Run PostgreSQL, the compiled Express backend, and the Nginx-served React frontend together:

```bash
cp .env.example .env   # Adjust POSTGRES_PORT if port 5432 is already in use
docker compose up --build
```

- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:4000/api`
- Stop containers: `docker compose down`

## Option B: Local Development

### 1. Install Dependencies

```bash
cd backend && npm install
cd ../frontend && npm install
```

### 2. Set Up & Seed the Database

```bash
cp .env.example .env
cp backend/.env.example backend/.env
docker compose up -d postgres
cd backend
npm run migrate
npm run seed          # Optional: creates demo@sweety.app / demo1234 with sample readings
```

### 3. Run the Server & Client

```bash
# Terminal 1 — Backend API (http://localhost:4000)
cd backend
npm run dev

# Terminal 2 — Frontend Vite dev server (http://localhost:5173)
cd frontend
cp .env.example .env
npm run dev
```

### 4. Run Tests & Builds

```bash
# Backend typecheck, Vitest + Supertest suite, and build
cd backend
npm run typecheck
npm test
npm run build

# Frontend Vitest + RTL tests and production Vite build
cd frontend
npm test
npm run build
```

## Bonus Features Implemented

- **Full-Stack Dockerization**: Multi-stage `backend/Dockerfile`, Nginx SPA `frontend/Dockerfile` + `frontend/nginx.conf`, and 3-service `docker-compose.yml` with env-driven Postgres healthcheck (`pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB"`).
- **Pagination on `GET /api/readings`**: Supports `?page=1&limit=20` (clamped to max `100`, validated as positive integers) alongside `?date=` and `?from=&to=` filters, returning `{ readings, pagination: { page, limit, total, totalPages } }` with Previous/Next controls on `DashboardPage`.
- **Monthly Trend Chart (Recharts)**: `GlucoseChart.tsx` on `ReportsPage` plots chronological Month-to-Date readings with a custom tooltip showing date, meal slot label, and `mg/dl` value (and an empty state when no readings exist).
- **Frontend Component Tests**: `ReadingFormModal.test.tsx` tests required/range/integer/future-date validation errors, valid `{ reading_date, slot, value }` submission, and edit pre-filling using Vitest + React Testing Library.

## Notes

### Assumptions
- **JWT Storage**: The JWT is stored in `localStorage` for simplicity in this assignment. A production deployment should store session tokens in `HttpOnly`, `Secure`, `SameSite` cookies to mitigate XSS token theft.
- **Timezone & Dates**: Reading `DATE` columns override `pg` OID `1082` to return raw `'YYYY-MM-DD'` strings; report period boundaries use pure UTC calendar arithmetic (`Date.UTC`), and future-date checks compare against the server/browser local calendar date.

### What I'd Improve With More Time
- Move JWT authentication to `HttpOnly`, `Secure`, `SameSite` cookies with short-lived access tokens and refresh token rotation.
- Add rate limiting (`express-rate-limit`) on auth endpoints (`/api/auth/login`, `/api/auth/register`).
- Support custom target glucose ranges per user, CSV/PDF report export, and visual in-range vs. out-of-range thresholds on the trend chart.
- Add Playwright end-to-end tests covering full browser flows alongside the unit and API suites.
