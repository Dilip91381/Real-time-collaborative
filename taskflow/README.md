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

The API listens on port `5000` by default. `GET /api/health` returns the API and MongoDB connection status; it returns HTTP 503 until MongoDB is connected. `CLIENT_ORIGIN` controls the frontend origin allowed by CORS.

## Backend files

- `server/package.json` defines the backend dependencies and start scripts.
- `server/.env.example` documents the required environment variables; copy it to the ignored `server/.env` for local settings.
- `server/src/app.js` configures Express middleware and the database health endpoint.
- `server/src/config/database.js` validates `MONGODB_URI` and connects Mongoose.
- `server/src/server.js` loads environment variables, connects before listening, and handles shutdown signals.

The current frontend task records are in `src/data/tasks.js`. They contain `id`, `title`, `description`, `status`, `priority`, `category`, `dueDate`, `assignee`, and `assigneeColor`; the frontend currently keeps task state in memory.
