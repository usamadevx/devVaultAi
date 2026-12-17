# DevVault AI frontend

Next.js App Router frontend for the DevVault AI developer-notes vault. It
includes a marketing page and a shadcn/ui dashboard for note management,
semantic Q&A, and assistant chat. Dashboard requests use same-origin Next.js
rewrites to avoid requiring browser CORS configuration.
Assistant replies stream over SSE, and the dashboard includes a live view of
the note-embedding queue.

## Run locally

```bash
pnpm install
cp .env.example .env.local
pnpm dev --port 3001
```

The frontend runs at `http://localhost:3001`. Start the backend and its
database, Redis, and AI dependencies separately; the default API base is
`http://localhost:5000/v1`.

Set `DEVVAULT_API_URL` in `.env.local` if the backend uses another origin or
versioned API base. It must point to the API base, such as
`http://localhost:5000/v1`. The variable is read by Next.js server-side rewrites
and is not exposed to browser JavaScript.

The dashboard reports backend and AI provider errors directly. It does not
simulate successful saves, searches, or assistant replies when the API is
unavailable.

## Add shadcn components

```bash
pnpm dlx shadcn@latest add <component>
```

Added components live in `components/ui`.

## Validate

```bash
pnpm lint
pnpm typecheck
pnpm build
```
