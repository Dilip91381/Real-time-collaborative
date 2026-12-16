# Taskflow

Taskflow is a collaborative task board for teams. It is built with React, Express, Socket.IO, and MongoDB, and includes live board updates, workspace roles, offline operation replay, notifications, and activity history.

## Features

- Real-time card and board updates
- Workspaces, invitations, and team member roles
- Kanban lists, cards, comments, checklists, and assignments
- Concurrent edit protection with revision checks
- Offline changes queued locally and replayed after reconnection
- Activity history and user undo actions
- Due-date and mention notifications
- Responsive desktop and mobile layouts

## Project structure

```text
backend/
  app.js              Express application setup
  server.js           MongoDB and HTTP server startup
  socket.js           Real-time Socket.IO setup
  lib/                Authentication, errors, and realtime helpers
  middleware/         API authentication and authorization
  models/             MongoDB schemas
  routes/             REST API endpoints
  services/           Board and mutation logic
  scripts/            Demo data and load testing

frontend/
  src/
    api/              Frontend API client
    components/       React interface components
    data/             Local demo data
    App.jsx           Main application workflows
```

## Requirements

- Node.js 20.19 or newer
- MongoDB 7 or newer
- npm

## Run locally

The backend and frontend run in separate terminals.

### 1. Configure the backend

Create the environment file:

```powers
Copy-Item backend/.env.example backend/.env
```

Open `backend/.env` and set:

- `MONGODB_URI` - Your MongoDB connection string
- `JWT_SECRET` - A long, random secret
- `API_KEY` - A separate server-only API key
- `CLIENT_ORIGIN` - Usually `http://localhost:5173`

Example for a local MongoDB instance:

```env
PORT=5000
CLIENT_ORIGIN=http://localhost:5173
MONGODB_URI=mongodb://127.0.0.1:27017/taskflow
JWT_SECRET=replace-with-a-long-random-secret
API_KEY=replace-with-a-long-random-api-key
JWT_EXPIRES_IN=7d
NODE_ENV=development
```

### 2. Install dependencies

```powershell
cd backend
npm install

cd ../frontend
npm install
```

### 3. Start MongoDB

Make sure MongoDB is running locally or that `MONGODB_URI` points to an available MongoDB server.

### 4. Start the backend

```powershell
cd backend
npm run dev
```

The API will normally be available at `http://localhost:5000`.

### 5. Start the frontend

Open a second terminal:

```powershell
cd frontend
npm run dev
```

Open the URL printed by Vite, usually `http://localhost:5173`.

## Demo data

To create a demo workspace and test accounts:

```powershell
cd backend
npm run seed-demo
```

All demo accounts use the password:

```text
TaskflowDemo!2026
```

| Account | Email |
| --- | --- |
| Owner | owner@taskflow.demo |
| Admin | admin@taskflow.demo |
| Member | member@taskflow.demo |
| Viewer | viewer@taskflow.demo |

## Development commands

### Backend

```powershell
cd backend
npm run dev       # Start with automatic restarts
npm start         # Start normally
npm test          # Run backend tests
npm run load-test # Run the 50-user concurrency test
npm run seed-demo # Seed demo users and a workspace
```

### Frontend

```powershell
cd frontend
npm run dev   # Start the Vite development server
npm run lint  # Check source code
npm run build # Create a production build
npm run preview
```

## API overview

- `GET /api/health` - Check backend availability
- `/api/auth/*` - Sign up, log in, log out, and load the current session
- `/api/workspaces/*` - Workspaces, invitations, and members
- `/api/boards/*` - Lists, cards, comments, checklists, activity, and undo
- `/api/offline/replay` - Replay queued offline operations
- `/api/notifications/*` - Read and update notifications

Mutation endpoints require authentication. Workspace members can make board changes according to their role.

## How updates stay in sync

Every board and card mutation includes a revision number. MongoDB uses an atomic compare-and-set operation so that an older update cannot overwrite a newer one.

If a request is outdated, the API returns HTTP `409 Conflict`. The client can refresh the board and retry the change. Successful mutations are then broadcast through Socket.IO to users viewing the same board.

When the network is unavailable, mutations can be stored locally and replayed once connectivity returns.

## Load testing

With MongoDB and the backend running:

```powershell
cd backend
npm run load-test
```

The load test creates 50 users, sends concurrent edits to the same card, retries conflicts, and checks whether every user receives the same final board state.
