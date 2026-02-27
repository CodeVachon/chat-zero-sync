# Phase 1: Infrastructure

Set up Docker Compose with PostgreSQL 17 (configured for Zero's logical WAL replication) and the `zero-cache` service, then configure Drizzle ORM to connect to the database.

---

## Prerequisites

- Phase 0 complete
- Docker Desktop running
- `.env` populated with local values

---

## Tasks

### Docker Compose

- [ ] Create `docker-compose.yml` in the project root with:
    - **`postgres` service**
        - Image: `postgres:17`
        - Environment: `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`
        - Command: `postgres -c wal_level=logical` (required by Zero)
        - Ports: `5432:5432`
        - Volume: `postgres_data:/var/lib/postgresql/data` (persistent)
        - Health check: `pg_isready -U $POSTGRES_USER`
    - **`zero-cache` service**
        - Image: `rocicorp/zero:latest` (or pinned version)
        - Environment:
            - `ZERO_UPSTREAM_DB` — Postgres connection string (internal Docker network)
            - `ZERO_AUTH_SECRET` — shared secret for client token validation
            - `ZERO_CVR_MAX_CONNS` — connection pool limit
        - Ports: `4848:4848`
        - `depends_on: postgres` with condition `service_healthy`
    - **Named volumes**: `postgres_data`

- [ ] Add `docker-compose.override.yml` to `.gitignore` (for local overrides)
- [ ] Document startup in repo: `docker compose up -d`
- [ ] Verify Postgres starts: `docker compose ps` shows `healthy`
- [ ] Verify `wal_level=logical`: `docker compose exec postgres psql -U <user> -c "SHOW wal_level;"`

### Environment Variables

- [ ] Add Docker-specific values to `.env`:
    ```
    DATABASE_URL=postgresql://chatuser:chatpass@localhost:5432/chatdb
    ZERO_UPSTREAM_DB=postgresql://chatuser:chatpass@postgres:5432/chatdb
    ZERO_AUTH_SECRET=<generate with: openssl rand -base64 32>
    ```
- [ ] Update `.env.example` to reflect all Docker env vars with placeholder comments

### Drizzle ORM

- [ ] Install dependencies:
    ```bash
    bun add drizzle-orm postgres
    bun add -d drizzle-kit
    ```
- [ ] Create `drizzle.config.ts` in project root:
    - `dialect: "postgresql"`
    - `schema: "./src/db/schema/index.ts"`
    - `out: "./drizzle"` (migration output directory)
    - `dbCredentials: { url: process.env.DATABASE_URL }`
- [ ] Create `src/db/index.ts`:
    - Initialize `postgres` driver with `DATABASE_URL`
    - Export `db` as the Drizzle client instance
    - Export `client` for connection lifecycle management
- [ ] Create `src/db/schema/index.ts` — barrel export (empty for now, populated in Phase 2)
- [ ] Add Drizzle scripts to `package.json`:
    ```json
    "db:generate": "drizzle-kit generate",
    "db:migrate": "drizzle-kit migrate",
    "db:studio": "drizzle-kit studio",
    "db:push": "drizzle-kit push"
    ```

### Connection Verification

- [ ] Create `src/db/check.ts` — simple script that runs `SELECT 1` and logs success
- [ ] Run `bun src/db/check.ts` — confirms DB connectivity
- [ ] Remove or keep as a dev utility (move to `scripts/` if keeping)

---

## File Structure After Phase 1

```
docker-compose.yml
drizzle.config.ts
drizzle/                    ← generated migrations (git-tracked)
src/
  db/
    index.ts                ← Drizzle client
    schema/
      index.ts              ← barrel export
```

---

## Acceptance Criteria

- [ ] `docker compose up -d` starts both services without errors
- [ ] `SHOW wal_level;` returns `logical`
- [ ] `bun src/db/check.ts` (or equivalent) confirms Postgres connection
- [ ] `bun run db:generate` runs without errors (no schema yet = empty migration)
- [ ] zero-cache container starts and logs show it connected to Postgres
