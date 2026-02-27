# Business Logic Issues

---

## ISSUE-03 — `channels.create` Lacks a Server-Side Guard

**Severity:** MEDIUM
**File:** `src/zero/mutators.ts` lines 160–192
**Category:** Security / Auth / ZeroSync

### Description

The `channels.create` mutator has no `if (tx.location === "server") { ... }` guard
around its critical path. Without a server-side check, duplicate-slug conflicts
surface as raw Postgres UNIQUE constraint errors rather than user-friendly messages.
The mutator also does not verify that the `id` and `memberId` values provided by
the client are valid nanoid strings.

### Recommended Fix

Add a server-side guard that:

1. Checks for slug uniqueness before attempting the insert.
2. Validates `id` and `memberId` are non-empty strings.

```ts
if (tx.location === "server") {
    const [existing] = await tx.run(tx.query.channels.where("slug", "=", input.slug).limit(1));
    if (existing) throw new Error(`A channel with slug "${input.slug}" already exists`);
}
```

---

## ISSUE-09 — TOCTOU Race in First-User-Is-Admin Hook

**Severity:** MEDIUM
**File:** `src/lib/auth.ts` lines 38–48
**Category:** BusinessLogic / Auth

### Description

The after-hook that promotes the first registered user to admin reads the count of
active users **after** the new user has been inserted. If two users register at
exactly the same time during initial workspace setup, both could see a count of 1
(each in their own transaction) and both would receive admin role.

### Recommended Fix

This is low-risk (only affects first startup), but can be hardened by using an
advisory lock or an atomic conditional update:

```sql
-- Only promote to admin if exactly 1 active, non-system user exists
UPDATE "user" SET role = 'admin'
WHERE id = $userId
  AND (SELECT COUNT(*) FROM "user" WHERE is_active = true) = 1;
```

As a pragmatic alternative, document this as an accepted startup edge case in
a code comment.

---

## ISSUE-19 — Channel Slug Not Updated When Channel Is Renamed

**Severity:** LOW
**File:** `src/components/channels/ChannelSettingsPanel.tsx` lines 99–103, 127–148
**Category:** BusinessLogic

### Description

When a channel name is changed via the settings panel, the `channels.update`
mutator receives the new `name` but does **not** update the channel's `slug`.
The `toSlug(name)` value is computed on line 99 but never sent to the mutator.
This means after a rename the channel URL slug permanently reflects the original
name.

### Recommended Fix

Decide on and document a policy:

- **Option A (Immutable slugs):** Add a comment in the settings panel explaining
  slugs are permanent after creation. Show the current slug read-only in the UI.
- **Option B (Mutable slugs):** Add `slug` to the `channels.update` mutator input
  schema, update it in the DB, and redirect the user to the new channel URL after
  saving. Ensure uniqueness is checked server-side.

---

## ISSUE-26 — Deactivation Revokes Sessions via Direct DB Delete

**Severity:** MEDIUM
**File:** `src/components/admin/UserManagementPanel.tsx` lines 112–123
**Category:** BusinessLogic / Auth

### Description

The `deactivateUser` server function revokes sessions by executing a direct
`DELETE FROM session WHERE userId = ?` Drizzle query. CLAUDE.md specifies:

> "Deactivation also revokes all active sessions via `auth.api.revokeUserSessions({ userId })`."

Using the Better-Auth API ensures any future session lifecycle logic (refresh token
invalidation, audit logging, etc.) is honoured. The direct delete bypasses it.

### Recommended Fix

```ts
// Replace:
await db.delete(sessionTable).where(eq(sessionTable.userId, userId));

// With:
await auth.api.revokeUserSessions({ body: { userId } });
```

---

## ISSUE-28 — Inconsistent Invite URL Source

**Severity:** MEDIUM
**File:** `src/components/admin/InvitationPanel.tsx` lines 95, 312
**Category:** BusinessLogic / Security

### Description

The invite URL is constructed in two different places with two different bases:

- **Server function** (`createInvitation`, line 95): uses `process.env.BETTER_AUTH_URL`
- **Client UI** (line 312): uses `window.location.origin`

If `BETTER_AUTH_URL` is misconfigured or differs from the actual public hostname,
the URL logged to the server console (when email is disabled) and the URL shown
in the admin UI will not match.

### Recommended Fix

Use the URL returned by the server function as the single source of truth. The
`createInvitation` function already returns `inviteUrl`. Use that value when
displaying the "copy link" fallback in the UI instead of constructing it from
`window.location.origin`.

---

## ISSUE-30 — `channels.updatedAt` Missing `.$onUpdate()`

**Severity:** MEDIUM
**File:** `src/db/schema/channels.ts` line 15
**Category:** BusinessLogic / Database

### Description

The `updatedAt` column is declared as `.defaultNow()` but does not use
`.$onUpdate(() => new Date())`. This means any direct Drizzle update that does not
explicitly set `updatedAt` (e.g., `archiveChannel`, `unarchiveChannel` in the admin
panel) will leave `updatedAt` with its creation-time value, making it useless as a
"last modified" indicator.

Zero mutations explicitly pass `updatedAt: Date.now()` so they are unaffected, but
the inconsistency is fragile.

