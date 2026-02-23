# Phase 10: Administration

Build the admin panel for global administrators: user management (invite, deactivate, promote), channel oversight, and system health. Accessible only to users with `role = "admin"`.

---

## Prerequisites

- Phase 9 complete (all user features working)
- `invitations` table migrated (Phase 2)
- First registered user has admin role (Phase 3)

---

## Admin Capabilities

| Feature                         | Description                                                       |
| ------------------------------- | ----------------------------------------------------------------- |
| View all users                  | List all registered users with role, joined date, status          |
| Invite user (link)              | Generate a one-time invite link (7-day expiry)                    |
| Invite user (email)             | Send invite link via email to a specific address                  |
| Deactivate user                 | Prevent login, revoke sessions; user's content is preserved       |
| Reactivate user                 | Restore login access                                              |
| Promote to admin                | Grant `role = "admin"` to a member                                |
| Demote from admin               | Revoke admin role (cannot demote self if sole admin)              |
| View all channels               | See all channels (public and private) with stats                  |
| Edit any channel                | Override: edit name, description, privacy for any channel         |
| Archive any channel             | Archive a channel regardless of ownership                         |

---

## Tasks

### Admin Route Guard

- [ ] Update `src/routes/_app/admin/index.tsx`:
  - [ ] Loader: call `requireAdmin(context)` — redirects non-admins to `/` with a toast "Access denied"
  - [ ] Render `<AdminLayout>` with nav tabs: "Users", "Channels", "Invitations"

### Admin Layout

- [ ] Create `src/components/admin/AdminLayout.tsx`:
  - [ ] Page header: "Administration"
  - [ ] Tab navigation (ShadCN `Tabs`): Users | Channels | Invitations
  - [ ] Each tab renders its respective panel component
  - [ ] Admin badge/indicator in breadcrumb

### User Management Panel

- [ ] Create `src/components/admin/UserManagementPanel.tsx`:
  - [ ] Query all users via Drizzle server loader (not Zero — admin views don't need real-time sync)
  - [ ] Sortable, searchable table (ShadCN `Table`):
    - [ ] Columns: Avatar, Display Name, Email, Role, Status, Joined Date, Actions
  - [ ] **Role badge**: "Admin" (cyan) or "Member" (grey)
  - [ ] **Status badge**: "Active" (green) or "Deactivated" (red)
  - [ ] **Actions dropdown per row**:
    - [ ] Promote to Admin (members only) → confirm dialog
    - [ ] Demote from Admin (admins only, not self if sole admin) → confirm dialog
    - [ ] Deactivate (active users only) → confirm dialog with "User will be signed out"
    - [ ] Reactivate (deactivated users only)
  - [ ] **Deactivation implementation**:
    - [ ] Add `is_active boolean DEFAULT true` column to `user` table (new migration)
    - [ ] Revoke all sessions via Better-Auth: `auth.api.revokeUserSessions({ userId })`
    - [ ] Better-Auth sign-in should check `is_active` and reject deactivated users (custom hook)

### Invitation Panel

- [ ] Create `src/components/admin/InvitationPanel.tsx`:
  - [ ] **Create Invite section**:
    - [ ] Optional email field: if filled, invite is for a specific person
    - [ ] "Generate Invite Link" button → calls server action:
      1. Creates `invitations` row with `nanoid(32)` token, 7-day expiry
      2. If email provided, sends invite email (see below)
      3. Returns the full invite URL: `{BETTER_AUTH_URL}/invite/{token}`
    - [ ] Copy-to-clipboard button for the generated URL
    - [ ] Success message: "Invite link copied to clipboard" or "Invite sent to user@example.com"
  - [ ] **Active Invitations table**:
    - [ ] Lists all pending (not yet accepted, not expired) invitations
    - [ ] Columns: Email (or "Link invite"), Created By, Expires At, Actions
    - [ ] "Revoke" action per row → deletes the invitation record
  - [ ] **Invitation history**: collapsible section showing accepted/expired invitations

### Email Invite

- [ ] Create `src/lib/email.ts`:
  - [ ] Uses `nodemailer` (or `@react-email/components` + `resend` if preferred) to send emails
  - [ ] `sendInviteEmail({ to, inviteUrl, invitedByName })` function
  - [ ] Simple HTML template: "You've been invited to join [App Name]. Click here to accept: [button]"
  - [ ] SMTP config from env: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`
  - [ ] Graceful fallback: if SMTP not configured, log the invite URL to server console and skip email
- [ ] `bun add nodemailer` + `bun add -d @types/nodemailer`

### Channel Management Panel

- [ ] Create `src/components/admin/ChannelManagementPanel.tsx`:
  - [ ] Query all channels (public + private) via Drizzle server loader
  - [ ] Sortable table: Name, Type (Public/Private), Members, Created By, Status, Actions
  - [ ] **Actions dropdown per row**:
    - [ ] Edit → opens the standard `<ChannelSettingsPanel>` in admin mode (all fields unlocked)
    - [ ] Archive (non-archived channels, non-`#general`)
    - [ ] Unarchive (archived channels)
  - [ ] **`#general` protection**: Archive and Delete actions are disabled (tooltip: "Cannot archive the default channel")

### User Deactivation — Auth Hook

- [ ] In `src/lib/auth.ts`, add a `signIn` hook:
  - [ ] After credential verification, before session creation, check `user.is_active`
  - [ ] If `is_active = false`, throw an error: "Your account has been deactivated. Contact an administrator."
  - [ ] This error message should surface on the login page

### Admin Navigation

- [ ] Update sidebar footer dropdown (Phase 5) to show "Admin Panel" link only for admins
- [ ] Admin panel link navigates to `/admin`

---

## File Structure After Phase 10

```
src/
  components/
    admin/
      AdminLayout.tsx
      UserManagementPanel.tsx
      InvitationPanel.tsx
      ChannelManagementPanel.tsx
  lib/
    email.ts
  routes/
    _app/
      admin/
        index.tsx    ← fully implemented
```

---

## Drizzle Migration Required

- [ ] Add `is_active boolean DEFAULT true NOT NULL` to `user` table
- [ ] Run `bun run db:generate && bun run db:migrate`

---

## Acceptance Criteria

- [ ] Non-admin users cannot access `/admin` (redirect with toast)
- [ ] Admin can view all users in a sortable table
- [ ] Promoting a user to admin is reflected immediately (role badge updates)
- [ ] Deactivating a user revokes their active sessions (they are signed out)
- [ ] Deactivated users cannot log in (error message shown)
- [ ] Admin can generate an invite link and copy it to clipboard
- [ ] Visiting an invite link with a valid token shows the registration form
- [ ] Visiting an expired or already-used invite token shows an error page
- [ ] If SMTP is configured, invite email is sent; if not, invite URL logs to console
- [ ] Admin can archive any channel from the admin panel
- [ ] `#general` cannot be archived (action disabled with tooltip)
- [ ] `bunx tsc --noEmit` — zero type errors
