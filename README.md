# Sweety — Blood Glucose Tracker

A full-stack blood glucose tracking web application for logging daily meal-slot readings (`40–600 mg/dl`, up to 4 readings per day) and analyzing Daily, Month-to-Date, and Previous Month statistics with trend visualization.

---

## Tech Stack

| Layer | Technologies & Exact Versions |
| --- | --- |
| **Runtime** | Node.js `24.7.0` (`20-alpine` in Docker), npm `11.5.1` |
| **Database** | PostgreSQL `16` (`postgres:16-alpine` via Docker) |
| **Backend** | Express `4.22.3`, TypeScript `5.9.3`, `pg` `8.23.1` (parameterized SQL, no ORM), Zod `3.25.76`, `jsonwebtoken` `9.0.3`, `bcryptjs` `2.4.3`, `cors` `2.8.6`, `helmet` `8.3.0`, `dotenv` `16.6.1`, `tsx` `4.23.15` |
| **Frontend** | React `18.3.1`, React Router DOM `6.30.6`, Vite `6.4.6`, TypeScript `5.9.3`, Axios `1.21.1`, Tailwind CSS `3.4.19`, Recharts `3.11.3` |
| **Testing** | **Backend:** Vitest `2.1.9`, Supertest `7.3.2` · **Frontend:** Vitest `5.1.2`, React Testing Library `16.3.3`, `@testing-library/user-event` `14.6.14`, `@testing-library/jest-dom` `8.0.0`, `jsdom` `29.1.1` |

---

## Folder Structure

```text
sweety/
├── .env.example
├── .gitignore
├── docker-compose.yml               # PostgreSQL 16 + Backend + Frontend (Nginx)
├── README.md
├── screenshots/                     # Application UI screenshots
│   ├── 01-login.png
│   ├── 02-dashboard.png
│   ├── 03-add-reading-validation.png
│   └── 04-reports-and-chart.png
├── backend/
│   ├── .dockerignore
│   ├── .env.example
│   ├── Dockerfile                   # Multi-stage Node 20 Alpine build
│   ├── package.json
│   ├── tsconfig.json                # strict: true
│   ├── vitest.config.ts
│   ├── db/
│   │   ├── init.sql                 # Schema, reading_slot enum, constraints & index
│   │   ├── migrate.ts               # Idempotent DB & schema setup
│   │   └── seed.ts                  # Idempotent demo user + sample readings
│   └── src/
│       ├── app.ts                   # Express app setup (exported for Supertest)
│       ├── index.ts                 # Server bootstrap & graceful shutdown
│       ├── config/
│       │   ├── db.ts                # pg.Pool + OID 1082 DATE string parser override
│       │   └── env.ts               # Zod-validated environment config
│       ├── controllers/
│       │   ├── auth.controller.ts
│       │   ├── reading.controller.ts
│       │   └── report.controller.ts
│       ├── middleware/
│       │   ├── auth.middleware.ts   # Bearer JWT verification
│       │   └── error.middleware.ts  # AppError, ZodError & PG 23505 handling
│       ├── repositories/
│       │   ├── reading.repository.ts
│       │   └── user.repository.ts
│       ├── routes/
│       │   ├── auth.routes.ts
│       │   ├── reading.routes.ts
│       │   └── report.routes.ts
│       ├── services/
│       │   ├── auth.service.ts
│       │   ├── reading.service.ts
│       │   └── report.service.ts
│       ├── tests/
│       │   ├── auth.test.ts
│       │   ├── helpers.ts
│       │   ├── readings.test.ts
│       │   └── reports.test.ts
│       ├── types/
│       │   └── index.ts
│       └── utils/
│           ├── AppError.ts
│           ├── date.utils.ts        # Pure UTC date range & validation helpers
│           └── slots.ts             # Slot enum <-> display label mapping
└── frontend/
    ├── .dockerignore
    ├── .env.example
    ├── Dockerfile                   # Node 20 Alpine builder -> Nginx Alpine
    ├── index.html
    ├── nginx.conf                   # SPA fallback routing (try_files)
    ├── package.json
    ├── postcss.config.js
    ├── tailwind.config.js
    ├── tsconfig.json                # strict: true
    ├── vite.config.ts               # Vite + Vitest jsdom test config
    └── src/
        ├── App.tsx
        ├── index.css
        ├── main.tsx
        ├── vite-env.d.ts
        ├── api/
        │   └── client.ts            # Axios instance with JWT & 401 interceptors
        ├── components/
        │   ├── GlucoseChart.tsx     # Recharts Month-to-Date trend line chart
        │   ├── Navbar.tsx
        │   ├── ProtectedRoute.tsx
        │   ├── ReadingFormModal.tsx
        │   ├── ReadingFormModal.test.tsx
        │   ├── ReadingsList.tsx
        │   └── ReportCard.tsx
        ├── context/
        │   └── AuthContext.tsx
        ├── pages/
        │   ├── DashboardPage.tsx    # Readings CRUD, date filter & pagination
        │   ├── LoginPage.tsx
        │   ├── RegisterPage.tsx
        │   └── ReportsPage.tsx      # Daily / MTD / Monthly cards + trend chart
        ├── test/
        │   └── setup.ts
        ├── types/
        │   └── index.ts
        └── utils/
            ├── date.ts
            └── validation.ts        # Client validation mirroring backend rules
```

