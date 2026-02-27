# Phase 0: Project Initialization

Scaffold the TanStack Start application with ShadCN, configure Bun as the package manager, and verify the TypeScript setup is correct before any feature work begins.

---

## Prerequisites

- Bun installed globally (`bun --version`)
- Docker Desktop running
- Node.js 20+ available (for any tooling that requires it)

---

## Tasks

### Scaffold

- [ ] Run the ShadCN TanStack Start scaffold command:
    ```bash
    bunx --bun shadcn@latest create --preset "https://ui.shadcn.com/init?base=base&style=nova&baseColor=neutral&theme=cyan&iconLibrary=lucide&font=dm-sans&menuAccent=subtle&menuColor=default&radius=small&template=start&rtl=false" --template start
    ```
- [ ] Confirm the project was created in the current directory (not a subdirectory)
- [ ] Verify `bun.lock` (or `bun.lockb`) is present — confirms Bun is the package manager
- [ ] Confirm `package.json` uses `bun` scripts (`bun run dev`, `bun run build`, etc.)

### TypeScript

- [ ] Verify `tsconfig.json` exists with `strict: true`
- [ ] Confirm path aliases are configured (`@/` → `src/`)
- [ ] Run `bunx tsc --noEmit` — zero errors expected on fresh scaffold

### Project Structure

- [ ] Confirm or create the following directories:
    - `src/routes/` — TanStack Start file-based routes
    - `src/components/` — shared React components
    - `src/lib/` — utility modules (auth client, db, etc.)
    - `src/db/` — Drizzle schema and client
    - `src/zero/` — Zero schema, queries, mutators
    - `src/hooks/` — custom React hooks
    - `src/types/` — shared TypeScript types
- [ ] Add `plans/` to `.gitignore`? (No — keep plans in repo for tracking)

### Environment

- [ ] Create `.env.example` with all required variable keys (no values):

    ```
    # App
    BETTER_AUTH_SECRET=
    BETTER_AUTH_URL=

    # Database
    DATABASE_URL=

    # Zero
    ZERO_UPSTREAM_DB=
    ZERO_AUTH_SECRET=

    # Email (optional — for invite emails)
    SMTP_HOST=
    SMTP_PORT=
    SMTP_USER=
    SMTP_PASS=
    SMTP_FROM=
    ```

- [ ] Copy `.env.example` → `.env` and fill in local dev values
- [ ] Ensure `.env` is in `.gitignore`

### Git

- [ ] Verify `.gitignore` covers: `node_modules/`, `.env`, `dist/`, `.turbo/`, `.bun/`
- [ ] Make initial commit: `chore: scaffold TanStack Start + ShadCN nova/cyan`

### Smoke Test

- [ ] Run `bun run dev` — dev server starts without errors
- [ ] Open `http://localhost:3000` — default ShadCN starter page renders
- [ ] Run `bun run build` — production build succeeds

---

## Acceptance Criteria

- [ ] `bun run dev` starts cleanly
- [ ] `bun run build` produces no errors
- [ ] `bunx tsc --noEmit` reports zero type errors
- [ ] ShadCN nova/cyan theme is visually applied on the starter page
- [ ] `.env.example` committed, `.env` gitignored
