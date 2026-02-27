# Chat Zero Sync — Claude Instructions

## Project Overview

**Chat Zero Sync** is a single-workspace, real-time Slack-like chat application. It uses Zero Sync for live data replication so all connected clients see changes instantly without polling. The full plan and phase breakdowns live in `./plans/`.

### What We Are Building

- Public and private **channels** with rich-text messaging
- **Direct messages** (1-on-1 only)
- **Administration panel** — invite/remove users, manage channels, promote admins
- **User preferences** — display name, primary accent color, date/time format
- **TipTap rich text editor** — code blocks, @mentions, emoji, lists, blockquotes
- Real-time sync via **Zero** (`@rocicorp/zero`) — all clients stay live

---

## Technology Stack

| Layer           | Technology                                                     |
| --------------- | -------------------------------------------------------------- |
| Framework       | TanStack Start + ShadCN (Nova style, Cyan theme, DM Sans font) |
| Package Manager | **Bun** — always use `bun` / `bunx`, never `npm` or `npx`      |
| Database        | PostgreSQL 17 (Docker, `wal_level=logical`)                    |
| ORM             | Drizzle ORM                                                    |
| Auth            | Better-Auth (email/password, no email verification)            |
| Real-time Sync  | `@rocicorp/zero` + `zero-cache` (Docker Compose service)       |
| Rich Text       | TipTap                                                         |
| Icons           | Lucide React                                                   |
| Validation      | Zod (all API inputs)                                           |

---

## Repository Structure

```
plans/                  ← phase-by-phase plan files (do not delete)
src/
  components/
    admin/              ← admin panel components
    channels/           ← channel management components
    dm/                 ← direct message components
    layout/             ← AppShell, Sidebar, Topbar
    messaging/          ← MessageComposer, MessageList, MessageItem
    settings/           ← ProfileSettingsForm, ColorPicker
  context/              ← React context providers
  db/
    schema/             ← Drizzle table definitions (one file per table)
    index.ts            ← Drizzle client export
    seed.ts             ← seed data script
  hooks/                ← custom React hooks
  lib/                  ← auth, auth-client, auth-utils, email, format-date
  routes/
    _app.tsx            ← protected layout root (requires session)
    _app/               ← all authenticated routes live here
      channels/
      dm/
      settings/
      admin/
    api/
      auth/$.ts         ← Better-Auth catch-all handler
      zero/             ← token, queries, mutate endpoints
    login.tsx           ← public
    register.tsx        ← public
    invite/$token.tsx   ← public
  types/                ← shared TypeScript types
  zero/
    schema.ts           ← Zero schema (mirrors Drizzle tables)
    client.ts           ← Zero singleton instance
    ZeroProvider.tsx    ← React context provider
docker-compose.yml
drizzle.config.ts
drizzle/                ← generated migrations (git-tracked)
```

---

## Code Style & Formatting

**Prettier is enforced.** All files must be formatted before committing. Config lives in `prettier.config.mjs`.

| Rule            | Value                                     |
| --------------- | ----------------------------------------- |
| Print width     | 100                                       |
| Tab width       | 4 spaces (2 for `.json` and `.yml`)       |
| Tabs            | No — spaces only                          |
| Quotes          | Double quotes (`"`) — never single quotes |
| Semicolons      | Yes                                       |
| Bracket spacing | Yes — `{ foo }` not `{foo}`               |
| Arrow parens    | Always — `(x) => x` not `x => x`          |
| End of line     | LF                                        |
| Trailing commas | None                                      |

Run formatter: `bun run format`
Check formatting: `bun run format:check`

### TypeScript Rules

- `strict: true` is required — no exceptions
- No `any` — use `unknown` and narrow, or define a proper type
- Path alias `@/` maps to `src/` — always use it for internal imports
- All exports from `src/db/schema/` go through `src/db/schema/index.ts`
- Export types alongside implementations — never import types from deep paths
- `bunx tsc --noEmit` must pass with zero errors at all times