---

## Getting Started

### Option A: Full-Stack Docker (One Command)

Run PostgreSQL 16, the compiled Express API, and the Nginx-served React app together:

```bash
cp .env.example .env       # Adjust POSTGRES_PORT if port 5432 is already in use
docker compose up --build
```

- **Frontend:** `http://localhost:5173`
- **Backend API:** `http://localhost:4000/api`
- **Stop services:** `docker compose down`

*(Optional)* Once containers are up, seed the demo account:
```bash
cd backend && npm run seed
```

---

### Option B: Local Development

#### 1. Install Dependencies

```bash
cd backend && npm install
cd ../frontend && npm install
```

#### 2. Set Up & Seed the Database

```bash
cp .env.example .env
cp backend/.env.example backend/.env
docker compose up -d postgres

cd backend
npm run migrate
npm run seed
```

> **Demo Credentials:** `demo@sweety.app` / `demo1234` (seeds 10 sample readings across previous month, month-to-date, and today).

#### 3. Run the Backend Server & Frontend Client

```bash
# Terminal 1 — Backend API (http://localhost:4000)
cd backend
npm run dev

# Terminal 2 — Frontend Vite Dev Server (http://localhost:5173)
cd frontend
cp .env.example .env
npm run dev
```

#### 4. Run Tests & Production Builds

```bash
# Backend: TypeScript check, Vitest + Supertest suite (against PostgreSQL), and build
cd backend
npm run typecheck
npm test
npm run build

# Frontend: Vitest + React Testing Library suite and Vite production build
cd frontend
npm test
npm run build
```

---

## Features & Bonus Enhancements

- **Authentication & Isolation:** Registration, login, `/api/auth/me`, bcrypt password hashing, JWT Bearer auth, and strict `user_id` scoping on all queries.
- **Strict Readings Validation:** Enforces required integer glucose (`40–600 mg/dl`), valid non-future `YYYY-MM-DD` date, valid meal slot (`morning_fasting`, `after_breakfast`, `after_lunch`, `after_dinner`), max 4 readings/day, and 1 reading/slot/day.
- **Reports Engine:** Parallel Daily, Month-to-Date, and Previous Month aggregations (`Highest`, `Lowest`, `Average` rounded to 1 decimal, `Total Readings`) with pure UTC calendar math handling leap years and January rollover.
- **Pagination (`GET /api/readings`):** Supports `?page=1&limit=20` (clamped to `100`, validated positive integers) alongside `?date=` and `?from=&to=` filters, with Previous/Next controls on the dashboard.
- **Monthly Trend Chart:** Interactive Recharts line chart on the Reports page plotting Month-to-Date readings chronologically with custom slot/date/value tooltips and empty states.
- **Containerization & Tests:** Multi-stage Dockerfiles, Nginx SPA routing, env-driven Postgres healthcheck, 18 backend integration/unit tests, and 7 frontend RTL component tests.

---

## Screenshots

| Login | Readings Dashboard |
| :---: | :---: |
| ![Login](screenshots/01-login.png) | ![Dashboard](screenshots/02-dashboard.png) |

| Inline Validation Modal | Reports & Trend Chart |
| :---: | :---: |
| ![Validation Modal](screenshots/03-add-reading-validation.png) | ![Reports and Chart](screenshots/04-reports-and-chart.png) |

---

## Notes

### Assumptions
- **JWT Storage:** The JWT is stored in `localStorage` for simplicity in this assignment. A production deployment should store session tokens in `HttpOnly`, `Secure`, `SameSite` cookies to mitigate XSS token theft.
- **Timezone & Dates:** PostgreSQL `DATE` columns override `pg` OID `1082` to return raw `'YYYY-MM-DD'` strings; report boundaries use pure UTC calendar arithmetic (`Date.UTC`), and future-date checks compare against the server/browser local calendar date.

### What I'd Improve With More Time
- Move JWT authentication to `HttpOnly`, `Secure`, `SameSite` cookies with short-lived access tokens and refresh token rotation.
- Add rate limiting (`express-rate-limit`) on `/api/auth/login` and `/api/auth/register`.
- Support customizable target glucose ranges per user, CSV/PDF report exports, and visual target-range bands on the trend chart.
- Add Playwright end-to-end browser tests alongside the existing Vitest API and component test suites.
