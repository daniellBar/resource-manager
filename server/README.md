# Cloud Resource Manager — Server

Node.js and TypeScript backend providing resource management APIs, asynchronous simulated security scans, and real-time scan updates through Server-Sent Events (SSE).

## Tech Stack

- Node.js
- Express 5
- TypeScript
- PostgreSQL
- Prisma
- Zod
- Pino
- Server-Sent Events (SSE)
- Vitest and Supertest

## Getting Started

### Requirements

- Node.js (see `.nvmrc`)
- npm
- PostgreSQL database

```bash
nvm use
npm ci
cp .env.example .env
```

Configure the database connection URLs in `.env`:

- `DATABASE_URL` — database connection used by the application.
- `DIRECT_URL` — direct database connection used by Prisma Migrate.

When using Neon, configure a pooled connection for `DATABASE_URL` and a direct connection for `DIRECT_URL`.

Initialize the database:

```bash
npm run db:generate
npm run db:migrate:deploy
npm run db:seed
```

Start the development server:

```bash
npm run dev
```

The API runs at `http://localhost:4000`.

## Architecture

The backend follows a modular monolith architecture, organizing business logic into feature-specific modules while keeping shared infrastructure separate.

```text
src/
├── config/
├── errors/
├── infrastructure/
├── lifecycle/
├── middlewares/
├── modules/
│   ├── resources/
│   ├── scans/
│   └── events/
├── app.ts
├── routes.ts
└── server.ts
```

Each business module follows a layered architecture:

```text
Routes → Controllers → Services → Repositories
```

- **Routes:** Endpoint registration and middleware assignment.
- **Controllers:** HTTP request and response handling.
- **Services:** Business logic and orchestration.
- **Repositories:** Database access and persistence.

Services and repositories remain independent of Express request and response objects.

The Express application is created through a `createApp()` factory, separating application configuration from the HTTP server lifecycle and enabling isolated integration testing.

## REST API

All business endpoints are versioned under `/api/v1`.

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/health` | Application liveness |
| GET | `/api/v1/resources` | Resource inventory with search, filtering and pagination |
| GET | `/api/v1/resources/:id` | Resource details |
| POST | `/api/v1/scans` | Initiate individual or bulk scans |
| GET | `/api/v1/scans/:id` | Scan details |
| GET | `/api/v1/resources/:id/scans` | Resource scan history |
| GET | `/api/v1/events` | Real-time SSE stream |

Request inputs are validated at runtime using Zod.

A centralized error handler provides consistent error responses and prevents internal implementation details from being exposed in production.

## Database

PostgreSQL is the source of truth for resources, scan history, and scan lifecycle state.

Prisma provides type-safe database access, schema management, and migrations.

The data model separates resources from scan attempts through a one-to-many relationship.

Each scan attempt has its own status, timestamps, results, and failure reason. Resource responses expose the latest scan status alongside the results of the latest successful scan.

### Migrations and Seeding

```bash
npm run db:generate
npm run db:validate
npm run db:migrate:dev
npm run db:migrate:deploy
npm run db:migrate:status
npm run db:seed
```

Use `db:migrate:dev` to create and apply migrations in development environments with a configured shadow database.

Use `db:migrate:deploy` to apply existing migrations.

Seeding is idempotent: existing resources are preserved, and only missing resources are inserted.

Migrations and seeding are not executed automatically during application startup.

## Scan Lifecycle

Each scan follows a defined lifecycle:

```mermaid
stateDiagram-v2
    [*] --> PENDING
    PENDING --> IN_PROGRESS
    IN_PROGRESS --> SUCCEEDED
    IN_PROGRESS --> FAILED
    SUCCEEDED --> [*]
    FAILED --> [*]
