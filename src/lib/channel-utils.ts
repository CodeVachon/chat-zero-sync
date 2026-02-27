// ---------------------------------------------------------------------------
// Channel utilities — shared across CreateChannelModal and ChannelSettingsPanel.
// ---------------------------------------------------------------------------

/**
 * Converts a channel display name to a URL-safe slug.
 * e.g. "Marketing & Design" → "marketing-design"
 */
export function toSlug(name: string): string {
    return name
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, "")
        .trim()
        .replace(/\s+/g, "-")
        .replace(/-+/g, "-")
        .slice(0, 80);
}