### Naming Conventions

| Thing                  | Convention                                       | Example                             |
| ---------------------- | ------------------------------------------------ | ----------------------------------- |
| React components       | PascalCase `.tsx`                                | `MessageComposer.tsx`               |
| Hooks                  | camelCase with `use` prefix                      | `useZero.ts`, `usePrimaryColor.ts`  |
| Utility modules        | kebab-case                                       | `format-date.ts`, `auth-utils.ts`   |
| DB schema files        | kebab-case                                       | `channel-members.ts`                |
| Drizzle table names    | snake_case (DB column names)                     | `channel_members`                   |
| TypeScript identifiers | camelCase (mapped from snake_case via Drizzle)   | `channelMembers`                    |
| Zero schema tables     | camelCase                                        | `channelMembers`                    |
| Route files            | TanStack Start convention (`$param.tsx`, `$.ts`) | `$channelId.tsx`                    |
| CSS variables          | kebab-case with `--` prefix                      | `--primary`, `--primary-foreground` |

---

## Zero Sync Rules

These rules are **critical**. Violating them will cause data sync failures or type errors.

### Schema Mapping

- Zero schema column definitions **must** use `.from("snake_case_name")` to map database column names to camelCase TypeScript names.

    ```ts
    // CORRECT
    channelId: string().from("channel_id");

    // WRONG — Zero will not find the column
    channelId: string();
    ```

- Every table defined in `src/zero/schema.ts` must mirror its corresponding Drizzle table exactly. If the DB column is `is_deleted`, the Zero column is `isDeleted: boolean().from("is_deleted")`.

### Client-Generated IDs (Required for Mutations)

- The `messages` and `direct_messages` tables use **`nanoid()`** for their primary key, generated **client-side before calling the mutator**. This is required by Zero for optimistic mutations to work correctly.
- Never use auto-increment integers or server-generated UUIDs for these tables.
- All other tables use `gen_random_uuid()` (server-side Postgres default).

### Mutation Flow

Mutations **never** write directly to the Zero client. The flow is always:

```
Zero client (optimistic) → /api/zero/mutate → Drizzle → Postgres → zero-cache → all clients
```

- The `/api/zero/mutate` endpoint validates every input with **Zod** before touching the DB.
- All mutator functions must verify caller authorization before executing (channel membership, message ownership, admin role, etc.).

### Query Security Boundary

- The `/api/zero/queries` endpoint is the **security boundary** for all reads.
- Private channels: only returned if the requesting user is a member (`channel_members` check).
- DM conversations: only returned if the user is `user1_id` or `user2_id`.
- User preferences: only the current user's own row is returned.
- The `users` query returns display name and primary color only — **never** expose email, password hash, or session tokens via Zero queries.

### Schema Change Pattern

Zero uses an **expand/migrate/contract** pattern for schema changes:

1. Add new columns/tables (expand) — deploy
2. Migrate data if needed
3. Remove old columns (contract) — deploy

Never remove a column and add a replacement in the same deployment.

### PostgreSQL Requirements

- Postgres **must** run with `wal_level=logical`. This is set via the Docker Compose command: `postgres -c wal_level=logical`.
- Verify with: `SHOW wal_level;` → must return `logical`.
- `zero-cache` connects using the internal Docker network URL (`ZERO_UPSTREAM_DB`), not the host-facing `DATABASE_URL`.

---

## Database Rules (Drizzle)

### Table Definitions

- One Drizzle schema file per table in `src/db/schema/`
- All schema files are barrel-exported from `src/db/schema/index.ts`
- Never import a table directly from its schema file in application code — always import from `@/db/schema`

### ID Strategy

