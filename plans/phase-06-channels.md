# Phase 6: Channel Management

Implement full channel lifecycle: creation, discovery, membership management, settings editing, and archival. Channels can be public (joinable by anyone) or private (invite-only). Channel creators are automatically the channel owner.

---

## Prerequisites

- Phase 5 complete (app shell + navigation)
- Zero mutators for channel operations implemented (Phase 4)

---

## Channel Rules

| Action                     | Who Can Perform                       |
| -------------------------- | ------------------------------------- |
| Create channel             | Any authenticated user                |
| Edit name/description      | Channel owner or global admin         |
| Change public ↔ private    | Channel owner or global admin         |
| Archive channel            | Channel owner or global admin         |
| Invite user to channel     | Channel owner or global admin         |
| Remove member from channel | Channel owner or global admin         |
| Join public channel        | Any authenticated user (self-service) |
| Leave channel              | Any member (except sole owner)        |
| Delete channel             | Global admin only (hard delete)       |
| Browse public channels     | Any authenticated user                |

---

## Tasks

### Channel Route

- [ ] Implement `src/routes/_app/channels/$channelId.tsx`:
    - [ ] Load channel data from Zero (`useQuery` on `channels` table by ID)
    - [ ] Verify user is a member (private channels redirect to 404/forbidden if not a member)
    - [ ] Render `<Topbar>` with channel name + description + member count
    - [ ] Render `<ChannelView>` component (message thread + composer — wired in Phase 7)
    - [ ] Render `<ChannelMembersPanel>` (collapsible right panel)

### Create Channel

- [ ] Create `src/components/channels/CreateChannelModal.tsx`:
    - [ ] ShadCN `Dialog` triggered from sidebar `+` button
    - [ ] Fields: Channel Name (required), Description (optional), Private toggle
    - [ ] Auto-generate `slug` from name (lowercase, hyphens, no special chars)
    - [ ] Validate: name 2–80 chars, slug unique (real-time check against Zero cache)
    - [ ] On submit → call `createChannel` mutator → optimistically close modal + navigate to new channel
    - [ ] Error handling: show inline error if name is taken

### Channel Settings Panel

- [ ] Create `src/components/channels/ChannelSettingsPanel.tsx`:
    - [ ] Accessible from a gear icon in the topbar (visible to owner/admin only)
    - [ ] Implemented as a ShadCN `Sheet` (right-side panel)
    - [ ] **General tab**:
        - [ ] Edit channel name (with slug preview)
        - [ ] Edit description
        - [ ] Toggle Private/Public (with warning modal: "Making private will not remove existing members")
        - [ ] Save button → calls `updateChannel` mutator
    - [ ] **Danger Zone tab** (owner/admin only):
        - [ ] Archive Channel button (with confirmation dialog)
        - [ ] Delete Channel button — admin only (with confirmation requiring name re-type)

### Invite Users to Channel

- [ ] Create `src/components/channels/InviteToChannelModal.tsx`:
    - [ ] Triggered from `<ChannelMembersPanel>` "Invite People" button (owner/admin only)
    - [ ] Search input: fuzzy search over all workspace users by display name or email
    - [ ] Exclude users already in the channel
    - [ ] Multi-select checkboxes for batch invite
    - [ ] On submit → calls `inviteToChannel` mutator for each selected user
    - [ ] Success toast: "3 people added to #channel-name"

### Channel Members Panel

- [ ] Create `src/components/channels/ChannelMembersPanel.tsx`:
    - [ ] Collapsible right panel (toggle button in topbar)
    - [ ] Header: "Members (N)"
    - [ ] List of members: avatar, display name, role badge (Owner)
    - [ ] "Invite People" button (owner/admin only)
    - [ ] Hover actions on member rows (owner/admin only):
        - [ ] "Make Owner" — transfers ownership (confirms: "You will lose owner status")
        - [ ] "Remove from Channel" → calls `removeFromChannel` mutator

### Public Channel Browser

- [ ] Create `src/routes/_app/channels/browse.tsx`:
    - [ ] Accessible from a "Browse Channels" link in sidebar footer (below channel list)
    - [ ] Lists all public, non-archived channels
    - [ ] Shows: name, description, member count, joined/not-joined status
    - [ ] "Join" button → calls `joinChannel` mutator → navigates to channel
    - [ ] Search input to filter by name

### Leave Channel

- [ ] Add "Leave Channel" option to channel header dropdown (visible to non-owner members):
    - [ ] If user is the only owner, show error: "Transfer ownership before leaving"
    - [ ] Confirmation dialog → calls `leaveChannel` mutator → navigate to `#general`

### Archived Channel Handling

- [ ] Archived channels are not shown in the sidebar by default
- [ ] Add "Show Archived" toggle at the bottom of the sidebar channel list
- [ ] In archived channels: composer is disabled, read-only banner shown ("This channel has been archived")

### Default Channel Protection

- [ ] `#general` channel:
    - [ ] Cannot be archived or deleted (enforce in mutator validation)
    - [ ] All new users are automatically added as members when they register (hook in Better-Auth `createUser`)

---

## File Structure After Phase 6

```
src/
  components/
    channels/
      CreateChannelModal.tsx
      ChannelSettingsPanel.tsx
      InviteToChannelModal.tsx
      ChannelMembersPanel.tsx
  routes/
    _app/
      channels/
        $channelId.tsx    ← fully implemented
        browse.tsx        ← public channel browser
```

---

## Acceptance Criteria

- [ ] Creating a channel adds it to the sidebar and navigates to it
- [ ] Channel creator is the owner (role = "owner" in `channel_members`)
- [ ] Private channels are not visible to non-members in the sidebar or browser
- [ ] Joining a public channel adds user to members and updates sidebar in real-time (via Zero)
- [ ] Inviting a user to a channel is reflected immediately for all connected clients
- [ ] Archiving a channel hides it from sidebar and disables the composer
- [ ] `#general` cannot be archived
- [ ] Non-owners cannot see channel settings gear icon
- [ ] Leave channel works; sole owner gets an error
- [ ] `bunx tsc --noEmit` — zero type errors
