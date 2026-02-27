# Style & Cleanup Issues

These are DRY violations, dead code, UX polish gaps, and minor correctness issues
that do not pose security or data-integrity risks but should be resolved to keep
the codebase maintainable.

---

## ISSUE-20 — `toSlug` Utility Duplicated in Two Files

**Severity:** LOW
**Files:**

- `src/components/channels/ChannelSettingsPanel.tsx` lines 54–62
- `src/components/channels/CreateChannelModal.tsx` lines 24–32

### Description

The `toSlug` function is copy-pasted identically in both channel components.

### Recommended Fix

Extract to `src/lib/utils.ts` (or a dedicated `src/lib/channel-utils.ts`) and
import from both files:

```ts
// src/lib/channel-utils.ts
export function toSlug(name: string): string {
    return name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
}
```

---

## ISSUE-22 — `getInitials` / `initials` Duplicated 7 Times

**Severity:** LOW
**Files:**

- `src/components/layout/Sidebar.tsx` lines 34–41
- `src/components/layout/Topbar.tsx` lines 9–16
- `src/components/channels/ChannelMembersPanel.tsx` lines 39–46
- `src/components/channels/InviteToChannelModal.tsx` lines 37–44
- `src/components/messaging/MessageItem.tsx`
- `src/components/dm/NewDmModal.tsx`
- `src/components/admin/UserManagementPanel.tsx` lines 141–148

### Description

The function that converts a display name to 1–2 character initials is copy-pasted
across 7 files. Implementations are almost identical but differ in edge-case
handling (see ISSUE-27/41 for the `undefined` bug that exists in some copies).

### Recommended Fix

Extract a single canonical implementation to `src/lib/avatar-utils.ts`:

```ts
export function getInitials(name: string): string {
    return name
        .split(" ")
        .filter(Boolean)
        .map((w) => w[0] ?? "")
        .join("")
        .toUpperCase()
        .slice(0, 2);
}
```

Replace all 7 copies with an import from this utility. This also fixes the
`undefined` edge case (ISSUE-27/41) in one place.

---

## ISSUE-23 — Luminance Computation Duplicated

**Severity:** LOW
**Files:**

- `src/components/layout/Sidebar.tsx` (`isLightColor` function)
- `src/hooks/usePrimaryColor.ts` (`computeForeground` function)

### Description

Both locations implement the same WCAG relative luminance formula:
`(0.299 * r + 0.587 * g + 0.114 * b) / 255`.

### Recommended Fix

Extract to `src/lib/color-utils.ts`:

```ts
/** Returns true if the hex color is light enough to require dark text. */
export function isLightColor(hex: string): boolean {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.5;
}

/** Returns "#000000" or "#ffffff" based on background luminance. */
export function contrastForeground(hex: string): string {
    return isLightColor(hex) ? "#000000" : "#ffffff";
}
```

Update `Sidebar.tsx`, `usePrimaryColor.ts`, and ISSUE-24's `Topbar.tsx` to use this
shared utility.

---

## ISSUE-24 — DM Topbar Foreground Hardcoded to `#fff`

**Severity:** LOW
**File:** `src/components/layout/Topbar.tsx` line 72
**Category:** Style / UX

### Description

```ts
style={{ background: primaryColor, color: "#fff" }}
```

If `primaryColor` is a light colour (e.g., yellow `#FFD700`), the white text will
be nearly invisible against it.

### Recommended Fix

Use the shared `contrastForeground` utility from ISSUE-23:

```tsx
import { contrastForeground } from "@/lib/color-utils";

style={{ background: primaryColor, color: contrastForeground(primaryColor) }}
```

---

## ISSUE-25 — `AVATAR_COLORS` + `avatarColorForId` Duplicated

**Severity:** LOW
**Files:**

- `src/components/messaging/MessageItem.tsx` lines 36–59
- `src/components/dm/NewDmModal.tsx` lines 23–48

### Description

The same `AVATAR_COLORS` constant and `avatarColorForId` hash function are
copy-pasted in both files.

### Recommended Fix