| Table              | ID Type | Generation             | Reason                                |
| ------------------ | ------- | ---------------------- | ------------------------------------- |
| `user`             | `text`  | Better-Auth / nanoid   | Better-Auth managed                   |
| `session`          | `text`  | Better-Auth            | Better-Auth managed                   |
| `account`          | `text`  | Better-Auth            | Better-Auth managed                   |
| `channels`         | `uuid`  | `gen_random_uuid()`    | Server-generated is fine              |
| `channel_members`  | `uuid`  | `gen_random_uuid()`    | Server-generated is fine              |
| `messages`         | `text`  | `nanoid()` client-side | Required by Zero optimistic mutations |
| `dm_conversations` | `uuid`  | `gen_random_uuid()`    | Server-generated is fine              |
| `direct_messages`  | `text`  | `nanoid()` client-side | Required by Zero optimistic mutations |
| `invitations`      | `uuid`  | `gen_random_uuid()`    | Server-generated is fine              |
| `user_preferences` | `text`  | FK from `user.id`      | 1-to-1 with user                      |

### Soft Deletes

- `messages` and `direct_messages` use **soft deletes** (`is_deleted boolean NOT NULL DEFAULT false`).
- Never hard-delete a message. Set `is_deleted = true` via the `deleteMessage` / `deleteDirectMessage` mutator.
- Soft-deleted messages render as grey italic "This message was deleted" in the UI.

### Pair Uniqueness in DM Conversations

- `dm_conversations` enforces `CHECK(user1_id < user2_id)` — always store the lexicographically smaller user ID as `user1_id`.
- When creating a DM conversation, always sort the two user IDs before inserting: `const [u1, u2] = [userId, otherId].sort()`.

### Migrations

- Always run `bun run db:generate` after schema changes to produce a migration file.
- Always commit the generated migration SQL in `drizzle/`.
- Never use `db:push` in production — always use `db:migrate`.
- Late-phase schema additions (e.g. `is_active` in Phase 10, `last_read_at` in Phase 8) require separate migration files, not edits to the initial migration.

### Content Storage

- TipTap editor content is stored as `jsonb` (not plain text or HTML).
- Render stored content with `generateHTML()` from `@tiptap/html` — never render raw JSON.

---

## Authentication Rules (Better-Auth)

### Configuration

- Email/password auth is enabled explicitly: `emailAndPassword: { enabled: true }`.
- Email verification is **disabled**: `requireEmailVerification: false`.
- Better-Auth generates user IDs via `database.generateId` using `nanoid()` to keep IDs consistent in format.
- The auth instance is created once in `src/lib/auth.ts` and exported as `auth`.
- The auth client is created once in `src/lib/auth-client.ts` and exports `{ signIn, signUp, signOut, useSession }`.

### First-User Admin

- The **first registered user** is automatically assigned `role = "admin"`.
- This is implemented in a Better-Auth `after` hook on `createUser`:
    - After insert, count users: if exactly 1 exists, set `role = "admin"` for that user ID.
- All subsequent users default to `role = "member"`.

### Protected Routes

- All authenticated routes are children of the `_app` layout route (`src/routes/_app.tsx`).
- The `_app` loader calls `requireAuth(context)` — redirects to `/login` if no session.
- Admin routes additionally call `requireAdmin(context)` — redirects to `/` with an "Access denied" toast if not admin.
- Public routes (`/login`, `/register`, `/invite/:token`) live outside `_app`.

### User Preferences Bootstrap

- A `user_preferences` row is created automatically in the Better-Auth `createUser` after hook.
- Default values: `primary_color = "#06b6d4"`, `date_format = "MM/DD/YYYY"`, `time_format = "12h"`.
- The display name defaults to the `name` field provided during registration.

### Deactivated Users

- Deactivated users have `user.is_active = false`.
- The Better-Auth `signIn` hook checks `is_active` before creating a session — throws: "Your account has been deactivated. Contact an administrator."
- Deactivation also revokes all active sessions via `auth.api.revokeUserSessions({ userId })`.

---

## Business Logic Rules

### Channel Rules

