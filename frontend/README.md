# CareerTracker — Frontend

React 19 + TypeScript single-page app for CareerTracker, built with Vite, Tailwind CSS v4, and shadcn/ui.

See the [root README](../README.md) for full setup, including the backend.

## Requirements

- [Bun](https://bun.sh), or Node.js 20.19+ / 22.12+ (required by Vite 8 and ESLint 10)
- The backend running on `http://localhost:8080`

## Commands

```bash
bun install        # install dependencies
bun run dev        # start the dev server on http://localhost:5173
bun run build      # type-check and build for production into dist/
bun run lint       # run ESLint
bun run preview    # serve the production build locally
```

## Configuration

| Variable | Default | Purpose |
|---|---|---|
| `VITE_API_BASE_URL` | `http://localhost:8080/api` | Backend API base URL |

Copy `.env.example` to `.env.local` to override it.

## Structure

```
src/
├── api/          # All HTTP calls: client.ts (fetch wrapper, ApiError) + one module per resource
├── components/   # Shared components (Navbar, AddCompanyModal, MarkdownToolbar) and ui/ primitives
├── lib/          # cn() class helper and local-date helpers (dates.ts)
├── pages/        # One component per route (see App.tsx)
├── App.tsx       # Routes
└── main.tsx      # Entry point
```

## Conventions

- Keep every `fetch` call inside `src/api/`; pages import typed functions from there.
- In `catch` blocks, use `errorMessage(err, fallback)` so backend validation messages reach the user.
- Handle backend dates (`YYYY-MM-DD`) with `src/lib/dates.ts`, never `Date.parse`, which treats them as UTC.
- Match the mockups in `../UI Designs/` when building or changing a page.
