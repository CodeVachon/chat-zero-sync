// ---------------------------------------------------------------------------
// Avatar utilities — shared across Sidebar, Topbar, MessageItem, NewDmModal,
// ChannelMembersPanel, InviteToChannelModal, and UserManagementPanel.
// ---------------------------------------------------------------------------

/**
 * Returns 1–2 uppercase initials from a display name.
 * Correctly handles consecutive spaces by filtering empty segments.
 */
export function getInitials(name: string): string {
    return name
        .split(" ")
        .filter(Boolean)
        .map((w) => w[0] ?? "")
        .join("")
        .toUpperCase()
        .slice(0, 2);
}

/**
 * Tailwind background-colour classes used for deterministic user avatars.
 * The same list must be used everywhere avatars appear so colours are stable.
 */
export const AVATAR_COLORS = [
    "bg-red-400",
    "bg-orange-400",
    "bg-amber-400",
    "bg-yellow-400",
    "bg-lime-400",
    "bg-green-400",
    "bg-emerald-400",
    "bg-teal-400",
    "bg-cyan-400",
    "bg-sky-400",
    "bg-blue-400",
    "bg-indigo-400",
    "bg-violet-400",
    "bg-purple-400",
    "bg-fuchsia-400",
    "bg-pink-400"
] as const;

/**
 * Returns a deterministic Tailwind background-colour class for a given user ID.
 * The hash is stable across renders and sessions.
 */
export function avatarColorForId(userId: string): string {
    let hash = 0;
    for (let i = 0; i < userId.length; i++) {
        hash = (hash * 31 + userId.charCodeAt(i)) >>> 0;
    }
    return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}
