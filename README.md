# FoodBridge — Smart Food Waste & Surplus Redistribution Platform

FoodBridge connects food donors (restaurants, hotels, bakeries, supermarkets, college canteens) with verified NGOs, food banks, and community organizations to reduce food waste through discoverable, reservable, and trackable surplus redistribution.

> **Current Phase (Phase 1 — Foundation & Authentication):** Complete normalized PostgreSQL schema, Prisma ORM setup, SQL migration with CHECK constraints, seed script, JWT/bcrypt authentication, role-based authorization, organization verification workflow, notifications inbox, profile management, and full React + Tailwind CSS UI shell. The full donation/reservation/pickup workflow is scoped for Phase 2.

---

## Tech Stack

- **Frontend:** React 18, Vite, Tailwind CSS, React Router v6, Axios, Lucide React, Recharts, React Leaflet
- **Backend:** Node.js, Express.js, Prisma ORM, PostgreSQL 16, JWT (`jsonwebtoken`), `bcryptjs`, Zod, Helmet, CORS, Express Rate Limit

---

## Project Structure

```text
foodbridge/
  package.json              # Root convenience scripts
  docs/API.md               # REST API documentation
  server/
    prisma/
      schema.prisma         # Normalized 8-entity schema with PG enums & indexes
      migrations/           # SQL migration with CHECK constraints & cascades
      seed.js               # Idempotent seed data script
    src/
      config/               # Zod env validation, Prisma singleton, constants
      controllers/          # HTTP request/response handlers (zero Prisma queries)
      services/             # Business logic
      repositories/         # Exclusive database access layer
      routes/               # Express routers
      middleware/           # auth, authorize, validate, rateLimiter, errorHandler
      validators/           # Zod request schemas
      utils/                # ApiError, asyncHandler, jwt, password, response
      jobs/                 # Phase 2 scheduled job registry
      app.js
      server.js
    tests/                  # Node test runner unit tests
    .env.example
  client/
    src/
      components/           # UI primitives (ui/) & layout guards (layout/)
      layouts/              # PublicLayout, DashboardLayout
      pages/                # Public, Dashboard, Donor, Receiver, Admin pages
      features/             # Modular feature boundaries (Phase 2 ready)
      hooks/                # useAuth, useToast, useDebounce
      context/              # AuthContext, ToastContext
      services/             # Axios instance & API modules
      utils/                # constants, formatters, cn
      App.jsx
      main.jsx
    .env.example
```

---

## Getting Started

### 1. Set Up PostgreSQL (No Docker Required)
Choose either option:
- **Local PostgreSQL:** Install PostgreSQL 16 from [postgresql.org/download/windows](https://www.postgresql.org/download/windows/), keep port `5432`, and create the database in `psql` or pgAdmin:
  ```sql
  CREATE DATABASE foodbridge;
  ```
- **Hosted PostgreSQL:** Create a free database on [neon.tech](https://neon.tech) or [supabase.com](https://supabase.com) and copy the connection string (`postgresql://...?sslmode=require`).

### 2. Configure Environment Variables
```powershell
Copy-Item server\.env.example server\.env
Copy-Item client\.env.example client\.env
```
Update `server\.env` with your PostgreSQL `DATABASE_URL` and a strong random `JWT_SECRET` (at least 32 characters).

### 3. Install Dependencies (if not already installed)
```bash
npm --prefix server install
npm --prefix client install
```

### 4. Generate Prisma Client, Apply Migrations & Seed
```bash
cd server
npx prisma generate
npx prisma migrate deploy
npm run db:seed
```

### 5. Run the App
In two terminals from the project root:
```bash
npm run dev:server   # Starts API on http://localhost:5000
npm run dev:client   # Starts Vite app on http://localhost:5173
```

---

## Seeded Demo Accounts

| Role | Organization | Status | Email | Default Password |
| :--- | :--- | :--- | :--- | :--- |
| `ADMIN` | FoodBridge Operations | `VERIFIED` | `admin@foodbridge.org` | `ChangeMe123!` |
| `DONOR` | Green Leaf Bistro | `VERIFIED` | `greenbistro@example.org` | `Password123!` |
| `DONOR` | Sunrise Artisan Bakery | `PENDING` | `sunrisebakery@example.org` | `Password123!` |
| `RECEIVER` | Hope Community Food Bank | `VERIFIED` | `hopefoodbank@example.org` | `Password123!` |
| `RECEIVER` | City Care NGO | `PENDING` | `cityshelter@example.org` | `Password123!` |

Override defaults via `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, and `SEED_DEMO_PASSWORD` in `server/.env`.

---

## Database Integrity Highlights

The initial SQL migration (`server/prisma/migrations/20261227000000_init/migration.sql`) enforces:
- PostgreSQL enums for roles, organization types, verification states, categories, units, statuses, and report reasons
- `CHECK` constraints for positive quantities (`quantity > 0`, `reserved_quantity > 0`)
- `CHECK` constraints for valid date ordering (`expiry_at > prepared_at`, `pickup_deadline` within `[prepared_at, expiry_at]`, `completed_at >= scheduled_at`)
- `CHECK` constraints for valid coordinates (`latitude` in `[-90, 90]`, `longitude` in `[-180, 180]`) and ratings (`1..5`, no self-review)
- Foreign keys with intentional `CASCADE` / `RESTRICT` rules and composite indexes for query performance

---

## Verification Commands

```bash
npm --prefix server test        # Run backend unit tests
npm --prefix client run build   # Build production frontend bundle
```
