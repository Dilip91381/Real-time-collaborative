# Taskflow

Taskflow is a Vite + React dashboard with a separate Express API backend. The application is split into `frontend/` and `backend/`.

## Frontend

From `frontend/`:

```sh
npm install
npm run dev
```

## Backend setup

The backend is in `backend/`. Its MongoDB URI is required to start the API.

1. Install backend packages:

   ```sh
   cd backend
   npm install
   ```

2. Copy `.env.example` to `.env` and set `MONGODB_URI` to your MongoDB connection string. The example uses a local MongoDB database at `mongodb://127.0.0.1:27017/taskflow`.
3. Start the API from `backend/`:

   ```sh
   npm run dev
   ```

The API listens on port `5000` by default. The Vite development server proxies `/api` requests to it. `GET /api/health` returns the API and MongoDB connection status; it returns HTTP 503 until MongoDB is connected. The first backend start inserts the sample tasks from `frontend/src/data/tasks.js` only when the MongoDB task collection is empty.

Task endpoints:

- `GET /api/tasks` lists tasks.
- `POST /api/tasks` creates a task.
- `PATCH /api/tasks/:id` updates task fields.
- `DELETE /api/tasks/:id` deletes a task.

## Project layout

- `frontend/` contains the React app, Vite configuration, and frontend package scripts.
- `backend/` contains the Express app, API routes, database configuration, models, and backend package scripts.
- `backend/.env.example` documents the required environment variables; copy it to the ignored `backend/.env` for local settings.

The frontend API client is in `frontend/src/api/tasks.js`. The sample task records are in `frontend/src/data/tasks.js`; their fields are persisted in MongoDB, and database IDs are returned as `id` values to the frontend.