Move both to `src/lib/avatar-utils.ts` (same file as ISSUE-22's `getInitials`):

```ts
export const AVATAR_COLORS = [...];

export function avatarColorForId(id: string): string {
    let hash = 0;
    for (const ch of id) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
    return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}
```

---

## ISSUE-21 — DM Sidebar Avatar Color Hardcoded to `#06b6d4`

**Severity:** LOW
**File:** `src/components/layout/Sidebar.tsx` line 257
**Category:** Style / UX

### Description

```ts
const otherColor = "#06b6d4";
```

Every DM conversation in the sidebar uses the same default cyan avatar for the
other participant. If the other user has a custom `primaryColor`, it is not
reflected here.

### Recommended Fix

Use the deterministic `avatarColorForId` function (extracted in ISSUE-25) to give
each user a consistent, unique avatar colour derived from their ID — without
needing to expose `primaryColor` via Zero:

```ts
import { avatarColorForId } from "@/lib/avatar-utils";
const otherColor = avatarColorForId(otherUser.id);
```

---

## ISSUE-35 — `justJoined` State Lost on Navigation

**Severity:** LOW
**File:** `src/routes/_app/channels/browse.tsx` lines 96–144
**Category:** BusinessLogic / UX

### Description

The browse page tracks which channels the current user just joined using a local
`Set` in component state. If the user navigates away and returns, this state resets
and the "View" button (shown for just-joined channels) disappears — the user may
not know they already joined.

### Recommended Fix

Derive the "already a member" state from the live `channelMembers` Zero query for
the current user rather than ephemeral local state. This gives accurate and
persistent membership status across navigations.

---

## ISSUE-39 — No Error Handling in `EditMessageComposer.handleSave`

**Severity:** LOW
**File:** `src/components/messaging/EditMessageComposer.tsx` lines 40–50
**Category:** UX / Error Handling

### Description

If the save mutation fails, the error is silently swallowed and the edit composer
remains open with no user-visible feedback.

### Recommended Fix

```ts
try {
    await zero.mutate(mutators.messages.edit(...));
    onSaved();
} catch (err) {
    console.error("Failed to save edit:", err);
    // Show a toast or inline error
}
```

---

## ISSUE-40 — No Error Handling in `MessageItem.handleDelete`

**Severity:** LOW
**File:** `src/components/messaging/MessageItem.tsx` lines 131–137
**Category:** UX / Error Handling

### Description

Delete fires as `void zero.mutate(...)` with no error handling. If the server
rejects the deletion (e.g., the user is no longer a channel member), nothing is
shown to the user.

### Recommended Fix

Wrap in try/catch and surface the error:

```ts
try {
    await zero.mutate(mutators.messages.delete({ id: message.id }));
} catch (err) {
    console.error("Failed to delete message:", err);
    // toast.error("Failed to delete message");
}
```

---

## ISSUE-42 — `createInvitation` Server Function Accepts Any String as Email

**Severity:** LOW
**File:** `src/components/admin/InvitationPanel.tsx` lines 76–77
**Category:** Validation

### Description

The server function's `inputValidator` is `(email: string) => email`, which accepts
any string without format validation. Client-side validation exists in the UI
component, but a direct API call bypasses it.

### Recommended Fix

Move email format validation into the server function:

```ts
.inputValidator(
    z.string().refine(
        (v) => v === "" || z.string().email().safeParse(v).success,
        { message: "Must be a valid email address or empty" }
    )
)
```

---

## ISSUE-43 — Admin Server Functions Accept Any String as `userId`

**Severity:** LOW
**File:** `src/components/admin/UserManagementPanel.tsx` (4 server functions)
**Category:** Validation

### Description

`promoteUser`, `demoteUser`, `deactivateUser`, and `reactivateUser` all use
`(userId: string) => userId` as their validator, which accepts empty strings or
any arbitrary value.

### Recommended Fix

Add a minimal Zod validator to each function:

```ts
.inputValidator(z.string().min(1, "userId is required"))
```

---

## ISSUE-45 — Undocumented eslint-disable in `ZeroProvider`

**Severity:** LOW
**File:** `src/zero/ZeroProvider.tsx` line 87
**Category:** Style / Maintainability

### Description

An `// eslint-disable-line react-hooks/exhaustive-deps` comment suppresses the
exhaustive-deps warning on the Zero client creation effect. The reason (`zero` is
intentionally omitted to avoid a close-on-change cycle) is not documented.

### Recommended Fix

Add an inline explanation:

```ts
// eslint-disable-next-line react-hooks/exhaustive-deps
// `zero` is intentionally omitted: including it would create a close/re-open
// cycle because the effect assigns to `zero` state, causing itself to re-run.
}, [userId, role]);
```

---

## ISSUE-46 — DevTools Rendered Unconditionally in Production

**Severity:** LOW
**File:** `src/routes/__root.tsx` lines 31–34
**Category:** Style / Production

### Description

`TanStackDevtools` and `TanStackRouterDevtoolsPanel` are rendered without a
`DEV`-mode guard, adding bundle weight and exposing internal router state to all
users in production.

### Recommended Fix

```tsx
{
    import.meta.env.DEV && (
        <>
            <TanStackDevtools initialIsOpen={false} />
            <TanStackRouterDevtoolsPanel router={router} />
        </>
    );
}
```

---

## ISSUE-47 — `"use client"` Next.js Directive in TanStack Start Project

**Severity:** LOW
**File:** `src/components/component-example.tsx` line 1
**Category:** Style / Cleanup

### Description

The file begins with `"use client"`, a Next.js App Router directive. This
directive is meaningless in TanStack Start and suggests the component was
scaffolded from a Next.js template. It will not cause a runtime error, but it
is misleading.

### Recommended Fix

Remove the `"use client"` directive from the file.

---

## ISSUE-48 — Unused Scaffold Files in Production Codebase

**Severity:** LOW
**Files:**

- `src/components/component-example.tsx`
- `src/components/example.tsx`

### Description

These files appear to be ShadCN scaffold examples demonstrating UI component
usage. They are not imported by any route or component in the application.

### Recommended Fix

Either:

- **Remove them** if they are no longer needed as a reference.
- **Move to `src/dev/`** or add to `.gitignore` if they are kept as a local
  scratchpad.

Running `bunx tsc --noEmit` will catch any import errors after deletion.
