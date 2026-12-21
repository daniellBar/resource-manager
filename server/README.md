# Cloud Resource Manager — Server

Independent Node.js/TypeScript backend for the Cloud Resource Manager.

This directory is a standalone application. It has its own `package.json`,
lockfile, `.nvmrc`, and `.gitignore`, and does not depend on a parent
repository.

## Stack

- **Express 5** — HTTP framework. Rejected promises from async handlers are
  forwarded to the error handler natively.
- **TypeScript** (strict mode) — compiled with `tsc`, run in dev via `tsx`.
- **Zod** — environment variable validation.
- **Pino** / **pino-http** — structured, leveled request/application logging.
- **Helmet**, **cors**, **compression** — baseline HTTP security & perf middleware.
- **ESLint** (flat config, typescript-eslint) + **Prettier** — linting & formatting.
- **Vitest** + **Supertest** — testing.

## Requirements

- Node.js 20 (see `.nvmrc` in this directory).

`nvm use` changes Node **only for the current terminal**. It does not change
your global nvm default, so other projects keep using whatever they already use.

## Getting started

```bash
nvm use             # Node 20 for this terminal only
npm install
cp .env.example .env
npm run dev         # http://localhost:4000
```

## Scripts

| Script                 | Description                                        |
| ---------------------- | -------------------------------------------------- |
| `npm run dev`          | Run the server with file-watch hot reload (`tsx`). |
| `npm run build`        | Type-check and compile `src/` to `dist/`.          |
| `npm start`            | Run the compiled server from `dist/` (production). |
| `npm run typecheck`    | Type-check the whole project without emitting.     |
| `npm run lint`         | Lint with ESLint.                                  |
| `npm run lint:fix`     | Lint and auto-fix.                                 |
| `npm run format`       | Format all files with Prettier.                    |
| `npm run format:check` | Check formatting without writing.                  |
| `npm test`             | Run the test suite once (Vitest).                  |
| `npm run test:watch`   | Run the test suite in watch mode.                  |

## Architecture

A feature-based modular monolith. Cross-cutting infrastructure stays outside
feature modules. Business features are added later as `src/modules/<feature>/`
and are not created until they have real functionality.

```
src/
  app.ts                              Express app factory
  server.ts                           Process entry point
  health.ts                           Liveness handler for GET /health
  routes.ts                           Endpoint registration for the versioned API
  lifecycle/startup.ts                Startup order: recovery, listen, scan runner
  lifecycle/http-server.ts            HTTP listen and close
  lifecycle/shutdown.ts               Graceful shutdown
  config/env.ts                       Zod-validated environment configuration
  infrastructure/logger/logger.ts     Pino logger
  middlewares/error-handler.ts        Central error handler
  middlewares/not-found.ts            404 fallback
  middlewares/request-logger.ts       Request logging and request ids
  errors/app-error.ts                 Operational error types
  types/express.d.ts                  Ambient `req.log` typing for pino-http
tests/integration/health.test.ts
```

When a feature is implemented, it lives entirely inside its module:

```
src/modules/resources/
  resources.routes.ts        endpoint registration and middleware assignment
  resources.controller.ts    HTTP request and response handling
  resources.service.ts       business logic and orchestration
  resources.repository.ts    database access and persistence
  resources.schema.ts        runtime input validation
  resources.types.ts         TypeScript definitions

src/modules/scans/
  scans.routes.ts            POST /api/v1/scans, GET /api/v1/scans/:id, GET /api/v1/resources/:id/scans
  scans.controller.ts
  scans.service.ts
  scans.repository.ts
  scans.schema.ts
  scans.types.ts
  scans.lifecycle.ts         allowed status transitions
  scans.config.ts            typed runner and simulation settings
  scans.events.ts            internal "pending scans" and "scan updated" events
  scans.publisher.ts         publishes scan updates after the persistence calls resolve
  scans.runner.ts            background scheduler (claims and runs scans)
  scans.simulator.ts         simulated scan execution (no scheduling or DB access)

src/modules/events/
  events.routes.ts           GET /api/v1/events
  events.controller.ts       SSE response headers and client registration
  events.hub.ts              connected-client registry, broadcast, heartbeat, closeAll
  events.service.ts          forwards scan updates to the hub
  events.config.ts           heartbeat interval, reconnect delay, slow-client limit
  events.types.ts            hub and event name definitions
```

