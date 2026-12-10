# Taskflow

Taskflow is a real-time, multi-workspace task board built with React, Express, Socket.IO, and MongoDB. Boards are tenant-scoped and every API and board socket subscription checks workspace membership.

## Run locally

Requirements: Node.js 20.19+ and MongoDB 7+.

1. Copy `backend/.env.example` to `backend/.env`. Set `MONGODB_URI` and replace `JWT_SECRET` with a long, random secret.
2. In one terminal:

   ```sh
   cd backend
   npm install
   npm run dev
   ```

3. In a second terminal:

   ```sh
   cd frontend
   npm install
   npm run dev
   ```

Open the Vite URL (normally `http://localhost:5173`), create an account, and a private workspace and starter board are created for you. Set `CLIENT_ORIGIN` if the UI is hosted on another origin. Set frontend `VITE_API_URL` to the API origin when frontend and backend are deployed separately. MongoDB data persists across server restarts.

## Implemented

- Email/password sign-up and sign-in; passwords are stored as bcrypt hashes and API sessions use signed JWTs.
- Workspace creation, expiring email-bound or link invitations, member listing, role changes, and removal. Removing a member disconnects their sockets immediately.
- Owner, Admin, Member, and Viewer authorization for workspace and board operations.
- Multiple boards, editable/reorderable lists, card create/edit/archive/restore, comments, labels, assignees, due dates, priorities, and checklists.
- Socket.IO board updates, presence, card-editing indicators, and persistent workspace chat with member-only history and live message delivery.
- MongoDB optimistic concurrency on a board document. Concurrent updates are retried against the latest revision; card edits based on stale card revisions receive a conflict response rather than silently replacing another edit. Reorder operations are serialized and assigned unique positions.
- Local offline operation queue in browser storage. Queued operations replay in order after reconnect; failed conflicts are shown to the user and the canonical board is reloaded.
- Board activity feed and undo for the user's most recent card action when another user has not changed that card.
- Card text, assignee, priority, and due-date filtering; in-app toasts for assignment, @mention, and due-within-24-hour notifications.
- Responsive board layout and explicit loading, connection, and error states.

## Automated tests

The backend tests use `mongodb-memory-server` and need network access the first time to download a MongoDB test binary.

```sh
cd backend
npm test
```

Tests cover all four workspace roles and cross-workspace isolation, conflicting simultaneous edits to the same card, concurrent moves into the same list, a persisted offline queue replayed after reconnect, and undo.

Run the 50-user load test:

```sh
cd backend
npm run load-test
```

It creates 50 distinct users, invites them to one workspace, concurrently creates and moves cards, then fetches the final board as every user and checks that all board snapshots and card positions match.

## Load-test result

Most recent local run: **PASS** — 50 distinct users made concurrent card changes; all 50 final snapshots matched and card positions were unique. Elapsed time: approximately 34 seconds on the local in-memory MongoDB instance. This is a functional convergence check, not a production-capacity benchmark.

## Deployment and demo accounts

This repository is not deployed and does not contain public demo credentials. Public hosting and role-specific demo accounts require deployment/database configuration and credentials from the project owner. Do not expose a production `JWT_SECRET` or database URI in the frontend.

## Deploy the frontend on Vercel

The React frontend can be deployed on Vercel while the Express API and MongoDB are hosted separately.

1. Import the repository into Vercel.
2. Set the project root directory to `frontend`.
3. Use the following build settings:

   - Framework preset: `Vite`
   - Build command: `npm run build`
   - Output directory: `dist`

4. Add the frontend environment variable:

   ```text
   VITE_API_URL=https://your-api-host.example
   ```

5. Configure the backend with:

   ```text
   CLIENT_ORIGIN=https://your-vercel-project.vercel.app
   MONGODB_URI=your-production-mongodb-uri
   JWT_SECRET=your-long-random-secret
   ```

6. Redeploy the frontend after changing `VITE_API_URL`.

The backend is not deployed by the frontend build. It must be deployed to a Node.js host that supports long-running Express and Socket.IO servers. The API origin must allow the Vercel domain through `CLIENT_ORIGIN`, and the production MongoDB database must allow connections from the backend host.

