# Phase 2: Database Schema

Define the complete Drizzle ORM schema for all application tables, generate Better-Auth's required tables, and run the initial migration against the Docker Postgres instance.

---

## Prerequisites

- Phase 1 complete
- Docker Postgres running and healthy
- `bun add better-auth` installed (needed for CLI schema generation)

---

## Design Decisions

- All primary keys use `uuid` (via `gen_random_uuid()`) except message tables which use `text` with client-generated `nanoid()` values — required by Zero for optimistic mutations
- `content` columns for TipTap rich text are stored as `jsonb`
- Soft deletes on messages (`is_deleted boolean default false`) — deleted content replaced with a placeholder in the UI, record retained for audit
- `user_preferences` is a 1-to-1 extension of Better-Auth's `user` table, created automatically on first login
- `dm_conversations` enforces a unique pair constraint so only one conversation exists per user pair (user IDs stored in sorted order)

---

## Tasks

### Better-Auth Schema

- [ ] Install Better-Auth: `bun add better-auth`
- [ ] Create a minimal `src/lib/auth.ts` (enough for the CLI to read config — full setup in Phase 3)
- [ ] Run Better-Auth CLI to generate Drizzle schema:
    ```bash
    bunx @better-auth/cli generate --output src/db/schema/auth.ts
    ```
- [ ] Review generated `src/db/schema/auth.ts` — confirm tables: `user`, `session`, `account`, `verification`
- [ ] Add `role` column to the `user` table in the generated schema:
    ```ts
    role: text("role").notNull().default("member"), // "admin" | "member"
    ```
- [ ] Export all auth tables from `src/db/schema/index.ts`

### User Preferences Table

- [ ] Create `src/db/schema/user-preferences.ts`:
    ```
    user_id        text PRIMARY KEY REFERENCES user(id) ON DELETE CASCADE
    display_name   text
    primary_color  text DEFAULT '#06b6d4'   -- ShadCN cyan default
    date_format    text DEFAULT 'MM/DD/YYYY'
    time_format    text DEFAULT '12h'
    updated_at     timestamp DEFAULT now()
    ```
- [ ] Export from schema index

### Channels Table

- [ ] Create `src/db/schema/channels.ts`:
    ```
    id           uuid PRIMARY KEY DEFAULT gen_random_uuid()
    name         text NOT NULL
    slug         text NOT NULL UNIQUE           -- URL-safe version of name
    description  text
    is_private   boolean NOT NULL DEFAULT false
    is_archived  boolean NOT NULL DEFAULT false
    created_by   text NOT NULL REFERENCES user(id)
    created_at   timestamp NOT NULL DEFAULT now()
    updated_at   timestamp NOT NULL DEFAULT now()
    ```
- [ ] Export from schema index

### Channel Members Table

- [ ] Create `src/db/schema/channel-members.ts`:

    ```
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid()
    channel_id  uuid NOT NULL REFERENCES channels(id) ON DELETE CASCADE
    user_id     text NOT NULL REFERENCES user(id) ON DELETE CASCADE
    role        text NOT NULL DEFAULT 'member'  -- "owner" | "member"
    joined_at   timestamp NOT NULL DEFAULT now()

    UNIQUE(channel_id, user_id)
    ```

- [ ] Export from schema index

### Messages Table

- [ ] Create `src/db/schema/messages.ts`:
    ```
    id          text PRIMARY KEY             -- nanoid(), generated client-side
    channel_id  uuid NOT NULL REFERENCES channels(id) ON DELETE CASCADE
    user_id     text NOT NULL REFERENCES user(id) ON DELETE SET NULL
    content     jsonb NOT NULL               -- TipTap JSON document
    is_deleted  boolean NOT NULL DEFAULT false
    created_at  timestamp NOT NULL DEFAULT now()
    updated_at  timestamp NOT NULL DEFAULT now()
    ```
- [ ] Add index on `(channel_id, created_at DESC)` for efficient message loading
- [ ] Export from schema index

### DM Conversations Table

- [ ] Create `src/db/schema/dm-conversations.ts`:

    ```
    id        uuid PRIMARY KEY DEFAULT gen_random_uuid()
    user1_id  text NOT NULL REFERENCES user(id) ON DELETE CASCADE
    user2_id  text NOT NULL REFERENCES user(id) ON DELETE CASCADE
    created_at timestamp NOT NULL DEFAULT now()

    UNIQUE(user1_id, user2_id)
    CHECK(user1_id < user2_id)   -- enforce sorted order so pair is always unique
    ```

- [ ] Export from schema index

### Direct Messages Table

- [ ] Create `src/db/schema/direct-messages.ts`:
    ```
    id               text PRIMARY KEY        -- nanoid(), generated client-side
    conversation_id  uuid NOT NULL REFERENCES dm_conversations(id) ON DELETE CASCADE
    sender_id        text NOT NULL REFERENCES user(id) ON DELETE SET NULL
    content          jsonb NOT NULL
    is_deleted       boolean NOT NULL DEFAULT false
    created_at       timestamp NOT NULL DEFAULT now()
    updated_at       timestamp NOT NULL DEFAULT now()
    ```
- [ ] Add index on `(conversation_id, created_at DESC)`
- [ ] Export from schema index

### Invitations Table

- [ ] Create `src/db/schema/invitations.ts`:
    ```
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid()
    email       text                          -- nullable: link-only invites have no email
    invited_by  text NOT NULL REFERENCES user(id) ON DELETE SET NULL
    token       text NOT NULL UNIQUE          -- nanoid(32)
    expires_at  timestamp NOT NULL            -- default: 7 days from creation
    accepted_at timestamp                     -- null = not yet used
    created_at  timestamp NOT NULL DEFAULT now()
    ```
- [ ] Export from schema index

### Schema Barrel Export

- [ ] Update `src/db/schema/index.ts` to re-export all tables:
    ```ts
    export * from "./auth";
    export * from "./user-preferences";
    export * from "./channels";
    export * from "./channel-members";
    export * from "./messages";
    export * from "./dm-conversations";
    export * from "./direct-messages";
    export * from "./invitations";
    ```

### Migration

- [ ] Run `bun run db:generate` — generates SQL migration in `drizzle/`
- [ ] Review generated SQL — confirm all tables, indexes, and constraints are correct
- [ ] Run `bun run db:migrate` — applies migration to Docker Postgres
- [ ] Verify in Drizzle Studio (`bun run db:studio`) or `psql` that all tables exist

### Seed Data

- [ ] Create `src/db/seed.ts`:
    - [ ] Create default `#general` channel (public, no creator — system-owned or first admin)
    - [ ] Create default `#announcements` channel (public, archived-writable only by admin)
- [ ] Add `"db:seed": "bun src/db/seed.ts"` to `package.json`
- [ ] Run `bun run db:seed` — verify channels appear in DB

---

## File Structure After Phase 2

```
src/
  db/
    index.ts
    seed.ts
    schema/
      index.ts
      auth.ts              ← Better-Auth generated
      user-preferences.ts
      channels.ts
      channel-members.ts
      messages.ts
      dm-conversations.ts
      direct-messages.ts
      invitations.ts
drizzle/
  0000_initial_schema.sql  ← generated migration
  meta/                    ← drizzle-kit metadata
```

---

## Acceptance Criteria

- [ ] `bun run db:generate` succeeds
- [ ] `bun run db:migrate` applies all tables to Postgres
- [ ] All 9 tables visible in `drizzle-kit studio` or `psql \dt`
- [ ] `bun run db:seed` creates `#general` and `#announcements` channels
- [ ] `bunx tsc --noEmit` — zero type errors from schema files
