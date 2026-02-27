# Phase 9: User Preferences

Build the profile and preferences settings page allowing users to set their display name, choose a primary accent color (applied as a CSS variable), and configure date and time formatting preferences.

---

## Prerequisites

- Phase 5 complete (layout with settings link in sidebar footer)
- Zero `updateUserPreferences` mutator implemented (Phase 4)
- `user_preferences` table migrated (Phase 2)

---

## Preference Schema

| Preference      | Type   | Options / Constraints                    | Default          |
| --------------- | ------ | ---------------------------------------- | ---------------- |
| `display_name`  | string | 2–50 chars, cannot be blank              | Email prefix     |
| `primary_color` | string | Hex color (e.g. `#06b6d4`)               | `#06b6d4` (cyan) |
| `date_format`   | enum   | `MM/DD/YYYY`, `DD/MM/YYYY`, `YYYY-MM-DD` | `MM/DD/YYYY`     |
| `time_format`   | enum   | `12h`, `24h`                             | `12h`            |

---

## Tasks

### Settings Route

- [ ] Implement `src/routes/_app/settings/profile.tsx`:
    - [ ] Server loader: fetch current user's `user_preferences` row from DB (or defaults if no row yet)
    - [ ] Page title: "Profile & Preferences"
    - [ ] Breadcrumb / page header
    - [ ] Render `<ProfileSettingsForm>` with current values as defaults

### Profile Settings Form

- [ ] Create `src/components/settings/ProfileSettingsForm.tsx`:
    - [ ] ShadCN `Card` or sectioned layout
    - [ ] **Display Name section**:
        - [ ] Label: "Display Name"
        - [ ] Text input with current display name
        - [ ] Helper text: "This is how others will see you in channels and messages"
        - [ ] Validation: 2–50 chars, required, trimmed
    - [ ] **Appearance section**:
        - [ ] Label: "Accent Color"
        - [ ] Color picker (see below)
        - [ ] Live preview: shows a sample of the accent color applied to a button/badge
    - [ ] **Date & Time section**:
        - [ ] Label: "Date Format"
        - [ ] ShadCN `Select` with options: `MM/DD/YYYY`, `DD/MM/YYYY`, `YYYY-MM-DD`
        - [ ] Preview: shows today's date in the selected format
        - [ ] Label: "Time Format"
        - [ ] ShadCN `RadioGroup`: "12-hour (2:34 PM)" / "24-hour (14:34)"
        - [ ] Preview: shows current time in selected format
    - [ ] **Save button**: calls `updateUserPreferences` mutator with all values
    - [ ] Optimistic update: apply color immediately before server confirms
    - [ ] Success toast: "Preferences saved"
    - [ ] Error state: inline error messages per field

### Primary Color Picker

- [ ] Create `src/components/settings/ColorPicker.tsx`:
    - [ ] **Preset swatches**: a grid of 16 curated colors covering hue range
        - [ ] Include the ShadCN cyan default and warm/cool alternatives
        - [ ] Clicking a swatch selects it (visual selection ring)
    - [ ] **Custom color input**: a native `<input type="color">` for precise hex selection
    - [ ] Selected color shows in a preview circle
    - [ ] Props: `value: string`, `onChange: (hex: string) => void`

### CSS Variable Application

- [ ] Create `src/hooks/usePrimaryColor.ts`:
    - [ ] Accepts a hex color string
    - [ ] On change, sets `document.documentElement.style.setProperty("--primary", hex)`
    - [ ] Also updates `--primary-foreground` based on luminance (light hex → dark text, dark hex → light text)
    - [ ] Called on:
        1. App init (from user preferences loaded in `_app.tsx` loader)
        2. Immediately when the user selects a new color in the picker (live preview)
        3. After save confirms (persisted)

### Date/Time Formatting Utilities

- [ ] Create `src/lib/format-date.ts`:
    - [ ] `formatDate(date: Date, format: DateFormat): string` — formats a date per user preference
    - [ ] `formatTime(date: Date, format: TimeFormat): string` — formats time per user preference
    - [ ] `formatMessageTimestamp(date: Date, dateFormat: DateFormat, timeFormat: TimeFormat): string`:
        - Today → "Today at 2:34 PM" (or 14:34)
        - This week → "Monday at 2:34 PM"
        - Older → "Jan 6, 2025 at 2:34 PM" (respecting date format preference)
    - [ ] Export `DateFormat` and `TimeFormat` TypeScript types

### Preferences Context

- [ ] Create `src/context/UserPreferencesContext.tsx`:
    - [ ] Provides current user's preferences to the entire app via React context
    - [ ] `useUserPreferences()` hook — returns `{ displayName, primaryColor, dateFormat, timeFormat }`
    - [ ] Initialized from the `_app.tsx` loader data
    - [ ] Updated optimistically when `updateUserPreferences` is called

### User Preferences Auto-Create

- [ ] Ensure a `user_preferences` row is created (with defaults) when a new user registers:
    - [ ] In Better-Auth's `createUser` after hook (Phase 3), insert default `user_preferences` row
    - [ ] Display name defaults to the `name` provided during registration

---

## File Structure After Phase 9

```
src/
  components/
    settings/
      ProfileSettingsForm.tsx
      ColorPicker.tsx
  context/
    UserPreferencesContext.tsx
  hooks/
    usePrimaryColor.ts
  lib/
    format-date.ts
  routes/
    _app/
      settings/
        profile.tsx    ← fully implemented
```

---

## Acceptance Criteria

- [ ] Settings page is accessible from the sidebar footer gear menu
- [ ] Changing display name updates it in the sidebar footer + message history immediately
- [ ] Selecting a color updates the `--primary` CSS variable live in the picker (before saving)
- [ ] Saved color persists across page reloads (loaded from DB on init)
- [ ] Date format preference is reflected in message timestamps throughout the app
- [ ] Time format (12h/24h) is reflected in message timestamps
- [ ] Saving preferences shows a success toast
- [ ] New users have default preferences pre-created (cyan, MM/DD/YYYY, 12h)
- [ ] `bunx tsc --noEmit` — zero type errors
