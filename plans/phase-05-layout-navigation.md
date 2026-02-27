# Phase 5: App Layout & Navigation

Build the authenticated application shell: the sidebar with channel and DM navigation, the topbar, and the main content area. All feature-specific content (messages, channel views) will be slotted in during later phases.

---

## Prerequisites

- Phase 4 complete (Zero provider available, auth working)
- ShadCN components installed (sidebar, avatar, tooltip, dropdown-menu, etc.)

---

## Layout Structure

```
┌─────────────────────────────────────────────────────────┐
│  Sidebar (240px fixed)     │  Main Content Area          │
│ ┌────────────────────────┐ │ ┌─────────────────────────┐ │
│ │  Workspace Name        │ │ │  Topbar                 │ │
│ ├────────────────────────┤ │ │  (channel name, actions)│ │
│ │  Channels              │ │ ├─────────────────────────┤ │
│ │  ├ # general           │ │ │                         │ │
│ │  ├ # announcements     │ │ │  Message Thread         │ │
│ │  └ + New Channel       │ │ │  (scrollable)           │ │
│ ├────────────────────────┤ │ │                         │ │
│ │  Direct Messages       │ │ ├─────────────────────────┤ │
│ │  ├ @ Alice             │ │ │  Message Composer       │ │
│ │  └ + New DM            │ │ │  (TipTap editor)        │ │
│ ├────────────────────────┤ │ └─────────────────────────┘ │
│ │  [avatar] You    [⚙]  │ │                             │
│ └────────────────────────┘ │                             │
└─────────────────────────────────────────────────────────┘
```

---

## Tasks

### Root App Layout

- [ ] Update `src/routes/_app.tsx`:
    - [ ] Load session + user preferences (display name, primary color)
    - [ ] Apply user's `primary_color` as `:root { --primary: ... }` via inline style on a wrapper div
    - [ ] Render `<ZeroProvider>` wrapping the entire layout
    - [ ] Render `<AppShell>` component (sidebar + main area)

### AppShell Component

- [ ] Create `src/components/layout/AppShell.tsx`:
    - [ ] Fixed sidebar (240px) + flexible main content using CSS Grid or Flexbox
    - [ ] Pass `<Outlet />` into the main content slot
    - [ ] Handle sidebar open/closed state for mobile (drawer behavior)

### Sidebar Component

- [ ] Create `src/components/layout/Sidebar.tsx`:
    - [ ] **Workspace header** — app name ("Chat Zero Sync" or configurable)
    - [ ] **Channels section**:
        - [ ] Section label "Channels" with a `+` icon button (opens Create Channel modal, Phase 6)
        - [ ] List of channels the user is a member of (via Zero query)
        - [ ] Each item: `#` icon, channel name, unread badge (placeholder for now)
        - [ ] Active channel highlighted
        - [ ] Tooltip on hover showing channel description
    - [ ] **Direct Messages section**:
        - [ ] Section label "Direct Messages" with a `+` icon button (opens New DM modal, Phase 8)
        - [ ] List of DM conversations (other user's display name)
        - [ ] Each item: avatar (colored by their primary color), name, unread badge (placeholder)
        - [ ] Active DM highlighted
    - [ ] **User footer**:
        - [ ] Avatar circle (initials, colored by `primary_color`)
        - [ ] Display name
        - [ ] Settings gear icon → dropdown menu:
            - [ ] "Profile & Preferences" → `/settings/profile`
            - [ ] "Admin Panel" → `/admin` (visible only if user is admin)
            - [ ] Separator
            - [ ] "Sign Out" → logout action

### Topbar Component

- [ ] Create `src/components/layout/Topbar.tsx`:
    - [ ] Channel view: `# channel-name` + description (truncated) + member count badge
    - [ ] DM view: avatar + display name
    - [ ] Right-side actions slot (for future: search, member list toggle)

### Navigation Routing

- [ ] Create `src/routes/_app/index.tsx`:
    - [ ] Loader: fetch user's first channel membership, redirect to `/channels/:id`
    - [ ] Fallback: if no channels, redirect to `/channels/general` (always exists from seed)
- [ ] Create `src/routes/_app/channels/$channelId.tsx` (placeholder — implemented in Phase 6/7)
- [ ] Create `src/routes/_app/dm/$conversationId.tsx` (placeholder — implemented in Phase 8)
- [ ] Create `src/routes/_app/settings/profile.tsx` (placeholder — Phase 9)
- [ ] Create `src/routes/_app/admin/index.tsx` (placeholder — Phase 10)

### Empty States

- [ ] Channel view empty state: "Select a channel to start chatting"
- [ ] DM view empty state: "Select a conversation or start a new one"

### Responsive Behavior

- [ ] On mobile (< 768px): sidebar is hidden by default, toggle button in topbar reveals it as a slide-over drawer
- [ ] Use ShadCN `Sheet` component for mobile sidebar drawer
- [ ] On desktop: sidebar is always visible

### Loading States

- [ ] Sidebar channel/DM lists show skeleton loaders while Zero is initializing
- [ ] Use ShadCN `Skeleton` component

---

## File Structure After Phase 5

```
src/
  components/
    layout/
      AppShell.tsx
      Sidebar.tsx
      Topbar.tsx
  routes/
    _app.tsx                         ← updated with ZeroProvider + color injection
    _app/
      index.tsx                      ← redirect to first channel
      channels/
        $channelId.tsx               ← placeholder
      dm/
        $conversationId.tsx          ← placeholder
      settings/
        profile.tsx                  ← placeholder
      admin/
        index.tsx                    ← placeholder
```

---

## Acceptance Criteria

- [ ] Authenticated users see the full app shell (sidebar + topbar + content area)
- [ ] Sidebar shows channel list populated from Zero (at minimum `#general` from seed)
- [ ] Clicking a channel navigates to `/channels/:id` and highlights the active item
- [ ] User's display name and avatar appear in the sidebar footer
- [ ] Settings dropdown opens with correct menu items (admin link only for admins)
- [ ] Mobile: sidebar opens as a drawer when the toggle is tapped
- [ ] Primary color CSS variable is applied from user preferences on load
- [ ] `bunx tsc --noEmit` — zero type errors
