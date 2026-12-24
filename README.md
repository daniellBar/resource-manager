# Cloud Resource Manager

A full-stack cloud resource management dashboard for browsing cloud resources, running simulated security scans, and monitoring scan results in real time.

The project focuses on frontend architecture, asynchronous operations, real-time communication, and data consistency across the client and server.

**[Live Demo](https://resource-manager-kc3f.onrender.com/)**

![Cloud Resource Manager dashboard](./docs/images/dashboard.png)

## Features

- Browse a simulated cloud resource inventory across AWS, Azure, and GCP.
- Server-side search, filtering, and pagination.
- Reusable table components with resizable columns and persistent column widths.
- Resource selection across multiple pages.
- URL-based filters and pagination.
- Individual and bulk simulated security scans with real-time status updates.
- Partial acceptance of bulk operations with user feedback.

## Tech Stack

| Frontend | Backend | Infrastructure |
| --- | --- | --- |
| React | Node.js | Render |
| TypeScript | Express | Neon |
| TanStack Query | PostgreSQL | GitHub |
| Vite | Prisma | |
| Tailwind CSS | Server-Sent Events | |
| Zod | Zod | |

## Technical Highlights

### Real-Time Communication

A shared Server-Sent Events (SSE) connection delivers scan lifecycle updates from the server to the client. Connection management includes automatic reconnection, exponential backoff, and recovery when the browser comes back online.

### Cache Synchronization

Incoming events update the relevant TanStack Query caches directly, including paginated resource lists and resource lookups, without unnecessary API requests.

Cache updates preserve unchanged object references and existing query freshness metadata.

### Race Condition Handling

A monotonically increasing revision per resource prevents outdated REST responses or SSE events from overwriting newer scan state.

The revision is updated atomically with scan lifecycle changes in PostgreSQL.

### Disconnection Recovery

Resource queries are revalidated when the SSE connection is established or restored, recovering updates missed during disconnection.

Scan initiation responses also carry the updated resource scan state, allowing the UI to reflect accepted scans even when the event stream is unavailable.

### Asynchronous Background Processing

An event-driven background runner processes scans with configurable concurrency, without periodic database polling.

Scan initiation supports partial acceptance, while PostgreSQL constraints prevent multiple active scans for the same resource, including concurrent requests.

### Reliability and Data Consistency

Database transactions ensure consistent scan results and resource state. Graceful shutdown and startup recovery handle interrupted scans while preserving previously completed results.

## Architecture

```mermaid
flowchart LR
    Client["React / TypeScript"]
    Server["Node.js / Express"]
    Runner["Background Scan Runner"]
    DB[("PostgreSQL")]

    Client -->|REST API| Server
    Server -->|SSE| Client
    Server --> Runner
    Server -->|Prisma| DB
    Runner -->|Prisma| DB
```

The frontend follows a feature-based architecture, while the backend is structured as a modular monolith with separate routing, controller, service, and repository layers.

Both applications are maintained in a single repository and deployed independently.

## Repository Structure

```
.
├── client/    React + TypeScript frontend
├── server/    Node.js + TypeScript backend
└── README.md
```

## Local Development

### Prerequisites

- Node.js (see `.nvmrc`)
- npm
- PostgreSQL database

### Server

```bash
cd server
nvm use
npm ci
cp .env.example .env
```

Configure `DATABASE_URL` and `DIRECT_URL` in `.env`, then run:

```bash
npm run db:generate
npm run db:migrate:deploy
npm run db:seed
npm run dev
```

The API runs at `http://localhost:4000`.

### Client

In a separate terminal:

```bash
cd client
nvm use
npm ci
cp .env.example .env
npm run dev
```

Set `VITE_API_BASE_URL` to `http://localhost:4000` in the client's `.env` file.

The application runs at `http://localhost:3000`.

## Deployment

- **Frontend:** Render Static Site
- **Backend:** Render Web Service
- **Database:** Neon PostgreSQL

The client and server are deployed independently from the same GitHub repository.

## Project Scope

This project uses simulated cloud resources and security scans. It does not connect to real cloud infrastructure.

The backend is designed for a single server instance, and the public demo does not require authentication.

## AI-Assisted Development

Cursor was used throughout development for planning and implementation. Generated code was reviewed and refined with an emphasis on architecture, maintainability, type safety, and established engineering practices.

## Additional Documentation

- [Frontend documentation](./client/README.md)
- [Backend documentation](./server/README.md)
