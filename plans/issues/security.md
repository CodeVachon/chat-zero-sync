# Security Issues

---

## ISSUE-06 — `email` Exposed in Zero `users` Table Schema

**Severity:** HIGH
**File:** `src/zero/schema.ts` line 14
**Category:** Security / ZeroSync

### Description

The Zero `users` table definition includes `email: string()`. Because Zero replicates
all columns of a table to every client that receives a row, every authenticated user
in the workspace receives the email addresses of all other users in real time.

CLAUDE.md explicitly states:

> "The `users` query returns display name and primary color only — **never** expose
> email, password hash, or session tokens via Zero queries."

### Recommended Fix

Remove `email: string()` from the Zero `users` table in `src/zero/schema.ts`.

```ts
// BEFORE
const users = table("user", {
    id: string(),
    name: string(),
    email: string(), // <-- remove this
    role: string(),
    isActive: boolean().from("is_active")
});

// AFTER
const users = table("user", {
    id: string(),
    name: string(),
    role: string(),
    isActive: boolean().from("is_active")
});
```

> Note: After removing this column, fix ISSUE-07 and ISSUE-08, which depend on it.

---

## ISSUE-07 — `users` Zero Query Returns Email to All Clients

**Severity:** HIGH
**File:** `src/zero/queries.ts` line 22
**Category:** Security / ZeroSync

### Description

The `users` query definition returns all columns of the `users` Zero table (which
currently includes `email` — see ISSUE-06). This means the live Zero sync stream
sends every workspace user's email to every connected client.

### Recommended Fix

Fix ISSUE-06 first (remove `email` from the Zero schema). The query itself does not
need structural changes — fixing the schema is sufficient.

If any server-side feature genuinely needs to look up a user by email, it must use
a Drizzle query in a server function, not Zero.

---

## ISSUE-08 — `InviteToChannelModal` Searches Users by Email

**Severity:** MEDIUM
**File:** `src/components/channels/InviteToChannelModal.tsx` line 72
**Category:** Security / PII

### Description

The invite modal filters users using:

```ts
.filter(u => u.name.toLowerCase().includes(q) || u.email?.toLowerCase().includes(q))
```

This exposes email addresses in the UI search results to any channel owner or admin,
and relies on `email` being present in the Zero `users` query (see ISSUE-06/07).

Searching or displaying other users' emails is a PII leak, even for channel owners.

### Recommended Fix

Remove the `u.email` branch from the search filter. Search by display name only:

```ts
.filter(u => u.name.toLowerCase().includes(q))
```

If the email lookup exists to help disambiguate users with the same display name,
add a server-side lookup endpoint that accepts a display name and returns a masked
email (e.g., `j***@example.com`) for admin use only.

---

## ISSUE-11 — `acceptInvitation` Does Not Re-validate the Invite

**Severity:** HIGH
**File:** `src/routes/invite/$token.tsx` lines 47–54
**Category:** Security / Auth

### Description

The `acceptInvitation` server function receives an `invitationId` string from the
client and marks it as accepted without verifying:

