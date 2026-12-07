# Taskflow

Taskflow is a Vite + React dashboard with a separate Express API backend.

## Frontend

From the project directory:

```sh
npm install
npm run dev
```

## Backend setup

The backend is in `server/`. Its MongoDB URI is required to start the API.

1. Install backend packages:

   ```sh
   cd server
   npm install
   ```

2. Copy `server/.env.example` to `server/.env` and set `MONGODB_URI` to your MongoDB connection string. The example uses a local MongoDB database at `mongodb://127.0.0.1:27017/taskflow`.
3. Start the API from `server/`:

   ```sh
   npm run dev
   ```

The API listens on port `5000` by default. The Vite development server proxies `/api` requests to it. `GET /api/health` returns the API and MongoDB connection status; it returns HTTP 503 until MongoDB is connected. The first backend start inserts the sample tasks from `src/data/tasks.js` only when the MongoDB task collection is empty.

Task endpoints:

- `GET /api/tasks` lists tasks.
- `POST /api/tasks` creates a task.
- `PATCH /api/tasks/:id` updates task fields.
- `DELETE /api/tasks/:id` deletes a task.

## Backend files

- `server/package.json` defines the backend dependencies and start scripts.
- `server/.env.example` documents the required environment variables; copy it to the ignored `server/.env` for local settings.
- `server/src/app.js` configures Express middleware and the database health endpoint.
- `server/src/config/database.js` validates `MONGODB_URI` and connects Mongoose.
- `server/src/config/seedTasks.js` preserves the existing sample dashboard on a new database.
- `server/src/models/Task.js` defines persisted task fields and validation.
- `server/src/routes/tasks.js` implements task CRUD endpoints.
- `server/src/server.js` loads environment variables, connects before listening, and handles shutdown signals.
- `src/api/tasks.js` is the frontend API client; task loading, create, update, and delete use the backend.

The sample task records are in `src/data/tasks.js`. Their fields are persisted in MongoDB; database IDs are returned as `id` values to the frontend.
