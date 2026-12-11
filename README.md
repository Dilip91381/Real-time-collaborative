# Taskflow

Taskflow is a real-time collaborative task board built with React, Express, Socket.IO, and MongoDB. It supports workspace roles, optimistic concurrency, offline replay, activity history, notifications, and responsive board workflows.

## Folder structure

```text
Real time collaborative/
├── backend/
│   ├── lib/                 # Auth, errors, realtime helpers
│   ├── middleware/          # Authentication and role checks
│   ├── models/              # MongoDB schemas
│   ├── routes/              # REST API routes
│   ├── scripts/             # Demo seed and load test
│   ├── services/            # Board mutation and conflict logic
│   ├── test/                # Automated tests
│   ├── app.js               # Express application
│   ├── server.js            # MongoDB and HTTP startup
│   └── socket.js            # Socket.IO authentication and presence
├── frontend/
│   ├── public/              # Static assets
│   └── src/
│       ├── api/             # API client
│       ├── components/      # UI components
│       ├── data/            # Local demo data
│       ├── App.jsx          # Application workflows
│       ├── App.css          # Shared styles
│       └── board.css        # Board and responsive styles
└── README.md
```

## Architecture and data flow

```mermaid
flowchart LR
  U[User browser] --> F[React frontend]
  F -->|REST JSON| A[Express API]
  F <-->|Socket.IO| S[Socket.IO server]
  A --> M[(MongoDB)]
  S --> M
  A -->|Optimistic updates| M
  M -->|Board revision| A
  A -->|Board update event| S
  S -->|Presence and live updates| F
  F -->|Offline queue| L[(Local storage)]
  L -->|Replay on reconnect| A
```

Every mutation uses a board revision and, for card edits, a card revision. MongoDB performs an atomic compare-and-set update. A stale request receives HTTP 409, so no update is silently lost. Socket.IO broadcasts the resulting board to users viewing it.

## Local setup

Requirements:

- Node.js 20.19 or newer
- MongoDB 7 or newer
- Two terminals

1. Create the backend environment file:

   ```powershell
   Copy-Item backend/.env.example backend/.env
   ```

2. Set long random `JWT_SECRET` and `API_KEY` values, the MongoDB URI, and the frontend origin in `backend/.env`. Keep `API_KEY` server-side; send it as `X-API-Key` only to `/api/internal/*`.

3. Install and start the API:

   ```powershell
   cd backend
   npm install
   npm run dev
   ```

4. In another terminal, install and start the frontend:

   ```powershell
   cd frontend
   npm install
   npm run dev
   ```

5. Open the Vite URL shown in the terminal.

## Demo accounts

Create the demo workspace and accounts:

```powershell
cd backend
npm run seed-demo
```

Every demo account uses password `TaskflowDemo!2026`:

| Role | Email |
| --- | --- |
| Owner | `owner@taskflow.demo` |
| Admin | `admin@taskflow.demo` |
| Member | `member@taskflow.demo` |
| Viewer | `viewer@taskflow.demo` |

## Implementation steps

1. Configure MongoDB, environment variables, and secure password hashing.
2. Create User, Workspace, Invitation, Board, Activity, Notification, and OfflineOperation models.
3. Add JWT authentication, workspace membership loading, and role hierarchy checks.
4. Implement workspace creation, invitations, member management, and role enforcement.
5. Implement board, list, card, comment, checklist, archive, restore, and delete operations.
6. Use atomic revision checks to prevent lost concurrent updates and deterministic card ordering.
7. Add Socket.IO authentication, workspace/board rooms, presence, editing indicators, and broadcasts.
8. Store failed or offline mutations locally and replay them through the idempotent offline endpoint.
9. Record activity snapshots and allow users to undo only their own unchanged action.
10. Add assignment, mention, and due-soon notifications.
11. Build the responsive React board, filters, dialogs, notifications, activity panel, and offline status.
12. Add permission, concurrency, and offline replay tests.
13. Run the shared-board load test and record the result.
14. Deploy the frontend and backend, configure HTTPS, CORS, MongoDB, and environment secrets.

## API behavior

- `GET /api/health` checks that the API is available.
- `/api/auth/*` handles signup, login, logout, and session loading.
- `/api/workspaces/*` handles workspaces, invitations, and members.
- `/api/boards/*` handles boards, lists, cards, comments, checklist, activity, and undo.
- `/api/offline/replay` applies queued operations idempotently.
- `/api/notifications/*` returns notifications and marks them read.

All mutation routes require authentication. Member-level mutations reject Viewer roles. Workspace member management requires Admin or Owner; owner changes are prohibited.

## Tests and quality checks

```powershell
cd backend
npm test

cd ../frontend
npm run lint
npm run build
```

The backend tests cover role permissions, concurrent card edits, concurrent card moves, and idempotent offline replay.

## 50-user load test

Start MongoDB and the API, then run:

```powershell
cd backend
npm run load-test
```

The script creates one workspace and board, adds 50 users to it, makes concurrent edits to the same card with retry-on-conflict, then compares every user's final board snapshot. It exits unsuccessfully if any request fails or any snapshot differs.

Measured on the local development environment:

```json
{
  "users": 50,
  "completed": 50,
  "failures": 0,
  "divergentSnapshots": 0,
  "elapsedMs": 4770,
  "averageMs": 3124
}
```

## Deployment

1. Deploy MongoDB on a managed service or a secured server.
2. Deploy the backend as a Node.js service with `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET`, `CLIENT_ORIGIN`, and `PORT`.
3. Build the frontend with `npm run build`.
4. Host `frontend/dist` on a static host or CDN.
5. Set `VITE_API_URL` to the public backend origin before building.
6. Configure HTTPS and allow the frontend origin in CORS and Socket.IO.
7. Run `npm run seed-demo` once for public demo accounts.
8. Verify `/api/health`, login, realtime updates, and offline recovery in the deployed application.

## AI disclosure

AI-assisted tools were used for implementation, code review, test generation, documentation, and debugging. Core synchronization and authorization logic was implemented and validated in this repository rather than delegated to a hosted realtime sync product.
