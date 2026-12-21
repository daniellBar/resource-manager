# Cloud Resource Manager

This directory is a standalone application. It has its own `package.json`,
lockfile, `.nvmrc`, and `.gitignore`, and does not depend on a parent
repository.

## Requirements

Node.js 20 (see `.nvmrc` in this directory). `nvm use` selects that version
for the current terminal only and does not change your global nvm default.

## Getting Started

```bash
nvm use
npm install
cp .env.example .env   # set VITE_API_BASE_URL to the API server
npm run dev            # http://localhost:3000
```

## Key Features

- Browse cloud resources with search and filtering by provider, environment, and criticality.
- Start security scans for the selected resources and see each resource's scan status and last successful scan in the table.
- Persistent filters and resizable table columns, with column widths saved in localStorage.

## Implementation Notes

The project follows a feature-based folder structure, keeping related components, hooks, API functions, and types together.

Resource lists and lookups are loaded from the API with React Query. The API base URL comes from `VITE_API_BASE_URL`. Filters and pagination stay in the page URL.

Scans:

- `Start scan` sends the selected resources that do not already have a `PENDING` or `IN_PROGRESS` scan to `POST /api/v1/scans`. Eligibility is derived from the resources' `scanStatus`, including selections that span several pages, and the button shows how many resources will be scanned.
- The button's loading state covers only the initiation request. Scans run in the background on the server, and the table follows them in real time through Server-Sent Events (see below).
- Initiation results are reported with toast notifications: full acceptance, partial acceptance (with the skipped count and reasons), no accepted scans (HTTP 409 from the API) and request failures.
- `Last scanned` shows the last successful scan, independent of the status of the latest attempt.

Real-time updates (SSE):

- One `EventSource` per app (`shared/realtime/eventStream.ts`) connects to `${VITE_API_BASE_URL}/api/v1/events`. It is shared and reference-counted: subscribers register handlers, the connection opens with the first one and closes after the last one leaves, with the teardown deferred by a tick so React Strict Mode's mount, unmount, mount does not open a second connection. Temporary drops are left to the browser's built-in `EventSource` reconnection. When the browser closes the connection for good (e.g. a 5xx from a restart or proxy), a capped exponential backoff (1s up to 30s) reopens it and keeps retrying indefinitely as long as there is a subscriber, so a visible, online tab recovers without a page refresh. The network coming back online or the tab becoming visible cancels any pending backoff wait and retries immediately.
- `useScanEvents` (mounted once in `PageLayout`) validates each `scan.updated` payload with Zod and ignores malformed ones. It does not render anything and holds no state, so events cause no re-renders on their own.
- Cache sync (`entities/resource/cache/applyScanUpdateToCache.ts`): the event's `scanStatus`, `openIssues` and `lastScannedAt` are patched immutably into every cached resource list and by-IDs query. Other fields, `total` and untouched rows keep their references, resources that are not cached are never inserted, and an update that changes nothing returns the same cached object. Nothing is invalidated per event. The resource queries are never filtered or sorted by scan fields, so local patching is always safe.
- Revision reconciliation (`entities/resource/cache/scanStateReconciliation.ts`): the latest scan state seen for each resource is remembered per `QueryClient` and re-applied through `structuralSharing` whenever a REST response is committed, so a response that was already in flight when an event arrived cannot overwrite it with older data.
- Reconciliation on (re)connect: every time the stream opens (first connection and each reconnection) the resource queries are invalidated once, because events missed while disconnected are not replayed. The same revision reconciliation protects this refetch from events that arrive while it is in flight.
- Starting a scan, eligibility, toasts and selection are unchanged. The accepted scans in the mutation response carry the same snapshot as their `scan.updated` event and are applied through the same cache sync and revision reconciliation, so a scan started while the SSE connection is down still shows as queued immediately. Nothing is invalidated on the mutation response.

Additional implementation details:

- Zod for runtime validation of data coming from the API.
- Tailwind CSS for styling, with reusable UI components.

## AI Usage

I used Cursor throughout the development process, starting in Plan Mode to define the project structure, implementation approach, styling, and reusable UI components.

I chose a feature-based architecture and Tailwind CSS over MUI, as the project didn't require a full component library. Cursor helped generate the initial project structure, shared UI components, and feature implementations.

I reviewed and refined the generated code throughout development to align it with my preferred patterns and practices, including extracting logic into custom hooks, improving component modularity, adjusting naming and structure, and removing unnecessary effects or callbacks.

## What I'd Do Next

- **Resource Details:** Add a dedicated page with full resource information.
- **Scan Progress:** Add scan status filters and sorting (which would make local cache patching unsafe and need invalidation).
- **User Feedback:** Use the toast notifications for the remaining operations and add further reusable UI components as needed.
