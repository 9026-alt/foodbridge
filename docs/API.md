# FoodBridge REST API Documentation

Base URL (local development): `http://localhost:5000/api`

All responses follow a consistent envelope:

```json
{
  "success": true,
  "message": "Success",
  "data": {},
  "meta": {}
}
```

Authentication accepts either:
- `Authorization: Bearer <jwt>` header
- HttpOnly cookie `foodbridge_token` (set automatically on login/register)

---

## Health
- `GET /api/health` — Public health check.

## Authentication (`/api/auth`)
- `POST /api/auth/register` — Register `DONOR` or `RECEIVER` (`ADMIN` rejected with `400`).
- `POST /api/auth/login` — Authenticate and receive JWT + HttpOnly cookie.
- `POST /api/auth/logout` — Clear session cookie.
- `GET /api/auth/me` — Protected current user profile.

## User Profile (`/api/users`)
- `GET /api/users/profile`
- `PATCH /api/users/profile`
- `POST /api/users/change-password`
- `GET /api/users/dashboard-summary`

## Notifications (`/api/notifications`)
- `GET /api/notifications?unreadOnly=false&page=1&limit=20`
- `PATCH /api/notifications/:id/read`
- `PATCH /api/notifications/read-all`

## Administration (`/api/admin`)
Requires `role === "ADMIN"`.
- `GET /api/admin/stats`
- `GET /api/admin/users`
- `GET /api/admin/users/:id`
- `PATCH /api/admin/users/:id/verification`

---

## Donations (`/api/donations`)

All endpoints require authentication.

### `POST /api/donations`
Requires `DONOR` + `VERIFIED`. Accepts `application/json` or `multipart/form-data` with optional `image` file (`JPEG`/`PNG`/`WebP`, max 5 MB).

### `GET /api/donations`
Server-side paginated listing supporting:
- `search` (title / description)
- `foodCategory` (`COOKED_MEALS`, `BAKERY`, `FRUITS`, `VEGETABLES`, `DAIRY`, `PACKAGED`, `OTHER`)
- `city`
- `minQuantity`, `maxQuantity`
- `expiringBefore`, `expiringAfter`
- `status` (`AVAILABLE`, `PARTIALLY_RESERVED`, `FULLY_RESERVED`, `EXPIRED`, `CANCELLED`, `COMPLETED`)
- `mine=true` (donors viewing their own listings including drafts)
- `sort` (`newest`, `expiring_soon`, `quantity_desc`)
- `page`, `limit`

### `GET /api/donations/:id`
Full donation details, donor metadata, pickup address & coordinates, `reservedQuantity`, `remainingQuantity`, and `completedQuantity`.

### `PUT /api/donations/:id`
Requires owning `DONOR` + `VERIFIED`. Supports editing fields, uploading a replacement image, and toggling `isPublished`. Cannot reduce quantity below already allocated stock.

### `DELETE /api/donations/:id`
Requires owning `DONOR`. Cancels the donation **only if no active (`PENDING`/`CONFIRMED`) reservations exist**.

---

## Reservations (`/api/reservations`)

Active stock-holding statuses are `PENDING` and `CONFIRMED` so concurrent requests cannot overbook a donation. `REJECTED` and `CANCELLED` immediately restore available quantity.

### `POST /api/reservations`
Requires `RECEIVER` + `VERIFIED`. Runs inside a PostgreSQL transaction using `SELECT ... FOR UPDATE OF d` row-level locking.

Request body:
```json
{
  "donationId": "uuid",
  "reservedQuantity": 40
}
```
Returns `201 Created` with `{ reservation, remainingQuantity, donationStatus }`. Over-reservation returns `409 Conflict`.

### `GET /api/reservations/my`
Requires `RECEIVER`. Returns paginated reservations belonging to the signed-in receiver.

### `GET /api/reservations/incoming`
Requires `DONOR`. Returns paginated incoming reservation requests across the donor's listings.