| Action                  | Permitted For                 |
| ----------------------- | ----------------------------- |
| Create channel          | Any authenticated user        |
| Edit name/description   | Channel owner or global admin |
| Change public ↔ private | Channel owner or global admin |
| Archive channel         | Channel owner or global admin |
| Invite to channel       | Channel owner or global admin |
| Remove member           | Channel owner or global admin |
| Join public channel     | Any authenticated user        |
| Leave channel           | Any member (not sole owner)   |
| Delete channel          | Global admin only             |
| Browse public channels  | Any authenticated user        |

- The **`#general` channel is protected**: it cannot be archived or deleted. This is enforced in the mutator, not just the UI.
- All new users are automatically added to `#general` when they register.
- A channel creator automatically becomes the channel **owner** (`role = "owner"` in `channel_members`).
- Channel slugs are auto-generated from the name (lowercase, hyphens, no special chars) and must be unique.
- Private channels are **not visible** to non-members in the sidebar or the public channel browser.

### Direct Message Rules

| Action                | Permitted For                            |
| --------------------- | ---------------------------------------- |
| Start DM conversation | Any user (with any other workspace user) |
| Send DM               | Conversation participants only           |
| Edit DM               | Sender only                              |
| Delete DM             | Sender only (soft delete)                |
| View DM history       | Conversation participants only           |
| Admin read access     | **No** — DMs are private from all admins |

- Only one conversation may exist per user pair — enforced by the `UNIQUE(user1_id, user2_id)` constraint and `CHECK(user1_id < user2_id)`.
- When opening a DM, the `updateDmLastRead` mutator is called to clear the unread indicator.

### Messaging Rules

- Messages are stored as TipTap JSON (`jsonb`), never plain text or HTML.
- Message IDs are `nanoid()` strings generated client-side before calling the mutator.
- Editing a message updates `content` and `updated_at`. An "edited" indicator is shown in the UI.
- Deletion is always a soft delete (`is_deleted = true`). Content is replaced with placeholder text.
- A user can delete their own messages. Channel owners and global admins can delete any message in their channel.
- The message composer submits on **Enter** and inserts a newline on **Shift+Enter**.

### Admin Rules

- Global admin role: `user.role = "admin"`.
- Only one admin check exists — `role = "admin"` — there are no intermediate roles.
- An admin cannot demote themselves if they are the sole remaining admin.
- Admin views (user list, all channels) query Drizzle directly (server loaders), not Zero — they do not need real-time sync.
- Invite tokens are `nanoid(32)`, stored in `invitations`, expire after 7 days.
- If SMTP env vars are not set, email sending is skipped silently and the invite URL is logged to the server console instead.

---

## Environment Variables

All required env vars must be present in `.env.example` (no values). Never commit `.env`.

```
# App
BETTER_AUTH_SECRET=        # min 32 chars, generate: openssl rand -base64 32
BETTER_AUTH_URL=           # e.g. http://localhost:3000
VITE_BETTER_AUTH_URL=      # same value, exposed to client

# Database
DATABASE_URL=              # postgresql://user:pass@localhost:5432/db (host-facing)

# Zero
ZERO_UPSTREAM_DB=          # postgresql://user:pass@postgres:5432/db (Docker internal)
ZERO_AUTH_SECRET=          # shared secret, generate: openssl rand -base64 32
ZERO_ADMIN_PASSWORD=       # zero-cache admin password, generate: openssl rand -base64 16
VITE_ZERO_SERVER_URL=      # e.g. http://localhost:4848

# Email (optional — invite emails)
SMTP_HOST=
SMTP_PORT=
SMTP_USER=
SMTP_PASS=
SMTP_FROM=
```

Note: `DATABASE_URL` uses `localhost` (host machine reaches Docker). `ZERO_UPSTREAM_DB` uses `postgres` (Docker service name, for container-to-container communication).

---

## Docker Compose

Two services:

- **`postgres`** — `postgres:17`, `wal_level=logical`, port `5432`, persistent volume `postgres_data`, health check via `pg_isready`
- **`zero-cache`** — `rocicorp/zero`, port `4848`, `depends_on: postgres` with `service_healthy` condition