```

`SUCCEEDED` and `FAILED` are terminal states. Retrying a scan creates a new scan attempt rather than modifying a completed one.

### Scan Initiation

`POST /api/v1/scans` accepts up to 100 resource IDs in a single request.

The service validates resource existence and scan eligibility, removes duplicate IDs, and supports partial acceptance.

Resources with an existing active scan are skipped.

- `202 Accepted` — at least one scan was accepted.
- `409 Conflict` — no scans were accepted.

Accepted scans are persisted with a `PENDING` status. The HTTP request does not wait for scan execution to complete.

Each accepted entry includes the current resource scan snapshot, allowing the client to update its cache without waiting for an SSE event.

### Concurrency Protection

A PostgreSQL partial unique index enforces at most one active scan per resource.

This constraint protects against concurrent initiation requests independently of application-level eligibility checks.

Database constraint violations are handled as skipped resources rather than causing the entire batch to fail.

## Background Scan Processing

An in-process, event-driven runner processes pending scans with configurable concurrency.

PostgreSQL acts as a persistent work queue. No external queue or periodic database polling is required.

The runner is triggered when:

- The application starts.
- New scans are persisted.
- A running scan completes and processing capacity becomes available.

Pending scans are claimed atomically using PostgreSQL row locking with `FOR UPDATE SKIP LOCKED`, preventing the same scan from being claimed more than once.

The concurrency limit is configured through `SCAN_MAX_CONCURRENCY`, with a default of five concurrent scans.

Scan simulation is asynchronous and non-blocking, allowing the server to continue handling HTTP requests and SSE connections while scans execute.

Database operations include bounded retries with exponential backoff.

The event-driven approach also avoids unnecessary database queries while the application is idle.

## Data Consistency

### Atomic Scan Updates

Successful scan completion updates the scan record and the resource's issue count and last successful scan timestamp within a single database transaction.

Failed scans preserve the results of the previous successful scan.

Completion updates are conditional on the current scan status, preventing invalid lifecycle transitions.

### Resource Revisions

Each resource maintains a monotonically increasing `scanRevision`.

The revision is incremented atomically with every scan lifecycle change and is included in REST responses, scan initiation responses, and SSE events.

Resource reads use repeatable-read transactions to ensure that scan status, results, and revision values belong to the same database snapshot.

This allows clients to identify outdated scan snapshots and prevents race conditions between REST responses and real-time events.

## Real-Time Communication

The backend exposes an SSE stream through `GET /api/v1/events`.

Scan lifecycle changes are broadcast using the `scan.updated` event.

Each event contains:

- Scan ID and resource ID.
- Current scan status.
- Current issue count.
- Last successful scan timestamp.
- Resource scan revision.
- Update timestamp.

Events are published only after the corresponding database operation succeeds.

The scan runner is independent of the SSE implementation. Internal application events connect scan persistence with the broadcasting layer.

### Connection Management

The SSE hub maintains a registry of connected clients and handles:

- Client registration and disconnection cleanup.
- Broadcasting updates to connected clients.
- Heartbeat messages to keep connections active.
- Slow-client detection and connection termination.
- Connection cleanup during graceful shutdown.

Heartbeat messages do not require database access.

Events are not persisted or replayed. Clients reconcile their state through REST requests after reconnecting.

## Application Lifecycle and Recovery

### Startup Recovery

Unexpected shutdowns can leave scans in an `IN_PROGRESS` state without an active execution process.

During startup, interrupted scans are marked as `FAILED` and their resource revisions are incremented.

Previously successful scan results are preserved.

Recovery completes before the server accepts incoming requests. The background runner then resumes processing persisted `PENDING` scans.

### Graceful Shutdown

On `SIGTERM` or `SIGINT`, the application:

- Stops claiming new scans.
- Allows active scans to complete within a bounded shutdown period.
- Closes SSE connections and the HTTP server.
- Disconnects from the database.

Scans interrupted by a forced shutdown are handled during the next startup.

## Configuration and Logging

Environment variables are validated using Zod at startup.

The application fails fast when required configuration is missing or invalid.

See `.env.example` for supported environment variables.

Pino provides structured application and request logging, including request IDs, HTTP status codes, request duration, and operational errors.

Helmet, CORS, and compression provide baseline HTTP security and performance middleware.

SSE responses bypass compression to prevent event buffering.

## Testing

Tests are implemented using Vitest and Supertest.

```bash
npm test
```

Test coverage includes:

- HTTP endpoints and request validation.
- Scan initiation and partial acceptance.
- Scan lifecycle transitions.
- Background scheduling and concurrency.
- Database persistence and revision handling.
- SSE broadcasting and connection management.
- Startup recovery.

Tests use mocked dependencies where appropriate, avoiding the need for a running PostgreSQL instance.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start development server with watch mode |
| `npm run build` | Generate Prisma Client and compile TypeScript |
| `npm start` | Run compiled production server |
| `npm run typecheck` | Run TypeScript type checking |
| `npm run lint` | Run ESLint |
| `npm run lint:fix` | Run ESLint with automatic fixes |
| `npm run format` | Format files with Prettier |
| `npm run format:check` | Check formatting |
| `npm test` | Run tests |
| `npm run test:watch` | Run tests in watch mode |

## Deployment

The backend is deployed as a Render Web Service, with PostgreSQL hosted on Neon.

Build command:

```bash
npm ci --include=dev && npm run build
```

Start command:

```bash
npm start
```

Production environment variables are configured through Render.

Database migrations must be applied separately from the application build and startup.

## Scope and Limitations

- Cloud resources and security scans are simulated.
- The backend is designed for a single server instance.
- SSE connections and scan scheduling are managed in-process.
- SSE events are not persisted or replayed.
- Interrupted scans are recovered on startup rather than through periodic monitoring.
- Authentication and authorization are outside the current project scope.

Supporting multiple server instances would require distributed event broadcasting and coordination of scan ownership and recovery.

## Additional Documentation

- [Project overview](../README.md)
- [Frontend documentation](../client/README.md)