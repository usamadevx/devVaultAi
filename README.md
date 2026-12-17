# DevVault AI

DevVault AI is a local developer-notes vault with semantic search, assistant
chat, background note embedding through BullMQ, and a Next.js dashboard.

## Requirements

- Node.js 22 or later
- pnpm
- Docker with the Compose plugin
- Ollama running locally, with the configured chat and embedding models

## Run locally

From the project directory, create local environment files. These files are
ignored by Git; do not commit them.

```bash
cp -n backend/.env.example backend/.env
cp -n frontend/.env.example frontend/.env.local
```

The backend defaults to PostgreSQL and Redis on `127.0.0.1`, and the frontend
uses `http://localhost:5000/v1` for the backend API. Adjust these values in
your local environment files if your ports or services differ.

Start the database and queue services:

```bash
docker compose --env-file backend/.env -f backend/compose.yaml up -d --wait
docker compose --env-file backend/.env -f backend/compose.yaml ps
```

Compose runs PostgreSQL with pgvector and Redis in separate containers. Their
ports are bound to localhost, while the backend and frontend run directly on
your machine. This repository does not currently run the application servers
inside Docker.

Install backend dependencies, apply the database migrations, then start the
backend:

```bash
cd backend
pnpm install
pnpm prisma:migrate
pnpm start:dev
```

In another terminal, install frontend dependencies and start the dashboard:

```bash
cd frontend
pnpm install
pnpm dev --port 3001
```

Open [http://localhost:3001/dashboard](http://localhost:3001/dashboard).

## Ollama models

The backend uses Ollama by default. Start Ollama and pull the models configured
in `backend/.env`:

```bash
ollama pull llama3.2
ollama pull nomic-embed-text
```

Set `OLLAMA_BASE_URL`, `CHAT_MODEL`, or `EMBEDDING_MODEL` in `backend/.env` if
you use a different local Ollama address or model.

## Features and API

- Manage notes at `/v1/notes`
- Ask questions grounded in saved notes at `/v1/notes/ask`
- View embedding queue counts and recent jobs at `GET /v1/notes/queue`
- Stream assistant chat over SSE at `POST /v1/notes/chat/stream`
- Use the non-streaming assistant endpoint at `POST /v1/notes/chat`

The queue stores note identifiers rather than note contents. The worker loads
the current note text from PostgreSQL when it processes an embedding job.

## Checks

Run backend checks from `backend/`:

```bash
pnpm build
pnpm test
pnpm lint
```

Run frontend checks from `frontend/`:

```bash
pnpm build
pnpm lint
pnpm typecheck
```

## Stop local data services

```bash
docker compose --env-file backend/.env -f backend/compose.yaml down
```

The named Docker volumes retain local database and Redis data. Do not add
`--volumes` unless you intend to delete that data.

## License

This project is licensed under the MIT License. See [LICENSE](./LICENSE).