Start: `docker compose up -d`
Verify WAL: `docker compose exec postgres psql -U <user> -c "SHOW wal_level;"`

---

## User Preferences

| Preference      | Type   | Default                | Options                                  |
| --------------- | ------ | ---------------------- | ---------------------------------------- |
| `display_name`  | string | From registration name | 2–50 chars, required                     |
| `primary_color` | hex    | `#06b6d4`              | Any valid hex color                      |
| `date_format`   | enum   | `MM/DD/YYYY`           | `MM/DD/YYYY`, `DD/MM/YYYY`, `YYYY-MM-DD` |
| `time_format`   | enum   | `12h`                  | `12h`, `24h`                             |

- `primary_color` is applied as `--primary` CSS variable on `:root` at app init and immediately on change.
- `--primary-foreground` is derived from the color's luminance (dark color → light text, light color → dark text).
- Preferences are stored in `user_preferences` table and synced via Zero.

---

## TipTap Editor

### Extensions

| Extension           | Package                                 | Purpose                                                |
| ------------------- | --------------------------------------- | ------------------------------------------------------ |
| `StarterKit`        | `@tiptap/starter-kit`                   | Bold, italic, strike, code, breaks, lists, blockquotes |
| `Underline`         | `@tiptap/extension-underline`           | Underline                                              |
| `CodeBlockLowlight` | `@tiptap/extension-code-block-lowlight` | Syntax-highlighted code blocks                         |
| `Mention`           | `@tiptap/extension-mention`             | @user autocomplete                                     |
| `Emoji`             | `@tiptap/extension-emoji`               | Emoji picker + `:shortcode:`                           |
| `Placeholder`       | `@tiptap/extension-placeholder`         | Input hint text                                        |
| `Link`              | `@tiptap/extension-link`                | Auto-detect URLs                                       |

### Behavior

- **Enter** submits the message; **Shift+Enter** inserts a newline.
- @mention autocomplete in channels is scoped to **channel members only**. In DMs it shows all workspace users.
- Content is serialized to TipTap JSON before calling the mutator. It is rendered back to HTML via `generateHTML()` from `@tiptap/html`.
- Consecutive messages from the same user within 5 minutes are displayed in **compact mode** (no repeated avatar/name).

---

## Development Workflow

```bash
# Start infrastructure
docker compose up -d

# Install dependencies
bun install

# Run migrations
bun run db:migrate

# Seed default channels
bun run db:seed

# Start dev server
bun run dev

# Type check
bunx tsc --noEmit

# Format all files
bun run format

# Generate a new migration after schema changes
bun run db:generate
```

### Every Phase Ends With

1. `bunx tsc --noEmit` — zero TypeScript errors
2. `bun run format:check` — all files Prettier-compliant
3. All acceptance criteria in the phase plan file checked off

---

## Phase Reference

| Phase | Focus                          | Plan File                             |
| ----- | ------------------------------ | ------------------------------------- |
| 0     | Scaffold, Bun, TypeScript      | `plans/phase-00-project-init.md`      |
| 1     | Docker, Drizzle config         | `plans/phase-01-infrastructure.md`    |
| 2     | Full schema + migrations       | `plans/phase-02-database-schema.md`   |
| 3     | Better-Auth + login/register   | `plans/phase-03-authentication.md`    |
| 4     | Zero schema, endpoints, client | `plans/phase-04-zero-sync.md`         |
| 5     | Sidebar, shell layout          | `plans/phase-05-layout-navigation.md` |
| 6     | Channel CRUD + membership      | `plans/phase-06-channels.md`          |
| 7     | TipTap editor + messaging      | `plans/phase-07-messaging.md`         |
| 8     | 1-on-1 DM conversations        | `plans/phase-08-direct-messages.md`   |
| 9     | Profile + color + formats      | `plans/phase-09-user-preferences.md`  |
| 10    | Invite/remove users, admin UI  | `plans/phase-10-administration.md`    |
