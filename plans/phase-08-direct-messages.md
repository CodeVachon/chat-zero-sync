# Phase 8: Direct Messages

Implement 1-on-1 direct message conversations: discovering and starting new conversations, the DM message thread (reusing messaging components from Phase 7), and real-time sync via Zero.

---

## Prerequisites

- Phase 7 complete (messaging components built and working)
- Zero mutators for DM operations implemented (Phase 4): `createDmConversation`, `sendDirectMessage`, `editDirectMessage`, `deleteDirectMessage`

---

## DM Rules

| Action                    | Who Can Perform                                 |
| ------------------------- | ----------------------------------------------- |
| Start a DM conversation   | Any user (with any other user in the workspace) |
| Send a direct message     | Conversation participants only                  |
| Edit a direct message     | Sender only                                     |
| Delete a direct message   | Sender only (soft delete)                       |
| View DM conversation list | Own conversations only                          |
| Admin access to DMs       | No — DMs are private even from global admins    |

---

## Tasks

### DM Conversation List in Sidebar

- [ ] Update `src/components/layout/Sidebar.tsx`:
    - [ ] Query DM conversations via Zero: all conversations where `user1Id == currentUser OR user2Id == currentUser`
    - [ ] For each conversation, resolve the other user's display name + primary color
    - [ ] Render each conversation as a sidebar item:
        - [ ] Colored avatar circle (other user's `primary_color`, initials)
        - [ ] Other user's display name
        - [ ] Unread indicator dot (placeholder — requires last-read tracking, see below)
    - [ ] Active conversation highlighted
    - [ ] Empty state: "No direct messages yet"

### New DM Flow

- [ ] Create `src/components/dm/NewDmModal.tsx`:
    - [ ] Triggered from the `+` button next to "Direct Messages" in sidebar
    - [ ] ShadCN `Dialog` with a user search input
    - [ ] Search queries all workspace users via Zero (by display name, fallback email prefix)
    - [ ] Exclude the current user from results
    - [ ] Click a user to:
        1. Check if a conversation already exists between the two users (query Zero)
        2. If exists → navigate to existing `/dm/:conversationId`
        3. If not → call `createDmConversation` mutator (enforce `user1_id < user2_id` ordering) → navigate to new conversation
    - [ ] Keyboard-navigable list, Enter to select

### DM Route

- [ ] Implement `src/routes/_app/dm/$conversationId.tsx`:
    - [ ] Load conversation from Zero by ID
    - [ ] Validate current user is a participant (user1Id or user2Id); 404 if not
    - [ ] Resolve other participant's user info (display name, primary color)
    - [ ] Render topbar: other user's avatar + display name
    - [ ] Render `<DmMessageList conversationId={id} />`
    - [ ] Render `<MessageComposer>` configured for DMs (placeholder: "Message @username")

### DM Message List

- [ ] Create `src/components/dm/DmMessageList.tsx`:
    - [ ] Mirrors `<MessageList>` but queries `direct_messages` table instead of `messages`
    - [ ] Uses `conversationId` as the filter key
    - [ ] Reuses `<MessageItem>` component (same display logic)
    - [ ] Same scroll-to-bottom, date separator, and load-more behavior as channel messages
    - [ ] Empty state: "Send a message to start the conversation"

### DM Composer Integration

- [ ] Reuse `<MessageComposer>` component with a `mode="dm"` prop:
    - [ ] In DM mode, @mention autocomplete shows all workspace users (not just channel members)
    - [ ] `onSubmit` calls `sendDirectMessage` mutator with `conversationId` instead of `channelId`
    - [ ] Placeholder: "Message @{otherUserDisplayName}"

### DM Message Actions

- [ ] Edit and delete actions work the same as channel messages (reuse `<EditMessageComposer>` and delete flow)
- [ ] Only the sender can edit or delete their own DM messages

### Unread Tracking (Basic)

- [ ] Add `last_read_at` column to `dm_conversations` (per-user tracking requires a separate table or two columns):
    - [ ] Add `user1_last_read_at` and `user2_last_read_at` columns to `dm_conversations`
    - [ ] Generate and run a new Drizzle migration for these columns
- [ ] When a user opens a DM conversation, call `updateDmLastRead` mutator to set their `last_read_at = now()`
- [ ] Unread dot in sidebar: shown if there are messages with `created_at > current_user_last_read_at`

---

## File Structure After Phase 8

```
src/
  components/
    dm/
      NewDmModal.tsx
      DmMessageList.tsx
  routes/
    _app/
      dm/
        $conversationId.tsx    ← fully implemented
```

---

## Acceptance Criteria

- [ ] Clicking `+` next to "Direct Messages" opens the user search modal
- [ ] Selecting a user creates a new conversation (if none exists) and navigates to it
- [ ] Selecting a user with an existing conversation navigates to the existing one (no duplicate)
- [ ] DM messages appear in real-time for both participants via Zero
- [ ] Only conversation participants can see and send DMs (mutator + query restrictions)
- [ ] Editing and deleting DMs works the same as channel messages
- [ ] Unread dot appears on the DM list item when there are unread messages
- [ ] Opening a DM clears the unread indicator for the current user
- [ ] `bunx tsc --noEmit` — zero type errors
