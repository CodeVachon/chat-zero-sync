# Phase 4: Zero Sync

Install and configure Zero (`@rocicorp/zero`), define the Zero schema mirroring the Drizzle tables, implement the queries and mutate API endpoints, and wire up the Zero client provider in the React app.

---

## Prerequisites

- Phase 3 complete (auth working, session available in routes)
- `zero-cache` Docker service running and connected to Postgres
- All DB tables migrated

---

## Background

Zero uses a two-tier architecture:

1. **zero-cache** (server) — replicates Postgres via WAL into a local SQLite replica, serves ZQL queries to clients
2. **Zero client** — runs ZQL queries against zero-cache; sends mutations to the app's `/api/zero/mutate` endpoint which writes to Postgres via Drizzle; changes then flow back through zero-cache to all subscribed clients

The **queries endpoint** (`/api/zero/queries`) is the security boundary: it receives a query name + args from zero-cache, validates the caller's session, and returns a ZQL expression that may be further restricted based on permissions (e.g. user can only query channels they are a member of).

---

## Tasks

### Install Zero

- [ ] Install Zero: `bun add @rocicorp/zero`
- [ ] Confirm the installed version supports Postgres 17

### Zero Schema

- [ ] Create `src/zero/schema.ts`:
    - [ ] Define `users` table (id, name/display_name, role, email)
    - [ ] Define `userPreferences` table (userId, displayName, primaryColor, dateFormat, timeFormat)
    - [ ] Define `channels` table (id, name, slug, description, isPrivate, isArchived, createdBy, createdAt, updatedAt)
    - [ ] Define `channelMembers` table (id, channelId, userId, role, joinedAt)
    - [ ] Define `messages` table (id, channelId, userId, content, isDeleted, createdAt, updatedAt)
    - [ ] Define `dmConversations` table (id, user1Id, user2Id, createdAt)
    - [ ] Define `directMessages` table (id, conversationId, senderId, content, isDeleted, createdAt, updatedAt)
    - [ ] Use `.from("snake_case_name")` on each column to map DB column names to camelCase TS names
    - [ ] Define relationships:
        - [ ] `channels` → `messages` (one-to-many via `channelId`)
        - [ ] `channels` → `channelMembers` (one-to-many)
        - [ ] `channelMembers` → `users` (many-to-one via `userId`)
        - [ ] `messages` → `users` (many-to-one via `userId`)
        - [ ] `dmConversations` → `directMessages` (one-to-many)
        - [ ] `dmConversations` → `users` as `user1` and `user2` (many-to-one)
        - [ ] `directMessages` → `users` (many-to-one via `senderId`)
    - [ ] Wrap in `createSchema({ tables, relationships })`
    - [ ] Augment `DefaultTypes` interface for global type inference
    - [ ] Export `schema` and `Schema` type

### Zero Client

- [ ] Create `src/zero/client.ts`:
    - [ ] Initialize `Zero` instance with:
        - `server` pointing to zero-cache URL (`VITE_ZERO_SERVER_URL`)
        - `schema` from `src/zero/schema.ts`
        - `auth` callback that fetches a JWT from the app's `/api/zero/token` endpoint (signed with `ZERO_AUTH_SECRET`)
        - `userID` from the current Better-Auth session
    - [ ] Export the `zero` instance (singleton, created once per session)

### Zero Token Endpoint

- [ ] Create `src/routes/api/zero/token.ts`:
    - [ ] Requires authentication (redirect/401 if no session)
    - [ ] Signs a JWT with `{ sub: userId }` using `ZERO_AUTH_SECRET`
    - [ ] Returns `{ token: "<jwt>" }`
    - [ ] Token used by Zero client's `auth` callback to authenticate with zero-cache

### Queries Endpoint

