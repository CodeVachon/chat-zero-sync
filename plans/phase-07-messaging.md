# Phase 7: Messaging

Implement the full messaging experience for channels: the TipTap rich text composer, message display with user context, real-time sync via Zero, and message editing/deletion.

---

## Prerequisites

- Phase 6 complete (channels functional, user is a member)
- Zero `sendMessage`, `editMessage`, `deleteMessage` mutators implemented (Phase 4)

---

## TipTap Extensions Required

| Extension                    | Package                                              | Purpose                                |
| ---------------------------- | ---------------------------------------------------- | -------------------------------------- |
| `StarterKit`                 | `@tiptap/starter-kit`                                | Bold, italic, strike, code, hard break |
| `Underline`                  | `@tiptap/extension-underline`                        | Underline formatting                   |
| `CodeBlockLowlight`          | `@tiptap/extension-code-block-lowlight` + `lowlight` | Syntax-highlighted code blocks         |
| `BulletList` / `OrderedList` | included in StarterKit                               | Lists                                  |
| `Blockquote`                 | included in StarterKit                               | Blockquote formatting                  |
| `Mention`                    | `@tiptap/extension-mention`                          | @user autocomplete                     |
| `Emoji` (or custom)          | `@tiptap/extension-emoji`                            | Emoji insertion                        |
| `Placeholder`                | `@tiptap/extension-placeholder`                      | "Message #channel-name" hint           |
| `Link`                       | `@tiptap/extension-link`                             | Auto-detect URLs                       |

---

## Tasks

### Install Dependencies

- [ ] `bun add @tiptap/react @tiptap/starter-kit @tiptap/extension-underline`
- [ ] `bun add @tiptap/extension-code-block-lowlight lowlight`
- [ ] `bun add @tiptap/extension-mention @tiptap/extension-emoji`
- [ ] `bun add @tiptap/extension-placeholder @tiptap/extension-link`
- [ ] `bun add nanoid` (for client-side message ID generation)

### TipTap Editor Component

- [ ] Create `src/components/messaging/MessageComposer.tsx`:
    - [ ] `useEditor` hook with all extensions configured
    - [ ] **Toolbar** (always visible above editor):
        - [ ] Bold, Italic, Underline, Strikethrough toggle buttons (Lucide icons)
        - [ ] Code block toggle
        - [ ] Bullet list, Ordered list toggles
        - [ ] Blockquote toggle
        - [ ] Emoji picker button (opens emoji popover)
    - [ ] **Editor area**: min 1 line, max 8 lines before scrolling
    - [ ] **Placeholder text**: "Message #channel-name"
    - [ ] **Submit behavior**:
        - [ ] `Enter` → submit message (if editor not empty)
        - [ ] `Shift+Enter` → insert hard break (newline within message)
        - [ ] Disable submit button when editor is empty
    - [ ] **@Mention autocomplete**:
        - [ ] On `@` typed, open a floating suggestion list
        - [ ] Query channel members from Zero filtered by typed text
        - [ ] Arrow key navigation, Enter to select
        - [ ] Selected mention rendered as styled node (display name, highlighted)
    - [ ] **Emoji picker**:
        - [ ] Popover with searchable emoji grid
        - [ ] Click to insert emoji character at cursor
        - [ ] Support `:shortcode:` typing (e.g. `:smile:` → 😄)
    - [ ] **On submit**: serialize to TipTap JSON, generate `nanoid()` for message ID, call `sendMessage` mutator, clear editor
    - [ ] Props: `channelId`, `placeholder?`, `onSubmit?`

### Message Display Components

