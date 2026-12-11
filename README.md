# Taskflow

Taskflow is a React task board backed by an Express API and MongoDB. Browser storage provides a fallback when the API is unavailable.

## Run locally

Requirements: Node.js 20.19+ and MongoDB.

1. Copy `backend/.env.example` to `backend/.env`.
2. Start MongoDB and the API:

```sh
cd backend
npm install
npm run dev
```

3. Start the frontend in another terminal:

```sh
cd frontend
npm install
npm run dev
```

Open the Vite URL shown in the terminal.

## Build

```sh
cd frontend
npm run build
```

The production files are written to `frontend/dist`.