Dependencies flow from routes to controllers, controllers to services, and
services to repositories. Services and repositories do not take Express
request or response objects. `routes.ts` mounts each feature router under
`/api/v1`.

`app.ts` builds and returns an `Express` instance via `createApp()` rather
than exporting a bound singleton. Tests call `supertest(createApp())`, and
`lifecycle/http-server.ts` is the only place that binds a port.

### Request flow

1. `helmet`, `cors`, `compression`, body parsers.
2. `pino-http` — assigns a server-generated id, returns it as
   `X-Request-Id`, attaches `req.log`, and writes one JSON access line with
   method, URL path, status, and duration. Headers, cookies, query values,
   and request bodies are not logged.
3. `/health` — liveness probe outside the versioned API. It returns
   `{ "status": "ok" }` and checks no dependencies.
4. `/api/v1/resources` — list resources with search, filters, sorting, and
   pagination. `/api/v1/resources/:id` returns one resource. Both include
   `scanStatus` (latest scan, or `null`) and `lastScannedAt` (last successful
   scan). `/api/v1/resources/:id/scans` returns that resource's scan history.
5. `/api/v1/scans` — `POST` initiates one or more scans (`202` if at least
   one is accepted, `409` if every resource is skipped). `GET /api/v1/scans/:id`
   returns one scan.
6. `notFound` — turns unmatched routes into a typed 404.
7. `errorHandler` — normalizes any thrown/`next`-ed error (including
   rejected promises, which Express 5 forwards automatically) into a
   consistent `{ error: { message, statusCode, details? } }` JSON body, and
   logs it exactly once.

### Errors

Throw `AppError` (or `NotFoundError`) from anywhere in a
route/controller/service to produce a specific status code and message.
Anything else (unexpected exceptions) is logged and reported to the client
as a generic `500` in production, with the real message exposed in
non-production environments for easier debugging.

### Configuration

All environment variables are declared and validated in `src/config/env.ts`
using Zod. The app fails fast at startup if configuration is missing or
invalid, instead of behaving unpredictably later. See `.env.example` for the
full list of supported variables.

## Database

PostgreSQL is hosted on Neon. The running API uses the pooled `DATABASE_URL`.
Prisma Migrate uses `DIRECT_URL`, which must be a direct host, not the
pooler. Both are required and are validated in `src/config/env.ts`. Real
values stay in `.env`, which is gitignored. Copy `.env.example` and fill
them in locally.

The Prisma schema lives in `prisma/schema.prisma`. `createdAt` and
`updatedAt` are stored on the row and are not part of the API response.

```bash
npm run db:generate        # generate Prisma Client
npm run db:validate        # validate schema.prisma
npm run db:migrate:dev     # create and apply a migration during development
npm run db:migrate:deploy  # apply existing migrations
npm run db:migrate:status  # show migration status
npm run db:seed            # insert seed resources; existing ids are left unchanged
```

`db:seed` is safe to run again. It inserts missing resource ids and does not
update or delete rows that are already there. Migrations and seeding are not
run when the server starts.

Neon does not provide the shadow database `prisma migrate dev` expects, so
the initial migration was created with `prisma migrate diff` and applied with
`npm run db:migrate:deploy`. Use that same deploy command to apply later
migrations on this database. Use `db:migrate:dev` only where a shadow
database is available.

### Scans

`scans` stores one row per scan attempt (`resources` 1—N `scans`). A scan's
status lives only on the scan row. Resource list and detail responses expose
`scanStatus` from the newest scan (or `null` if none) and `lastScannedAt` from
`resources.last_scanned_at` (completion time of the latest successful scan).

- Statuses: `PENDING`, `IN_PROGRESS`, `SUCCEEDED`, `FAILED`.
- Transitions (`src/modules/scans/scans.lifecycle.ts`): `PENDING → IN_PROGRESS`,
  `IN_PROGRESS → SUCCEEDED`, `IN_PROGRESS → FAILED`. `SUCCEEDED` and `FAILED`
  are terminal. A retry creates a new scan row.