- [ ] Create `src/components/messaging/MessageItem.tsx`:
    - [ ] **Layout**: Avatar | [Display Name + Timestamp] / [Content]
    - [ ] **Avatar**: circle with user's initials, background = user's `primary_color`
    - [ ] **Display name**: user's `display_name` from `user_preferences` (fallback to email prefix)
    - [ ] **Timestamp**: formatted per viewer's `time_format` and `date_format` preferences
        - [ ] Show date only if message is older than today
        - [ ] Show "Today at 2:34 PM" for same-day messages
    - [ ] **Content**: render TipTap JSON → HTML via `generateHTML()` from `@tiptap/html`
        - [ ] Style code blocks with syntax highlighting CSS
        - [ ] Render @mentions as styled `<span>` with user's color
        - [ ] Truncate extremely long messages with "Show more" toggle (> 20 lines)
    - [ ] **Hover actions** (appear on row hover):
        - [ ] Edit (pencil icon) — own messages only
        - [ ] Delete (trash icon) — own message or channel owner/admin
        - [ ] Reaction button (placeholder for future emoji reactions)
    - [ ] **Deleted message state**: grey italic "This message was deleted"
    - [ ] **Consecutive messages**: if same user within 5 minutes, collapse avatar + name (compact mode)

- [ ] Create `src/components/messaging/MessageList.tsx`:
    - [ ] Query messages for current channel via Zero: `useQuery(z.query.messages.where("channelId", id).orderBy("createdAt", "asc"))`
    - [ ] Render list of `<MessageItem>` components
    - [ ] **Date separators**: insert a date divider (e.g. "Monday, January 6") between messages from different days
    - [ ] **Scroll behavior**:
        - [ ] Auto-scroll to bottom on initial load
        - [ ] Auto-scroll to bottom when new message arrives AND user is already at the bottom
        - [ ] Show "↓ New messages" floating button when user has scrolled up and new messages arrive
    - [ ] **Load more** (pagination): "Load earlier messages" button at the top (Zero cursor-based pagination)
    - [ ] **Empty state**: "This is the beginning of #channel-name. Say hello!"

### Inline Edit Mode

- [ ] Create `src/components/messaging/EditMessageComposer.tsx`:
    - [ ] Replaces message content inline with a TipTap editor pre-populated with existing content
    - [ ] Same toolbar as `MessageComposer` but without the mention/emoji toolbar (or simplified)
    - [ ] `Escape` → cancel edit (restore original content)
    - [ ] `Enter` → save changes → call `editMessage` mutator with new JSON content
    - [ ] "Cancel" and "Save" links below the editor
    - [ ] Show "edited" label on the message after saving (small grey text, timestamp)

### Delete Confirmation

- [ ] Delete action triggers an inline confirmation: "Are you sure? This cannot be undone." [Delete] [Cancel]
- [ ] On confirm → call `deleteMessage` mutator (soft delete)

### Channel View Assembly

- [ ] Update `src/routes/_app/channels/$channelId.tsx`:
    - [ ] Compose `<MessageList channelId={id} />` + `<MessageComposer channelId={id} />`
    - [ ] Disable `<MessageComposer>` for archived channels (show read-only banner instead)
    - [ ] Ensure layout: message list is scrollable, composer is pinned to bottom

---

## File Structure After Phase 7

```
src/
  components/
    messaging/
      MessageComposer.tsx
      EditMessageComposer.tsx
      MessageItem.tsx
      MessageList.tsx
```

---

## Acceptance Criteria

- [ ] Typing a message and pressing Enter sends it; it appears immediately (optimistic) and then syncs
- [ ] All other connected clients see new messages in real-time via Zero
- [ ] @mention autocomplete shows channel members, inserts styled mention node
- [ ] Emoji picker inserts emoji at cursor position
- [ ] Code blocks render with syntax highlighting
- [ ] Editing a message updates content in place for all clients
- [ ] Deleting a message shows "This message was deleted" for all clients
- [ ] Non-members of a channel cannot send messages (mutator rejects)
- [ ] Archived channel shows read-only state (no composer)
- [ ] Consecutive messages from the same user within 5 min show compact mode
- [ ] `bunx tsc --noEmit` — zero type errors
