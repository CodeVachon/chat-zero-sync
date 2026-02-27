/**
 * Format a Unix millisecond timestamp as a short time string (e.g. "2:34 PM" or "14:34").
 * Uses the user's selected time format from preferences, defaulting to 12h.
 */
export function formatMessageTime(timestampMs: number, timeFormat: "12h" | "24h" = "12h"): string {
    const date = new Date(timestampMs);
    return date.toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
        hour12: timeFormat === "12h"
    });
}

/**
 * Format a Unix millisecond timestamp as a date separator label.
 * - Today → "Today"
 * - Yesterday → "Yesterday"
 * - Within the last 7 days → day name (e.g. "Monday")
 * - Older → formatted date according to dateFormat preference
 */
export function formatDateSeparator(
    timestampMs: number,
    dateFormat: "MM/DD/YYYY" | "DD/MM/YYYY" | "YYYY-MM-DD" = "MM/DD/YYYY"
): string {
    const date = new Date(timestampMs);
    const now = new Date();

    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfYesterday = new Date(startOfToday.getTime() - 86_400_000);
    const startOfWeekAgo = new Date(startOfToday.getTime() - 6 * 86_400_000);
    const startOfDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());

    if (startOfDate.getTime() === startOfToday.getTime()) return "Today";
    if (startOfDate.getTime() === startOfYesterday.getTime()) return "Yesterday";
    if (startOfDate >= startOfWeekAgo) {
        return date.toLocaleDateString("en-US", { weekday: "long" });
    }

    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");

    switch (dateFormat) {
        case "DD/MM/YYYY":
            return `${d}/${m}/${y}`;
        case "YYYY-MM-DD":
            return `${y}-${m}-${d}`;
        case "MM/DD/YYYY":
        default:
            return `${m}/${d}/${y}`;
    }
}

/**
 * Format a Date object as a human-readable short date string (e.g. "Jan 1, 2024").
 * Used in admin panels to display user/channel created-at dates.
 */
export function formatAdminDate(date: Date): string {
    return new Intl.DateTimeFormat("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric"
    }).format(new Date(date));
}

/**
 * Returns true if two Unix ms timestamps fall on the same calendar day.
 */
export function isSameDay(tsA: number, tsB: number): boolean {
    const a = new Date(tsA);
    const b = new Date(tsB);
    return (
        a.getFullYear() === b.getFullYear() &&
        a.getMonth() === b.getMonth() &&
        a.getDate() === b.getDate()
    );
}

/**
 * Returns true if two Unix ms timestamps are within `thresholdMs` of each other.
 * Used for compact message grouping (default: 5 minutes).
 */
export function isWithinThreshold(tsA: number, tsB: number, thresholdMs = 5 * 60 * 1000): boolean {
    return Math.abs(tsA - tsB) <= thresholdMs;
}
