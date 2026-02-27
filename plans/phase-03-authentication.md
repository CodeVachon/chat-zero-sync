# Phase 3: Authentication

Configure Better-Auth with email/password credentials, mount the API route handler in TanStack Start, build the login and registration pages, and implement protected route guards. The first registered user is automatically promoted to the global admin role.

---

## Prerequisites

- Phase 2 complete (DB schema with `user.role` column)
- `bun add better-auth` already installed
- `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL` set in `.env`

---

## Tasks

### Better-Auth Server Config

- [ ] Create `src/lib/auth.ts`:
    - [ ] Initialize `betterAuth({ ... })`
    - [ ] Attach `drizzleAdapter(db, { provider: "pg" })`
    - [ ] Enable `emailAndPassword: { enabled: true }`
    - [ ] Disable email verification: `emailAndPassword: { requireEmailVerification: false }`
    - [ ] Add `database.generateId` using `nanoid()` for consistent UUID-like IDs
    - [ ] Add `hooks.after` on user creation to implement first-user-is-admin logic:
        ```ts
        // If no other users exist, set role = "admin" on the newly created user
        ```
    - [ ] Export `auth` instance
    - [ ] Export `Session` and `User` types

### First-User Admin Hook

- [ ] In the `after` hook for `createUser`:
    - [ ] Query `db.select().from(user).limit(2)` — if count is exactly 1 after insert, the new user is the first
    - [ ] Update `user.role = "admin"` for that user ID
- [ ] Write a test scenario (manual) confirming the first registered user gets `role: "admin"`

### API Route Handler

- [ ] Create `src/routes/api/auth/$.ts` (TanStack Start catch-all API route):
    ```ts
    import { auth } from "@/lib/auth";
    export const GET = ({ request }) => auth.handler(request);
    export const POST = ({ request }) => auth.handler(request);
    ```
- [ ] Verify the route is accessible at `http://localhost:3000/api/auth/get-session`

### Auth Client

- [ ] Create `src/lib/auth-client.ts`:
    ```ts
    import { createAuthClient } from "better-auth/react";
    export const authClient = createAuthClient({
        baseURL: import.meta.env.VITE_BETTER_AUTH_URL ?? "http://localhost:3000"
    });
    export const { signIn, signUp, signOut, useSession } = authClient;
    ```
- [ ] Ensure `VITE_BETTER_AUTH_URL` is set (or fallback to localhost)

### Session Provider / Server Context

- [ ] In TanStack Start's `src/router.tsx` or root loader, expose the current session via server context
- [ ] Create a `getSession` server function that calls `auth.api.getSession({ headers })`
- [ ] Make session available to all route loaders via `context.session`

### Protected Route Middleware

- [ ] Create a `_app` layout route at `src/routes/_app.tsx`:
    - [ ] Load session in `loader`
    - [ ] If no session, `redirect("/login")`
    - [ ] Pass session to child routes via context
- [ ] All authenticated routes will be children of `_app`

### Login Page

- [ ] Create `src/routes/login.tsx` (outside `_app` — public route):
    - [ ] Email + password form (ShadCN `Input`, `Button`, `Label`)
    - [ ] Call `authClient.signIn.email({ email, password })`
    - [ ] On success → redirect to `/`
    - [ ] On error → show inline error message (invalid credentials, etc.)
    - [ ] Link to `/register`
    - [ ] ShadCN Card layout, centered on screen

### Register Page

- [ ] Create `src/routes/register.tsx` (public route):
    - [ ] Display name, email, password, confirm password fields
    - [ ] Client-side validation: password match, min 8 chars
    - [ ] Call `authClient.signUp.email({ email, password, name: displayName })`
    - [ ] On success → redirect to `/` (auto-login after registration)
    - [ ] On error → show inline error (email already in use, etc.)
    - [ ] After sign-up, create a `user_preferences` row for the new user (via server action or hook)
    - [ ] Link to `/login`

### Invite-Based Registration

- [ ] Create `src/routes/invite/$token.tsx` (public route):
    - [ ] Load invitation by token on server: validate token exists, not expired, not already accepted
    - [ ] If invalid → show error page "Invalid or expired invite"
    - [ ] If valid → render registration form with email pre-filled (if invitation has email)
    - [ ] On successful registration, mark `invitations.accepted_at = now()` for the token

### Logout

- [ ] Add logout action accessible from the sidebar user menu (Phase 5):
    ```ts
    await authClient.signOut();
    router.navigate({ to: "/login" });
    ```

### Auth Utilities

- [ ] Create `src/lib/auth-utils.ts`:
    - [ ] `requireAuth(context)` — throws redirect if no session
    - [ ] `requireAdmin(context)` — throws redirect/403 if not admin
    - [ ] `getCurrentUser(context)` — returns typed session user

---

## File Structure After Phase 3

```
src/
  lib/
    auth.ts           ← Better-Auth server instance
    auth-client.ts    ← Better-Auth React client
    auth-utils.ts     ← requireAuth, requireAdmin helpers
  routes/
    login.tsx
    register.tsx
    invite/
      $token.tsx
    _app.tsx          ← protected layout root
    api/
      auth/
        $.ts          ← catch-all handler
```

---

## Acceptance Criteria

- [ ] `POST /api/auth/sign-up/email` creates a user in the DB
- [ ] First registered user has `role = "admin"` in `user` table
- [ ] Second registered user has `role = "member"`
- [ ] `POST /api/auth/sign-in/email` returns a session cookie
- [ ] Navigating to `/` without a session redirects to `/login`
- [ ] Navigating to `/` with a valid session renders the app layout
- [ ] Logout clears the session and redirects to `/login`
- [ ] `/invite/:validToken` loads the register form
- [ ] `/invite/:expiredToken` shows the invalid invite error page
- [ ] `bunx tsc --noEmit` — zero type errors