### Recommended Fix

```ts
updatedAt: timestamp("updated_at").defaultNow().$onUpdate(() => new Date()).notNull(),
```

---

## ISSUE-31 — `messages.updatedAt` and `direct_messages.updatedAt` Missing `.$onUpdate()`

**Severity:** MEDIUM
**File:** `src/db/schema/messages.ts` line 16, `src/db/schema/direct-messages.ts` line 16
**Category:** BusinessLogic / Database

### Description

Same problem as ISSUE-30. Drizzle updates that do not explicitly pass `updatedAt`
(e.g., future admin operations, migration scripts) will silently leave the field
stale.

### Recommended Fix

```ts
// In messages.ts and direct-messages.ts:
updatedAt: timestamp("updated_at").defaultNow().$onUpdate(() => new Date()).notNull(),
```

After adding `.$onUpdate()`, run `bun run db:generate` to create a migration.
(The migration will be a no-op for existing rows but ensures future inserts behave
correctly.)

---

## ISSUE-32 — `invitations.invitedBy` Is `notNull` + `onDelete: "set null"` Conflict

**Severity:** LOW
**File:** `src/db/schema/invitations.ts` lines 7–9
**Category:** BusinessLogic / Database

### Description

The schema declares:

```ts
invitedBy: text("invited_by")
    .references(() => userTable.id, { onDelete: "set null" })
    .notNull();
```

This is self-contradictory: if the referenced user is deleted, Postgres will attempt
to set `invited_by` to `null`, but the `NOT NULL` constraint will reject it, causing
a foreign-key constraint error on user deletion.

### Recommended Fix

Choose one of:

- **Allow null** (preserves invite history even after admin deletion):
  Remove `.notNull()` and update the Zero schema / app code to handle `invitedBy`
  being null.
- **Restrict deletion** (preferred for admin accountability):
  Change to `{ onDelete: "restrict" }` so an admin with outstanding invitations
  cannot be deleted until the invitations are cancelled or expired.

---

## ISSUE-36 — `conversationId` Missing from `DmMessageList` Effect Deps

**Severity:** LOW
**File:** `src/components/dm/DmMessageList.tsx` lines 58–64
**Category:** BusinessLogic / React

### Description

The `useEffect` that calls `updateLastRead` suppresses the `conversationId`
dependency with an `eslint-disable` comment. If the user navigates between DM
conversations and the Zero status is already `"complete"` for the new conversation
(because the data was cached), the effect does not re-fire and the unread indicator
is not cleared for the new conversation.

### Recommended Fix

Include `conversationId` in the dependency array:

```ts
}, [dmStatus.type, conversationId, scrollToBottom, zero]);
```

---

## ISSUE-37 — Unread Dot Shows on Empty DM Conversations

**Severity:** LOW
**File:** `src/layout/Sidebar.tsx` line 271
**Category:** BusinessLogic / UX

### Description

```ts
const hasUnread = myLastReadAt == null;
```

A newly created DM conversation (no messages yet) will immediately show the unread
dot for both participants because `lastReadAt` is null. The dot should only appear
when there are actual unread messages.

### Recommended Fix

Compare `myLastReadAt` against the `lastMessageAt` of the conversation (if tracked),
or against the timestamp of the latest message. If the DM conversations table gains
a `last_message_at` column (a common optimization), use that here.

Alternatively, initialise `lastReadAt` to `now()` when a conversation is first
created so that new, empty conversations appear as "read".

---

## ISSUE-38 — Scroll-to-Bottom Re-fires on `complete → unknown → complete`

**Severity:** LOW
**File:** `src/components/messaging/MessageList.tsx` lines 64–70
**Category:** BusinessLogic / UX

### Description

The initial scroll-to-bottom effect uses `messagesStatus.type` as its only
dependency. If the Zero query transitions through `complete → unknown → complete`
(possible during reconnection or query refresh), the effect fires again and
unexpectedly scrolls the user back to the bottom even if they were reading older
messages.

### Recommended Fix

Use a ref to ensure the effect only fires on the first `"complete"` transition:

```ts
const hasInitialScrolled = useRef(false);
useEffect(() => {
    if (messagesStatus.type === "complete" && !hasInitialScrolled.current) {
        hasInitialScrolled.current = true;
        scrollToBottom("instant");
    }
}, [messagesStatus.type, scrollToBottom]);
```

---

## ISSUE-44 — System Sentinel User Appears in Admin User List

**Severity:** MEDIUM
**File:** `src/db/seed.ts` lines 27–35; `src/components/admin/UserManagementPanel.tsx`
**Category:** BusinessLogic / Admin UX

### Description

The seed script inserts a system sentinel user (`email: "system@localhost"`,
`isActive: false`) that acts as the owner of the `#general` channel. The
`listUsers` admin server function does not filter this row, so the sentinel user
appears in the admin user management panel. An admin could accidentally try to
deactivate, promote, or demote it.

### Recommended Fix

Filter the sentinel by a stable identifier (its seeded ID or email) in `listUsers`:

```ts
.where(ne(userTable.email, "system@localhost"))
```

Or, more robustly, add a `is_system: boolean` column to the `user` table and
filter on that.