- At most one active scan per resource is enforced by the partial unique
  index `scans_one_active_per_resource_key` (`WHERE status IN ('PENDING',
'IN_PROGRESS')`). Concurrent inserts are resolved by PostgreSQL: one wins
  and the rest fail with a unique violation (Prisma `P2002`).
- History is served by `scans_resource_id_created_at_idx`
  (`resource_id, created_at DESC`).
- `resources.scan_revision` orders a resource's scan state. Every scan
  change (creation, claim, success, failure, recovery) increments it in the
  same statement or transaction as the scan write, so it is monotonic per
  resource, survives restarts and is never reused across scans. Resource
  responses and `scan.updated` events include it as `scanRevision`. Resource
  reads run in a `REPEATABLE READ` transaction because the latest scan status
  is loaded by a separate statement, so `scanStatus`, `openIssues`,
  `lastScannedAt` and `scanRevision` always come from one snapshot.

Prisma cannot declare partial indexes, so that index exists only in
`prisma/migrations/*_add_scans/migration.sql`, not in `schema.prisma`.
Migrations replay that SQL, and `prisma migrate diff` against the live
database reports no drift, so generated migrations will not drop it. Never
create a migration with `db push`, and review generated SQL for `DROP INDEX
"scans_one_active_per_resource_key"` before applying it.

`npm test` does not connect to the database. The test setup replaces both
connection URLs with a local placeholder before the application loads, and
route tests stub repositories.

### Scan HTTP API

`POST /api/v1/scans`

```json
{
  "resourceIds": ["resource-1", "resource-2", "resource-3"]
}
```

Rules: at least one id, at most 100 ids, empty strings rejected, duplicates
removed while preserving first-seen order. Missing resources and resources
that already have a `PENDING` or `IN_PROGRESS` scan are skipped with
`RESOURCE_NOT_FOUND` or `SCAN_ALREADY_ACTIVE`. Eligible resources get a
`PENDING` scan row. Concurrent inserts rely on
`scans_one_active_per_resource_key`; a `P2002` for one id is treated as
`SCAN_ALREADY_ACTIVE` and does not fail the rest of the batch.

Each accepted entry carries the same snapshot as the `scan.updated` event
published for that scan (`openIssues`, `lastScannedAt`, `scanRevision`,
`updatedAt`), so a client can apply it directly without waiting for the SSE
event, which matters if the event stream happens to be disconnected at that
moment.

`202` example:

```json
{
  "accepted": [
    {
      "resourceId": "resource-1",
      "scanId": "scan-101",
      "status": "PENDING",
      "openIssues": 4,
      "lastScannedAt": "2026-01-01T00:00:00.000Z",
      "scanRevision": 7,
      "updatedAt": "2026-01-01T00:05:00.000Z"
    },
    {
      "resourceId": "resource-3",
      "scanId": "scan-102",
      "status": "PENDING",
      "openIssues": 0,
      "lastScannedAt": null,
      "scanRevision": 1,
      "updatedAt": "2026-01-01T00:05:00.000Z"
    }
  ],
  "skipped": [{ "resourceId": "resource-2", "reason": "SCAN_ALREADY_ACTIVE" }]
}
```

If `accepted` is empty, the same body is returned with `409 Conflict`.

`GET /api/v1/scans/:id` → `{ "data": scan }`. `GET /api/v1/resources/:id/scans`
→ `{ "data": [scan, ...] }` newest first. Scan objects include `id`,
`resourceId`, `status`, `createdAt`, `startedAt`, `completedAt`,
`issuesFound`, and `failureReason`. The API only accepts and persists scans;
the background runner below executes them.

### Background scan runner

An in-process, event-driven runner executes `PENDING` scans. PostgreSQL is the
source of truth for pending work; there is no polling, periodic timer, or
external queue, so an idle server issues no scan queries and Neon can scale to
zero.

The runner wakes up only when:

1. the server starts (picks up `PENDING` scans persisted earlier),
2. `POST /api/v1/scans` persists at least one scan (the service emits an
   internal event after the insert; the HTTP response does not wait for it),
