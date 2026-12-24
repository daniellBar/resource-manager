# Cloud Resource Manager — Client

React and TypeScript frontend for browsing cloud resources, initiating simulated security scans, and monitoring scan results in real time.

## Tech Stack

- React
- TypeScript
- Vite
- TanStack Query
- Tailwind CSS
- Zod
- Server-Sent Events (native EventSource)

## Getting Started

### Requirements

- Node.js (see `.nvmrc`)
- npm
- Running backend API

```bash
nvm use
npm ci
cp .env.example .env
```

Configure the API base URL in `.env`:

```env
VITE_API_BASE_URL=http://localhost:4000
```

Start the development server:

```bash
npm run dev
```

The application runs at `http://localhost:3000`.

See the [server documentation](../server/README.md) for backend setup.

## Architecture

The application follows a feature-based architecture, grouping related components, hooks, API functions, schemas, and types by domain.

Shared infrastructure and reusable UI components are kept separate from feature-specific business logic.

The application uses client-side rendering and is deployed as a static site. All persistent resource and scan data is managed by the backend.

## Resource Table

The resource table supports:

- Server-side search, filtering, and pagination.
- Filtering by cloud provider, environment, and criticality.
- Resource selection across multiple pages.
- Resizable columns with widths persisted in localStorage.
- Individual and bulk scan initiation.
- Real-time scan status and result updates.

Filters and pagination are stored in the URL, making the current view shareable and preserving it across page refreshes.

Resource selection is maintained independently of the currently displayed page. Resource lookups by ID provide the information needed to determine scan eligibility for selections spanning multiple pages.

## Server State Management

TanStack Query manages server state, including paginated resource lists and resource lookups.

Query keys represent request parameters, allowing different combinations of filters and pagination to be cached independently.

Zod provides runtime validation at API boundaries, ensuring that external data conforms to the expected schemas before being used by the application.

## Scan Initiation

Selected resources are checked for scan eligibility before initiating a scan. Resources with a `PENDING` or `IN_PROGRESS` scan are excluded.

The loading state of the scan button represents the initiation request rather than the entire scan lifecycle. Once accepted, scans execute asynchronously on the server.

The UI handles full acceptance, partial acceptance, rejected operations, and request failures through toast notifications.

The mutation response contains updated scan snapshots, allowing accepted scans to appear as queued immediately, even when the SSE connection is unavailable.

## Real-Time Communication

### Connection Management

A shared EventSource connection receives `scan.updated` events from the backend.

The connection is managed through a reusable event stream abstraction that supports:

- Event-specific subscriptions and unsubscription.
- Reference-counted connection lifecycle.
- Deferred cleanup to accommodate React Strict Mode.
- Native EventSource reconnection for temporary connection failures.
- Exponential backoff for connections that close permanently.
- Immediate reconnection attempts when network connectivity returns or the tab becomes visible.

Only one SSE connection is maintained per application instance.

### Event Handling

The `useScanEvents` hook is mounted at the application layout level.

Incoming event payloads are validated with Zod before being passed to the cache synchronization layer. Invalid payloads are ignored.

The hook does not maintain React state, avoiding unnecessary rendering at the application layout level.

## Cache Synchronization

Scan updates are applied directly to the relevant TanStack Query caches rather than triggering a new API request for every event.

The cache synchronization layer updates scan-related fields:

- `scanStatus`
- `openIssues`
- `lastScannedAt`
- `scanRevision`

Updates are applied to cached resource lists and resource lookups.

The implementation preserves unchanged object references, avoids inserting resources into unrelated cached lists, and skips cache writes when the incoming update does not change the cached data.

Skipping unnecessary writes also preserves existing query freshness and invalidation metadata.

Direct cache patching is safe because resource filtering and ordering do not depend on scan-related fields.

## Race Condition Handling

REST requests and SSE events can arrive in a different order from the underlying database changes.

For example, a resource request may be initiated before a scan completes, but its response may arrive after the corresponding SSE event.

Without reconciliation, the older REST response could overwrite the newer scan state.

Each resource therefore includes a monotonically increasing `scanRevision`, maintained by the backend.

The client tracks the latest known scan state per resource and uses TanStack Query's `structuralSharing` mechanism to reconcile incoming REST responses against that state.

Older scan snapshots cannot overwrite newer ones, regardless of whether they arrive through REST, SSE, or scan initiation responses.

## Disconnection Recovery

SSE events are not persisted or replayed by the backend.

Whenever the connection is established or restored, resource queries are invalidated to reconcile the client cache with the latest server state.

Revision-based reconciliation also protects these requests from race conditions with incoming SSE events.

This allows the application to recover missed updates without requiring a page refresh or continuous polling.

## Scan Status and Results

The latest scan status and the latest successful scan results represent different information.

A failed scan updates the scan status but preserves the issue count and timestamp of the previous successful scan.

The UI reflects this distinction rather than treating a failed scan as a replacement for previously collected results.

## Deployment

The application is built with Vite and deployed as a Render Static Site.

```bash
npm ci
npm run build
```

The generated `dist/` directory contains the production assets.

`VITE_API_BASE_URL` is configured at build time. Changes to this environment variable require a new build and deployment.

## Additional Documentation

- [Project overview](../README.md)
- [Backend documentation](../server/README.md)