1. That the invitation is still pending (not already accepted or expired).
2. That the email used for registration matches the invitation's intended recipient.
3. That the caller is the user who just registered (the function runs server-side
   in a session context, but it doesn't tie the invitationId to the session user).

An authenticated user could call this endpoint with any invitation ID they find or
guess, marking arbitrary pending invitations as used.

### Recommended Fix

Re-query and re-validate inside the server function before updating:

```ts
const [invite] = await db
    .select()
    .from(invitations)
    .where(
        and(
            eq(invitations.id, invitationId),
            isNull(invitations.acceptedAt),
            gt(invitations.expiresAt, new Date())
        )
    )
    .limit(1);

if (!invite) throw new Error("Invitation not found or already used");

// If invite was targeted at a specific email, verify it matches the registrant
if (invite.email && invite.email !== registeredUserEmail) {
    throw new Error("Email does not match invitation");
}
```

---

## ISSUE-12 — Race Condition Between `signUp` and `acceptInvitation`

**Severity:** MEDIUM
**File:** `src/routes/invite/$token.tsx` lines 92–119
**Category:** Security / BusinessLogic

### Description

The invite flow calls `signUp.email(...)` and then `acceptInvitation(...)` as two
separate operations. If `signUp` succeeds but `acceptInvitation` fails (network
error, DB contention, server restart), the user account is created but the
invitation row is never marked accepted. A second person could then re-use the
same invite link to create another account.

### Recommended Fix

Move invitation acceptance into the Better-Auth `createUser` after-hook by passing
the invitation token in user metadata, so both operations happen atomically on
the server. Alternatively, mark the invitation as "claimed" (an in-progress state)
before calling `signUp`, and complete or roll back from there.

At minimum, add retry logic on the client: if `signUp` succeeds but
`acceptInvitation` fails, prompt the user to navigate to the invite URL again
rather than leaving them with a dangling state.

---

## ISSUE-18 — `dangerouslySetInnerHTML` Without DOMPurify

**Severity:** MEDIUM (HIGH when combined with ISSUE-01)
**File:** `src/components/messaging/MessageItem.tsx` lines 200–203
**Category:** Security / XSS

### Description

Message content is rendered via:

```tsx
<div dangerouslySetInnerHTML={{ __html: generateHTML(content, extensions) }} />
```

TipTap's `generateHTML()` converts its JSON document model to HTML. While TipTap
validates its own node/mark structure, it does **not** apply XSS sanitization to
the output HTML. A crafted TipTap JSON document (possible because message `content`
is validated with `z.any()` — see ISSUE-01) could produce HTML containing inline
event handlers or `<script>` tags.

### Recommended Fix

**Step 1 — Fix ISSUE-01** to ensure invalid TipTap JSON cannot be stored.

**Step 2 — Add DOMPurify** as a defence-in-depth sanitization layer:

```bash
bun add dompurify
bun add -d @types/dompurify
```

```tsx
import DOMPurify from "dompurify";

// In the render function:
const rawHtml = generateHTML(content, extensions);
const safeHtml = DOMPurify.sanitize(rawHtml, {
    ALLOWED_TAGS: [
        "p",
        "strong",
        "em",
        "s",
        "code",
        "pre",
        "ul",
        "ol",
        "li",
        "blockquote",
        "a",
        "span",
        "br",
        "h1",
        "h2",
        "h3"
    ],
    ALLOWED_ATTR: ["href", "target", "rel", "class", "data-mention-id"]
});

<div dangerouslySetInnerHTML={{ __html: safeHtml }} />;
```

The same sanitization should be applied to `DmMessageItem.tsx` if it renders
message HTML.

---

## ISSUE-01 — Message Content Validated with `z.any()`

**Severity:** MEDIUM
**File:** `src/zero/mutators.ts` lines 22, 103 (send schemas); also edit schemas
**Category:** Security / Validation

### Description

The Zod schemas for `messages.send`, `messages.edit`, `directMessages.send`, and
`directMessages.edit` all use `content: z.any()`. This means any JSON payload
— valid or not — is accepted and written directly to the `jsonb` `content` column
without structural validation.

This creates two problems:

1. **Stored XSS** (when combined with ISSUE-18): malformed TipTap JSON could
   produce dangerous HTML via `generateHTML()`.
2. **Data integrity**: corrupt JSON stored in the DB could cause `generateHTML()`
   to throw at render time, breaking the message list for all channel members.

### Recommended Fix

Replace `z.any()` with a minimal TipTap document schema:

```ts
// Minimal TipTap document schema
const tiptapContentSchema = z
    .object({
        type: z.literal("doc"),
        content: z.array(z.record(z.string(), z.unknown())).optional(),
    })
    .passthrough();

// In each mutator schema:
content: tiptapContentSchema,
```

This guarantees the content has at least a `{ type: "doc" }` root node before
writing to the DB, without needing to validate the full TipTap node tree.
