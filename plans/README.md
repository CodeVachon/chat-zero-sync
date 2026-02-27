# Chat Zero Sync — Master Plan

A real-time Slack-like chat application built on TanStack Start, Zero Sync, and PostgreSQL 17.

---

## Technology Stack

| Layer            | Technology                                                      |
| ---------------- | --------------------------------------------------------------- |
| Framework        | TanStack Start + ShadCN (Nova style, Cyan theme, DM Sans font)  |
| Package Manager  | Bun                                                             |
| Database         | PostgreSQL 17 (Docker, `wal_level=logical`)                     |
| ORM              | Drizzle ORM                                                     |
| Auth             | Better-Auth (email/password, no email verification)             |
| Real-time Sync   | Zero (`@rocicorp/zero`) + `zero-cache` (Docker Compose service) |
| Rich Text Editor | TipTap                                                          |
| Icon Library     | Lucide React                                                    |

---

## Architecture

### Data Flow

```
┌─────────────────────────────────────────────────────┐
│                    Browser Client                    │
│  TanStack Start (React SSR/SPA)                      │
│                                                      │
│  ZQL queries ──────────────────────► zero-cache      │
│  mutations  ──► /api/mutate ──► Drizzle              │
│  auth       ──► /api/auth/* (Better-Auth)            │
└─────────────────────────────────────────────────────┘
                                           │
                              WAL logical replication
                                           │
                                    ┌──────────┐
                                    │ Postgres │
                                    │    17    │
                                    └──────────┘
                                           ▲
                        Drizzle mutations ─┘
```

### Docker Compose Services

| Service      | Image         | Port | Purpose                             |
| ------------ | ------------- | ---- | ----------------------------------- |
| `postgres`   | postgres:17   | 5432 | Primary database (WAL logical mode) |
| `zero-cache` | rocicorp/zero | 4848 | Zero replication + sync server      |

---

## Domain Model

### Roles

- **Global Admin** — full access; first registered user is automatically promoted
- **Channel Owner** — user who created the channel; can edit/archive/invite
- **Member** — standard user

### Workspace

Single-workspace application. All users share one space.

### Invitation Flow

- Admin generates a one-time invite link (copied to clipboard) **or** sends an email invite
- Invite tokens stored in `invitations` table with expiry
- Visiting `/invite/:token` pre-fills registration and marks the invite accepted

---

## Database Schema Overview

### Better-Auth managed tables

| Table          | Purpose                            |
| -------------- | ---------------------------------- |
| `user`         | Core user record (+ `role` column) |
| `session`      | Active sessions                    |
| `account`      | OAuth / credential accounts        |
| `verification` | Email verification tokens (unused) |

### Application tables

| Table              | Key Columns                                                                           |
| ------------------ | ------------------------------------------------------------------------------------- |
| `user_preferences` | `user_id` (PK/FK), `display_name`, `primary_color`, `date_format`, `time_format`      |
| `channels`         | `id` (uuid), `name`, `slug`, `description`, `is_private`, `created_by`, `is_archived` |
| `channel_members`  | `channel_id`, `user_id`, `role` (owner \| member)                                     |
| `messages`         | `id` (nanoid), `channel_id`, `user_id`, `content` (jsonb), `is_deleted`               |
| `dm_conversations` | `id` (uuid), `user1_id`, `user2_id`; unique pair constraint                           |
| `direct_messages`  | `id` (nanoid), `conversation_id`, `sender_id`, `content` (jsonb), `is_deleted`        |
| `invitations`      | `id`, `email?`, `invited_by`, `token` (unique), `expires_at`, `accepted_at`           |

> **Note:** `messages` and `direct_messages` use `nanoid()` for client-generated IDs, which is required by Zero for optimistic mutations.

---

## Zero Sync Notes

- Zero replicates Postgres → a local SQLite replica via logical WAL replication
- Clients run ZQL queries against the SQLite replica (not Postgres directly)
- Mutations flow: client → `/api/zero/mutate` → Drizzle → Postgres → zero-cache → all clients
- The `/api/zero/queries` endpoint validates the Better-Auth session and resolves named queries, acting as the security boundary (private channels only visible to members)
- Schema changes follow Zero's expand/migrate/contract pattern

---

## User Preferences

- **Display Name** — overrides the email-derived name in all UI
- **Primary Color** — persisted as hex; applied as `:root { --primary: ... }` on load
- **Date Format** — `MM/DD/YYYY`, `DD/MM/YYYY`, or `YYYY-MM-DD`
- **Time Format** — 12-hour or 24-hour

---

## TipTap Editor Features

- Bold, Italic, Underline
- Code blocks (with syntax highlighting via lowlight)
- Ordered and unordered lists
- Blockquotes
- `@mention` user autocomplete (scoped to channel members)
- Emoji picker (`:shortcode:` and picker UI)
- Submit on **Enter** / newline on **Shift+Enter**

Content is stored as TipTap JSON (`jsonb`) and rendered with `generateHTML` for display.

---

## Phases

| Phase | File                                                             | Focus                          | Status      |
| ----- | ---------------------------------------------------------------- | ------------------------------ | ----------- |
| 0     | [phase-00-project-init.md](./phase-00-project-init.md)           | Scaffold, Bun, TypeScript      | Not started |
| 1     | [phase-01-infrastructure.md](./phase-01-infrastructure.md)       | Docker, Drizzle config         | Not started |
| 2     | [phase-02-database-schema.md](./phase-02-database-schema.md)     | Full schema + migrations       | Not started |
| 3     | [phase-03-authentication.md](./phase-03-authentication.md)       | Better-Auth + login/register   | Not started |
| 4     | [phase-04-zero-sync.md](./phase-04-zero-sync.md)                 | Zero schema, endpoints, client | Not started |
| 5     | [phase-05-layout-navigation.md](./phase-05-layout-navigation.md) | Sidebar, shell layout          | Not started |
| 6     | [phase-06-channels.md](./phase-06-channels.md)                   | Channel CRUD + membership      | Not started |
| 7     | [phase-07-messaging.md](./phase-07-messaging.md)                 | TipTap editor + message thread | Not started |
| 8     | [phase-08-direct-messages.md](./phase-08-direct-messages.md)     | 1-on-1 DM conversations        | Not started |
| 9     | [phase-09-user-preferences.md](./phase-09-user-preferences.md)   | Profile + color + formats      | Not started |
| 10    | [phase-10-administration.md](./phase-10-administration.md)       | Invite/remove users, admin UI  | Not started |