3. a running scan finishes and a free slot may have pending work waiting.

Execution flow:

1. A scheduling cycle claims up to `maxConcurrentScans - active` scans with a
   single statement: `UPDATE scans SET status = 'IN_PROGRESS', started_at = NOW()
WHERE id IN (SELECT ... WHERE status = 'PENDING' ORDER BY created_at
LIMIT n FOR UPDATE SKIP LOCKED) RETURNING ...`. Selection (oldest first) and
   the `PENDING → IN_PROGRESS` transition are atomic, so a scan cannot be
   claimed twice.
2. Each claimed scan runs independently on timers (`scans.simulator.ts`), so
   the event loop is never blocked. Duration is 5–15 s, 15% of scans fail, and
   successful scans find 0–10 issues.
3. On success one transaction sets the scan to `SUCCEEDED` (`completed_at`,
   `issues_found`) and updates the resource's `open_issues` and
   `last_scanned_at`. On a simulated failure the scan becomes `FAILED` with a
   `failure_reason` and the resource keeps its previous results. Failed scans
   are never retried automatically.
4. Completion updates are conditional on `status = 'IN_PROGRESS'`, so an
   invalid transition is rejected instead of overwriting state.

Scheduling safety: only one scheduling cycle runs at a time; a notification
that arrives during a cycle sets a flag that re-runs the cycle, so wake-ups are
not lost. A `mayHavePending` flag lets the runner skip the claim query when
the previous claim returned fewer scans than the free capacity and nothing has
been created since.

Errors: simulated failures are ordinary outcomes. Database errors are retried
up to 3 attempts with exponential backoff (500 ms, then 1 s). An unexpected
error while running a scan marks it `FAILED` with a generic reason. If a
completion cannot be saved the scan stays `IN_PROGRESS` and the error is
logged. If claiming fails after retries the runner waits for the next trigger.

Configuration lives in `src/modules/scans/scans.config.ts`; the concurrency
limit can be changed with `SCAN_MAX_CONCURRENCY` (default `5`, range 1–50).

Shutdown: on `SIGTERM`/`SIGINT` the runner stops claiming, and the server waits
for active scans together with the HTTP server, bounded by the existing 10 s
shutdown timeout. The database stays connected until active scans have written
their results. Scans still running when the timeout fires stay `IN_PROGRESS`
and are handled by startup recovery. A claim query that is already in flight
when the signal arrives may still return scans; those run to completion like any
other active scan.

### Real-time scan updates (SSE)

`GET /api/v1/events` is a Server-Sent Events stream (native Node/Express, no
dependency). It sends `Content-Type: text/event-stream`, `Cache-Control:
no-cache, no-transform` (which also makes the `compression` middleware skip the
stream), `Connection: keep-alive` and `X-Accel-Buffering: no`, and the existing
CORS configuration applies. The first frame is `retry: 3000`, which sets the
browser's reconnect delay.

Event contract (`event: scan.updated`, JSON `data`):

```
{
  "scanId": "uuid",
  "resourceId": "r-001",
  "status": "PENDING" | "IN_PROGRESS" | "SUCCEEDED" | "FAILED",
  "openIssues": 3,
  "lastScannedAt": "2026-01-01T00:00:10.000Z" | null,
  "scanRevision": 7,
  "updatedAt": "2026-01-01T00:00:10.000Z"
}
```

`openIssues` and `lastScannedAt` are the resource's current values after the
change, so a `FAILED` event carries the previous successful results.
`scanRevision` is the resource's revision after the change; clients compare it
with the `scanRevision` of REST resources to keep the newer state.
`updatedAt` is the persisted timestamp of the scan change (`created_at`,
`started_at` or `completed_at`).

Where events come from (one per persisted lifecycle change, published only
after the write has resolved, never for a failed write):

- `PENDING`: `createPendingScan` inserts the scan and increments the revision
  in one transaction and returns the resource values from that transaction.
- `IN_PROGRESS`: the claim statement is a CTE that also increments the claimed
  resources' revisions, so the rows it returns carry `open_issues`,
  `last_scanned_at` and `scan_revision`.
- `SUCCEEDED`: built from the values written in the same transaction.
- `FAILED`: a CTE updates the scan, increments the revision and returns the
  resource values.

