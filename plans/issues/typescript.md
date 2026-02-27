# TypeScript Issues

---

## ISSUE-02 — `tx: any` in Shared Auth Helper

**Severity:** LOW
**File:** `src/zero/mutators.ts` around line 426 (`assertChannelOwnerOrAdmin`)
**Category:** TypeScript

### Description

The `assertChannelOwnerOrAdmin` helper function uses `tx: any` with an
`// eslint-disable-next-line @typescript-eslint/no-explicit-any` suppression.
This shared function is called by multiple mutators, meaning the type hole
propagates across the entire authorization path.

### Recommended Fix

Import and use the Zero transaction type from `@rocicorp/zero`:

```ts
import type { ReadonlyJSONObject, Transaction } from "@rocicorp/zero";

async function assertChannelOwnerOrAdmin(
    tx: Transaction<Schema>,
    channelId: string,
    userId: string
): Promise<void> { ... }
```

If the Zero package does not export a usable transaction type directly, define a
minimal interface that covers the methods used:

```ts
interface ZeroTx {
    run<T>(query: unknown): Promise<T>;
    location: "client" | "server";
}
```

---

## ISSUE-10 — Unsafe `as` Cast on Request Body in Auth Hook

**Severity:** LOW
**File:** `src/lib/auth.ts` line 83
**Category:** TypeScript / Security

### Description

The sign-in after-hook reads the caller's email as:

```ts
const { email } = ctx.body as { email?: string };
```

This is an unchecked cast. If Better-Auth ever normalizes field names (e.g., from
`email` to `identifier`), this would silently return `undefined` and skip the
`isActive` check, allowing deactivated users to sign in.

### Recommended Fix

Use Zod for safe parsing:

```ts
const bodyResult = z.object({ email: z.string().optional() }).safeParse(ctx.body);
const email = bodyResult.success ? bodyResult.data.email : undefined;
if (!email) return; // can't check without email
```

---

## ISSUE-13 — `tx as any` in Zero Mutate Endpoint

**Severity:** LOW (known Zero API limitation)
**File:** `src/routes/api/zero/mutate.ts` line 78
**Category:** TypeScript

### Description

The mutate endpoint dispatches mutations via `tx: tx as any`. This is a known
limitation of the Zero API's current TypeScript bindings. The comment acknowledges
it, but it creates an untyped boundary in the security-critical dispatch path.

### Recommended Fix

Track the upstream Zero GitHub issue for proper transaction typing. When the Zero
package provides a usable `MutatorContext` or transaction type, remove the cast.
In the meantime, add a comment linking to the upstream issue:

```ts
// eslint-disable-next-line @typescript-eslint/no-explicit-any
// TODO: Remove when @rocicorp/zero exports MutatorTransaction type
// Tracking: https://github.com/rocicorp/zero/issues/XXX
const result = await fn(tx as any, input);
```

---

## ISSUE-14 — `args as any` in Zero Queries Endpoint

**Severity:** LOW (known Zero API limitation)
**File:** `src/routes/api/zero/queries.ts` line 69
**Category:** TypeScript

### Description

Same category as ISSUE-13 — `args as any` is used to pass Zero query arguments
due to incomplete type exports from `@rocicorp/zero`. Already has an eslint-disable
comment.

### Recommended Fix

Same as ISSUE-13: track and remove when upstream types are available.

---

## ISSUE-15 — `query: any` in `useQuery` Hook Implementation

**Severity:** LOW
**File:** `src/hooks/useQuery.ts` lines 56–57
**Category:** TypeScript

### Description

The implementation overload signature of `useQuery` uses `query: any` to unify
multiple typed overloads into a single implementation. This means the function body
has no type safety — misuse within the implementation would not be caught by the
compiler.

### Recommended Fix

Use a discriminated union or intersection type for the implementation parameter:

```ts
function useQuery(
    query:
        | QueryOrQueryRequest<Schema, TableName, ReturnType>
        | Falsy
): ResultType {
```

If the overloads have too many type parameters to unify cleanly, add an `unknown`
assertion at the boundary with a comment explaining the design:

```ts
// Implementation uses unknown because overloads cover all valid call sites
function useQuery(query: unknown) { ... }
```

