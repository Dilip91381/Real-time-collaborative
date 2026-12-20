# Real-time-collaborative


Real-time-collaborative is a collaborative task board built for teams that need to work together in real time. It uses React on the frontend, Express and Socket.IO on the backend, and MongoDB for storage.

You can create workspaces, invite teammates, organize cards across Kanban lists, and see changes update live. Taskflow also handles offline edits, role-based permissions, notifications, and activity history.

## What you can do

- Create workspaces and invite team members
- Organize work with Kanban lists, cards, comments, checklists, and assignments
- See board changes and user presence update in real time
- Protect edits from overwriting newer changes
- Continue working when the network is unavailable, then sync saved changes
- Control what each workspace member can do with role-based permissions
- Review activity history and undo supported actions
- Receive due-date and mention notifications
- Use the app on desktop or mobile

## How the project is organized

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

The backend and frontend are separate apps. During local development, Vite forwards `/api` and `/socket.io` requests to the backend.

## Before you start

Make sure you have:

- Node.js 20.19 or newer
- npm
- MongoDB 7 or newer, either running locally or available through a hosted provider

## Run Taskflow locally

The backend and frontend run in separate terminals.

### 1. Create the backend environment file

From the repository root, copy the example file:

```powershell
Copy-Item backend/.env.example backend/.env
```

Open `backend/.env` and provide your own values.

```env
PORT=5000
CLIENT_ORIGIN=http://localhost:5173
MONGODB_URI=mongodb://127.0.0.1:27017/taskflow
JWT_SECRET=replace-with-a-long-random-secret
API_KEY=replace-with-a-long-random-server-api-key
JWT_EXPIRES_IN=7d
NODE_ENV=development
```

Here is what those values do:

- `MONGODB_URI` points to your MongoDB database.
- `JWT_SECRET` signs user login tokens. Use a long, random value.
- `API_KEY` protects server-only internal endpoints. Keep it private.
- `CLIENT_ORIGIN` tells the backend which frontend address can make requests.
- `JWT_EXPIRES_IN` controls how long login tokens remain valid.
- `NODE_ENV` should be `development` for local use.

If you use a hosted MongoDB database, replace `MONGODB_URI` with its connection string.

### 2. Install the dependencies

```powershell
cd backend
npm install

cd ../frontend
npm install
```

### 3. Start MongoDB

If you are using a local MongoDB instance, start it before launching the backend.

### 4. Start the backend

In the first terminal:

```powershell
cd backend
npm run dev
```

The backend usually starts at `http://localhost:5000`.

### 5. Start the frontend

In a second terminal:

```powershell
cd frontend
npm run dev
```

Open the URL printed by Vite. It is usually `http://localhost:5173`.

## Try the demo workspace

You can populate MongoDB with a demo workspace and four test accounts.

```powershell
cd backend
npm run seed-demo
```

Every demo account uses this password:

```text
TaskflowDemo!2026
```

| Role | Email |
| --- | --- |
| Owner | owner@taskflow.demo |
| Admin | admin@taskflow.demo |
| Member | member@taskflow.demo |
| Viewer | viewer@taskflow.demo |

The accounts are useful for checking workspace permissions and seeing how different roles interact with the board.

## Useful development commands

### Backend

Run these from the `backend` directory:

```powershell
npm run dev       # Start the server with automatic restarts
npm start         # Start the server normally
npm test          # Run the backend test suite
npm run load-test # Run the 50-user concurrency test
npm run seed-demo # Add demo users and a workspace
```

### Frontend

Run these from the `frontend` directory:

```powershell
npm run dev     # Start the Vite development server
npm run lint    # Check the frontend source
npm run build   # Create a production build
npm run preview # Preview the production build locally
```

## API overview

The backend provides these main endpoint groups:

- `GET /api/health` - Check whether the backend is available
- `/api/auth/*` - Sign up, log in, log out, and load the current session
- `/api/workspaces/*` - Manage workspaces, invitations, and members
- `/api/boards/*` - Manage lists, cards, comments, checklists, activity, and undo
- `/api/offline/replay` - Replay queued offline operations
- `/api/notifications/*` - Read and update notifications

Mutation endpoints require authentication. Workspace members can change boards only when their role allows it.

## How Taskflow keeps updates consistent

Every board and card update includes a revision number. MongoDB uses an atomic compare-and-set operation, which prevents an older update from overwriting a newer one.

If a request is outdated, the API returns `409 Conflict`. The frontend refreshes the board and can retry the change. Successful updates are then broadcast through Socket.IO to users viewing the same board.

When the network is unavailable, Taskflow stores changes locally. Once the connection returns, it replays those operations and keeps the board in sync.

## Run a concurrency load test

With MongoDB and the backend running:

```powershell
cd backend
npm run load-test
```

The test creates 50 users, sends concurrent edits to the same card, retries conflicts, and verifies that every user ends with the same final board state.

## Deploy with Render and Vercel

Taskflow uses two deployments:

- **Render** hosts the Express and Socket.IO backend.
- **Vercel** hosts the React frontend.

Because they are separate apps, deploy the backend first so you have a public API URL for the frontend.

### 1. Prepare a hosted MongoDB database

Create a MongoDB database, such as one through MongoDB Atlas, and copy its connection string.

Make sure your database allows connections from Render. Hosted database providers often require you to allow network access or add an IP-access rule.

### 2. Deploy the backend to Render

1. Push this repository to GitHub.
2. In Render, choose **New > Blueprint**.
3. Select your GitHub repository.
4. Render will read the root [render.yaml](render.yaml) file and create the `taskflow-api` service.
5. When Render asks for values, enter:
   - `MONGODB_URI` - Your hosted MongoDB connection string
   - `CLIENT_ORIGIN` - A temporary placeholder such as `https://example.vercel.app`
6. Render will generate secure values for `JWT_SECRET` and `API_KEY`.
7. Deploy the service.

Once deployment finishes, open:

```text
https://<your-render-service>.onrender.com/api/health
```

You should see:

```json
{"status":"ok"}
```

The Render blueprint uses `backend` as the root directory, installs dependencies with `npm install`, and starts the server with `npm start`.

### 3. Deploy the frontend to Vercel

1. Import the repository into Vercel.
2. Set the project root directory to `frontend`.
3. Add this production environment variable:

   ```text
   VITE_API_URL=https://<your-render-service>.onrender.com
   ```

4. Deploy the project.
5. Copy the production Vercel URL after deployment.

Vercel uses [frontend/vercel.json](frontend/vercel.json) for the Vite build and client-side routing.

### 4. Connect the two apps

In Render, update `CLIENT_ORIGIN` to the exact Vercel URL, for example:

```text
https://taskflow.vercel.app
```

Use only the frontend origin:

- Do not add `/api`
- Do not add a trailing slash
- Do not add a page path

Redeploy the Render service after changing `CLIENT_ORIGIN`.

If you use a custom frontend domain, set `CLIENT_ORIGIN` to that domain instead. The current backend supports one exact `CLIENT_ORIGIN` value.

### Production environment variables

#### Render

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI` | Your hosted MongoDB connection string |
| `JWT_SECRET` | Secret used to sign login tokens |
| `API_KEY` | Secret used for server-only internal requests |
| `CLIENT_ORIGIN` | Exact Vercel frontend origin |
| `NODE_ENV` | Set to `production` by the Render blueprint |
| `JWT_EXPIRES_IN` | Login-token lifetime; defaults to `7d` |

#### Vercel

| Variable | Purpose |
| --- | --- |
| `VITE_API_URL` | Public Render backend origin |

Vite embeds `VITE_API_URL` into the frontend build. If you change it, redeploy the Vercel project.