No query exists only for broadcasting. The runner and simulator know nothing
about SSE: `scans.publisher.ts` wraps the repository functions at the wiring
point, and `events.service.ts` subscribes to the internal `scan-updated`
emitter and calls `hub.broadcast`. A listener that throws is logged and does
not affect other listeners or the scan.

Hub behavior (`events.hub.ts`): clients are kept in a set and removed on
`close`. A broadcast serializes the frame once and writes it to each client; a
client whose write throws, or whose socket buffer exceeds 1 MiB, is destroyed
and removed, so a slow or broken client cannot delay scans or other clients. A
30 s heartbeat comment (`: heartbeat`) keeps proxies from closing idle
connections; the timer only runs while clients are connected, is `unref`'d and
never touches the database. Events are not stored or replayed.

Shutdown: after the scan runner has drained (so final results are broadcast),
`eventHub.closeAll()` ends every stream so `server.close()` is not held open by
SSE connections, inside the existing 10 s shutdown timeout.

Limitations: single instance only (the hub and the emitter are in-process);
events have no global id, sequence number or replay (`scanRevision` only orders
one resource's state), so a client that was disconnected must refetch; the endpoint is unauthenticated like the rest of the API.

### Scan recovery

A crash, `SIGKILL`, or forced shutdown can leave scans `IN_PROGRESS` in the
database with nothing executing them. Because the unique index allows one
active scan per resource, such a scan would block the resource forever.

Startup order (`src/lifecycle/startup.ts`):

1. `recoverInterruptedScans()` runs one bulk statement:
   `UPDATE scans SET status = 'FAILED', completed_at = NOW(), failure_reason =
'Scan interrupted by a server restart' WHERE status = 'IN_PROGRESS'`, with a
   CTE that increments `scan_revision` of the affected resources.
2. Only after it succeeds does the server start listening, so no scan can be
   initiated before recovery is done.
3. Then the runner starts and processes `PENDING` scans through its normal
   event-driven flow.

Recovery only touches `IN_PROGRESS` scans. `PENDING`, `SUCCEEDED` and `FAILED`
scans are unchanged, and only `scan_revision` changes on resources, so
`open_issues` and `last_scanned_at` keep the results of the last successful
scan. Interrupted
scans are not retried or resumed; the resource can simply be scanned again with
`POST /api/v1/scans`. The recovered count is logged at startup
(`"Interrupted scan recovery finished"`). If recovery fails, the error is
logged and the process exits with code 1 instead of serving requests.

Limitations: the runner assumes a single server instance, because recovery fails
every `IN_PROGRESS` scan and cannot tell another live instance's scans from
orphaned ones. There is no periodic sweep, so a scan that is stuck `IN_PROGRESS`
without a restart (for example a completion write that kept failing) is only
recovered on the next startup. Recovery performs a single attempt without retries.

## Testing

Tests use Vitest + Supertest against the `createApp()` factory directly (no
network sockets, no running server required). Run `npm test`.

Runner tests inject fake claim/complete functions and a manually resolved
simulation, so they need no database, real delays, or randomness.

SSE tests cover the hub with fake clients (registration, cleanup on close,
heartbeat only while clients exist, slow and failing clients dropped without
affecting others, `closeAll`), the publisher (an event only after the write
resolves, none on failure), the persistence snapshots, and an integration test
that opens `GET /api/v1/events` on a real socket (headers, no compression, fan-out,
disconnect cleanup).

Recovery tests mock the Prisma client and assert the exact bulk statement (only
`IN_PROGRESS` rows, only `status`/`completed_at`/`failure_reason` on scans and
`scan_revision` on resources). Persistence and resource repository tests assert
that every scan write increments the revision in the same statement or
transaction and that resource reads use one repeatable-read snapshot. The startup test asserts that recovery finishes before the server
listens and before the runner starts, and that a recovery failure prevents both.

## What's intentionally not here yet

Per the current project stage, this backend deliberately does **not**
include:

- Authentication/authorization.

Feature modules follow `routes → controllers → services → repositories`.
Infrastructure (config, logging, errors, middleware) stays outside those
modules.