---

## ISSUE-17 — Duplicated `onKeyDown` Ref Handling in `MentionList`

**Severity:** LOW
**File:** `src/components/messaging/MessageComposer.tsx` lines 76–129
**Category:** TypeScript / Style

### Description

The `MentionList` component manually handles two ref patterns (function ref vs
object ref) with duplicated `onKeyDown` logic in each branch. The component
effectively reimplements `useImperativeHandle` by hand, doubling the maintenance
surface.

### Recommended Fix

Refactor to use `React.forwardRef` + `useImperativeHandle`:

```tsx
const MentionList = React.forwardRef<MentionListRef, MentionListProps>(
    ({ items, command }, ref) => {
        const [selectedIndex, setSelectedIndex] = useState(0);

        useImperativeHandle(ref, () => ({
            onKeyDown: ({ event }: { event: KeyboardEvent }) => {
                if (event.key === "ArrowUp") { ... return true; }
                if (event.key === "ArrowDown") { ... return true; }
                if (event.key === "Enter") { ... return true; }
                return false;
            },
        }));

        return ( ... );
    }
);
MentionList.displayName = "MentionList";
```

---

## ISSUE-27 & ISSUE-41 — `initials`/`getInitials` `w[0]` Undefined on Empty Segments

**Severity:** LOW
**File:** `src/components/admin/UserManagementPanel.tsx` line 143; multiple other files
**Category:** TypeScript

### Description

In multiple `getInitials`/`initials` implementations throughout the codebase,
name strings are split and the first character is accessed directly:

```ts
name.split(" ").map((w) => w[0]);
```

When `name` contains consecutive spaces (e.g., `"John  Doe"`), `split(" ")` produces
an empty string segment. `""[0]` returns `undefined` in JavaScript, which coerces
to `"undefined"` when joined into a string, producing garbled initials.

### Recommended Fix

Filter empty segments before mapping:

```ts
name.split(" ")
    .filter(Boolean)
    .map((w) => w[0] ?? "")
    .join("")
    .toUpperCase()
    .slice(0, 2);
```

Also see ISSUE-22 — this function is duplicated 7 times; fixing it once in a shared
utility would resolve all instances simultaneously.

---

## ISSUE-33 — `user_preferences` Columns Not Marked `.notNull()`

**Severity:** LOW
**File:** `src/db/schema/user-preferences.ts`
**Category:** TypeScript / Database

### Description

Columns `primaryColor`, `dateFormat`, `timeFormat`, and `updatedAt` all have
`.default()` values but are not marked `.notNull()`. This means a Drizzle insert
with explicit `null` values bypasses the defaults. The Zero schema mirrors this with
`.optional()` columns, so the app must handle nulls with fallback values everywhere
these preferences are read.

### Recommended Fix

Add `.notNull()` to columns that always have meaningful defaults:

```ts
primaryColor: text("primary_color").default("#06b6d4").notNull(),
dateFormat: text("date_format").default("MM/DD/YYYY").notNull(),
timeFormat: text("time_format").default("12h").notNull(),
updatedAt: timestamp("updated_at").defaultNow().$onUpdate(() => new Date()).notNull(),
```

`displayName` may remain nullable (a user may not have set a custom name yet).

Run `bun run db:generate` after the schema change.

---

## ISSUE-34 — Unsafe `role as "owner" | "member"` Cast

**Severity:** LOW
**File:** `src/routes/_app/channels/$channelId.tsx` lines 150–151, 169–170
**Category:** TypeScript

### Description

Channel member role is cast from `string` (as returned by Zero) to a union type:

```tsx
currentUserChannelRole={(myMembership?.role as "owner" | "member" | null) ?? null}
```

If a new role value is introduced in the future, this cast would silently pass
the unknown value through to components that only handle `"owner"` and `"member"`.

### Recommended Fix

Use a type guard instead of a cast:

```ts
function asChannelRole(role: string | undefined | null): "owner" | "member" | null {
    if (role === "owner" || role === "member") return role;
    return null;
}

// Usage:
currentUserChannelRole={asChannelRole(myMembership?.role)}
```