### `PATCH /api/reservations/:id/status`
Requires owning `DONOR`. Body: `{ "status": "CONFIRMED" | "REJECTED" | "COMPLETED", "note": "optional" }`. Updates inside a locked transaction, recalculates donation status, and notifies the receiver.

### `PATCH /api/reservations/:id/cancel`
Requires owning `RECEIVER` or owning `DONOR`. Cancels a `PENDING` or `CONFIRMED` reservation inside a locked transaction, releases stock, recalculates donation status, and notifies the other party.

---

## Location-Based Discovery & Smart Matching (`/api/donations/nearby`)

### `GET /api/donations/nearby`
Uses bounding-box pre-filtering + exact Haversine distance (`2`, `5`, `10`, `20` km) and ranks results with the rule-based Smart Matching Engine (`distance`, `urgency`, `category`, `quantity`, `capacity`). Strips private donor email/phone.

Query params: `latitude`, `longitude`, `radiusKm`, `foodCategory`, `preferredCategories` (CSV), `operatingCapacity`, `preferredQuantity`, `search`, `sort` (`match_score`, `proximity`, `expiring_soon`, `newest`), `page`, `limit`.

---

## Pickups (`/api/pickups`)

- `POST /api/pickups` — Schedule pickup for a `CONFIRMED` reservation. Generates a secure random confirmation code, stores only its **SHA-256 hash** + masked hint, and returns the plaintext code once to the receiver.
- `GET /api/pickups/my` — Role-aware paginated pickups (`SCHEDULED`, `IN_PROGRESS`, `COMPLETED`, `FAILED`, `CANCELLED`).
- `GET /api/pickups/:id` — Single pickup detail (owner/admin only).
- `PATCH /api/pickups/:id/verify` — Owning `DONOR` verifies confirmation code using constant-time SHA-256 comparison (`crypto.timingSafeEqual`). Atomically completes pickup, reservation, and recalculates donation status.
- `PATCH /api/pickups/:id/status` — Authorized status transition (`IN_PROGRESS`, `COMPLETED`, `FAILED`, `CANCELLED`) synced transactionally with the linked reservation & donation.

---

## Analytics (`/api/analytics`)

All endpoints execute direct PostgreSQL aggregations (`SUM`, `COUNT`, `FILTER`, `DATE_TRUNC`).

- `GET /api/analytics/donor` — Requires `DONOR`.
- `GET /api/analytics/receiver` — Requires `RECEIVER`.
- `GET /api/analytics/admin` — Requires `ADMIN`.
- `GET /api/analytics/impact` — Platform-wide impact clearly separating `foodListed`, `foodReserved`, `foodConfirmed`, and `foodCollected`.

---

## Reporting & Moderation (`/api/reports`)

- `POST /api/reports` — Authenticated user reports a donation (`FOOD_SAFETY`, `INACCURATE_LISTING`, `FAKE_ORGANIZATION`, `MISSED_PICKUP`, `NO_SHOW`, `MISCONDUCT`, `SPAM`, `OTHER`).
- `GET /api/reports/my` — User's submitted reports.
- `GET /api/reports` — Requires `ADMIN`. Filterable by `status` and `reason`.
- `PATCH /api/reports/:id/resolve` — Requires `ADMIN`. Updates report status (`UNDER_REVIEW`, `RESOLVED`, `DISMISSED`), writes an `AuditLog` entry, and notifies the reporter.

---

## Extended Admin Operations (`/api/admin`)

- `GET /api/admin/donations` — Paginated list of all donations.
- `GET /api/admin/reservations` — Paginated list of all reservations.
- `GET /api/admin/pickups` — Paginated list of all pickups (without confirmation code hashes).
- `GET /api/admin/audit-logs` — Immutable administrative audit trail.
- `PATCH /api/admin/users/:id/verification` — Approve, reject with reason, suspend, or reactivate organizations (logged to `audit_logs`).

## Verification Document Uploads (`/api/users`)

- `POST /api/users/verification-document` — `multipart/form-data` (`document` field: PDF/JPEG/PNG/WebP up to 10 MB) stored on disk under `/uploads/verifications/`, metadata saved in PostgreSQL.
