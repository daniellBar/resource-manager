# Cloud Resource Manager

This folder currently holds two **independent** applications. Each one has
its own `package.json`, lockfile, `.nvmrc`, `.gitignore`, and README, and
can be moved into its own git repository later without depending on this
parent folder.

```
.
├── client/   React + Vite + TypeScript frontend
└── server/   Node.js + Express + TypeScript backend
```

They are not wired to each other yet (no network calls between them). See
each app's README for setup and scripts:

- [`client/README.md`](./client/README.md)
- [`server/README.md`](./server/README.md)

## Node.js

Both apps use **Node.js 20**, recorded in `client/.nvmrc` and
`server/.nvmrc` (and in this folder's `.nvmrc` while they sit together).

From the app you want to run:

```bash
cd client   # or server
nvm use     # Node 20 for this terminal only
npm install
npm run dev
```

`nvm use` does not change your global nvm default. A new terminal, and any
other project, still starts on that default until you run `nvm use` there.

## Ports

- Frontend: http://localhost:3000
- Backend: http://localhost:4000 (`cp .env.example .env` inside `server/` first)

## Current stage

The frontend reads resources from the backend. The backend stores resources
in PostgreSQL.