- [ ] Create `src/routes/api/zero/queries.ts`:
    - [ ] Receives `{ queryName, args, userId }` from zero-cache
    - [ ] Validates the request is from zero-cache (using `ZERO_AUTH_SECRET` HMAC or shared secret header)
    - [ ] Implements named query resolvers:
        - [ ] `"channels"` — returns all public channels + private channels where user is a member
        - [ ] `"channelMessages"` — returns messages for a channel (caller must be a member)
        - [ ] `"channelMembers"` — returns members of a channel (caller must be a member)
        - [ ] `"dmConversations"` — returns conversations where user is user1 or user2
        - [ ] `"directMessages"` — returns messages for a conversation (caller must be a participant)
        - [ ] `"users"` — returns all users (display name, color — no sensitive fields)
        - [ ] `"userPreferences"` — returns the current user's own preferences
    - [ ] Returns a ZQL expression for each query
    - [ ] Rejects unknown query names with 400

### Mutate Endpoint

- [ ] Create `src/routes/api/zero/mutate.ts`:
    - [ ] Requires authentication
    - [ ] Accepts `{ mutationName, args }` in the request body
    - [ ] Implements named mutators using Drizzle:
        - **Messages**
            - [ ] `sendMessage` — insert into `messages` (validate user is channel member)
            - [ ] `editMessage` — update `messages.content` (validate user owns the message)
            - [ ] `deleteMessage` — set `messages.is_deleted = true` (validate user owns message OR is channel owner/admin)
        - **Direct Messages**
            - [ ] `sendDirectMessage` — insert into `direct_messages` (validate user is conversation participant)
            - [ ] `editDirectMessage` — update content (validate ownership)
            - [ ] `deleteDirectMessage` — soft delete (validate ownership)
        - **Channels**
            - [ ] `createChannel` — insert channel + add creator as owner member
            - [ ] `updateChannel` — edit name/description/privacy (validate channel owner/admin)
            - [ ] `archiveChannel` — set `is_archived = true` (validate channel owner/admin)
            - [ ] `joinChannel` — add caller to channel members (public channels only)
            - [ ] `leaveChannel` — remove caller from channel members (non-owner)
            - [ ] `inviteToChannel` — add a specific user to channel members (validate caller is owner/admin)
            - [ ] `removeFromChannel` — remove a member (validate caller is owner/admin)
        - **DM Conversations**
            - [ ] `createDmConversation` — create conversation between two users (enforce user1_id < user2_id)
        - **User Preferences**
            - [ ] `updateUserPreferences` — upsert `user_preferences` for the current user
    - [ ] All mutators validate input with Zod before executing
    - [ ] Return `{ success: true }` or `{ error: string }` with appropriate HTTP status

### React Provider

- [ ] Create `src/zero/ZeroProvider.tsx`:
    - [ ] Wraps children with Zero's React context provider
    - [ ] Initializes the Zero instance from `src/zero/client.ts` using the current session
    - [ ] Handles Zero connection state (connecting, connected, error)
    - [ ] Tears down Zero instance on logout
- [ ] Add `<ZeroProvider>` to the root `_app` layout (Phase 5)

### Custom Hooks

- [ ] Create `src/hooks/useZero.ts` — typed wrapper around Zero's `useZero()` hook
- [ ] Create `src/hooks/useQuery.ts` — typed wrapper around Zero's `useQuery()` hook

---

## File Structure After Phase 4

```
src/
  zero/
    schema.ts         ← Zero schema (mirrors DB)
    client.ts         ← Zero singleton instance
    ZeroProvider.tsx  ← React context provider
  hooks/
    useZero.ts
    useQuery.ts
  routes/
    api/
      zero/
        token.ts      ← JWT token endpoint
        queries.ts    ← named query resolver
        mutate.ts     ← named mutator handler
```

---

## Acceptance Criteria

- [ ] `zero-cache` container logs show successful replication from Postgres
- [ ] Zero client connects without errors in the browser (check browser console)
- [ ] Inserting a row directly in Postgres → visible in the Zero client within 1-2 seconds
- [ ] `sendMessage` mutator inserts a message, which appears in all connected clients
- [ ] `createChannel` mutator creates a channel and the creator becomes the owner member
- [ ] Unauthenticated requests to `/api/zero/mutate` return 401
- [ ] A user cannot query messages in a private channel they are not a member of
- [ ] `bunx tsc --noEmit` — zero type errors
