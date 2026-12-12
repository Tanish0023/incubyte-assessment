# Event Ticket Booking System — Backend API Reference

Base URL (local): `http://localhost:8000`

All responses follow a consistent JSON envelope:

- **Success**: `{ "status": "success", "data": ... }` (or `"message"` for delete)
- **Error**: `{ "status": "error", "message": "...", "errors"?: { "<field>": ["..."] } }`

Protected endpoints require:
`Authorization: Bearer <jwt_token>`

---

## Health

### `GET /health`

- **Auth**: Public
- **200 OK**: `{ "status": "ok", "environment": "development", "timestamp": "..." }`

---

## Authentication (`/api/auth`)

### `POST /api/auth/register`

- **Auth**: Public (always creates `USER` role)
- **Request Body**: `{ "name": "Jane Doe", "email": "jane@example.com", "password": "Password123" }`
- **201 Created**: `{ "status": "success", "data": { "token": "...", "user": { "id", "name", "email", "role": "USER", "createdAt" } } }`
- **Errors**: `400` Validation failed, `409` Email already exists

### `POST /api/auth/login`

- **Auth**: Public
- **Request Body**: `{ "email": "jane@example.com", "password": "Password123" }`
- **200 OK**: `{ "status": "success", "data": { "token": "...", "user": { "id", "name", "email", "role", "createdAt" } } }`
- **Errors**: `400` Validation failed, `401` Invalid email or password

### `GET /api/auth/me`

- **Auth**: Authenticated (`USER` or `ADMIN`)
- **200 OK**: `{ "status": "success", "data": { "user": { "id", "name", "email", "role", "createdAt" } } }`
- **Errors**: `401` Authentication required / Invalid or expired token

---

## Events (`/api/events`)

### `GET /api/events`

- **Auth**: Public
- **Query Params**: `page` (default `1`), `limit` (default `10`, max `100`), `sortOrder` (`asc` | `desc`, default `asc`)
- **Behavior**: Returns upcoming non-deleted events (`startsAt > now`, `deletedAt IS NULL`).
- **200 OK**: `{ "status": "success", "data": { "events": [...], "pagination": { "page", "limit", "total", "totalPages" } } }`
- **Errors**: `400` Validation failed

### `GET /api/events/search`

- **Auth**: Public
- **Query Params**:
  - `name` (partial, case-insensitive)
  - `venue` (partial, case-insensitive)
  - `category` (`CONCERT` | `CONFERENCE` | `SPORTS` | `THEATRE` | `WORKSHOP` | `OTHER`)
  - `startDate` (ISO date)
  - `endDate` (ISO date)
  - `minPrice` (number >= 0)
  - `maxPrice` (number >= 0)
  - `page` (default `1`), `limit` (default `10`, max `100`)
- **Behavior**: Combines all provided filters with `AND`; excludes past and soft-deleted events.
- **200 OK**: `{ "status": "success", "data": { "events": [...], "pagination": { "page", "limit", "total", "totalPages" } } }`
- **Errors**: `400` Invalid query parameters, `startDate > endDate`, or `minPrice > maxPrice`

### `POST /api/events`

- **Auth**: `ADMIN` only
- **Request Body**:
  ```json
  {
    "eventCode": "EVT001",
    "name": "Tech Conference 2027",
    "description": "Annual technology conference",
    "venue": "Delhi",
    "category": "CONFERENCE",
    "startsAt": "2027-03-15T10:00:00.000Z",
    "ticketPrice": 1500,
    "availableSeats": 200
  }
  ```
- **201 Created**: `{ "status": "success", "data": { "event": { ... } } }`
- **Errors**: `400` Validation failed (including past `startsAt`, negative price/seats), `401` Unauthenticated, `403` Forbidden, `409` Duplicate `eventCode`

### `PUT /api/events/:id`

- **Auth**: `ADMIN` only
- **Params**: `id` (UUID)
- **Request Body**: Partial or full update fields from create schema (at least one field required; `startsAt` must be in the future if provided).
- **200 OK**: `{ "status": "success", "data": { "event": { ... } } }`
- **Errors**: `400` Validation failed, `401` Unauthenticated, `403` Forbidden, `404` Event not found, `409` Duplicate `eventCode`

### `DELETE /api/events/:id`

- **Auth**: `ADMIN` only
- **Params**: `id` (UUID)
- **Behavior**: Soft-deletes the event (`deletedAt = now()`) while preserving booking history.
- **200 OK**: `{ "status": "success", "message": "Event deleted successfully" }`
- **Errors**: `400` Invalid ID, `401` Unauthenticated, `403` Forbidden, `404` Event not found

### `POST /api/events/:id/add-seats`

- **Auth**: `ADMIN` only
- **Params**: `id` (UUID)
- **Request Body**: `{ "seats": 50 }` (positive integer)
- **200 OK**: `{ "status": "success", "data": { "event": { ... } } }`
- **Errors**: `400` Validation failed, `401` Unauthenticated, `403` Forbidden, `404` Event not found

---

## Bookings (`/api/events/:id/book` & `/api/bookings`)

### `POST /api/events/:id/book`

- **Auth**: Authenticated (`USER` or `ADMIN`)
- **Params**: `id` (UUID)
- **Request Body**: `{ "tickets": 2 }` (positive integer)
- **Behavior**: Atomically deducts `availableSeats` and creates a `CONFIRMED` booking inside a Prisma transaction, snapshotting `ticketPrice` and `totalPrice` using `Prisma.Decimal`.
- **201 Created**: `{ "status": "success", "data": { "booking": { "id", "userId", "eventId", "tickets", "ticketPrice", "totalPrice", "status": "CONFIRMED", "createdAt", "event": { ... } } } }`
- **Errors**: `400` Validation failed, `401` Unauthenticated, `404` Event not found (or deleted), `409` Insufficient seats / Event already started

### `GET /api/bookings/me`

- **Auth**: Authenticated (`USER` or `ADMIN`)
- **Query Params**: `page` (default `1`), `limit` (default `10`, max `100`)
- **Behavior**: Returns bookings owned by the authenticated user, sorted newest first (`createdAt DESC`), including event details.
- **200 OK**: `{ "status": "success", "data": { "bookings": [...], "pagination": { "page", "limit", "total", "totalPages" } } }`
- **Errors**: `400` Validation failed, `401` Unauthenticated

### `POST /api/bookings/:id/cancel`

- **Auth**: Authenticated booking owner
- **Params**: `id` (UUID)
- **Behavior**: Inside a Prisma transaction, verifies ownership and `startsAt > now()`, atomically transitions `status` from `CONFIRMED` to `CANCELLED`, and restores `tickets` to `availableSeats`.
- **200 OK**: `{ "status": "success", "data": { "booking": { ... "status": "CANCELLED" ... } } }`
- **Errors**: `400` Invalid ID, `401` Unauthenticated, `403` Not booking owner, `404` Booking not found, `409` Already cancelled / Event already started
