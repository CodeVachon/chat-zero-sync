import { createContext, useContext, useMemo } from "react";
import { useQuery } from "@rocicorp/zero/react";
import { queries } from "@/zero/queries";
import { usePrimaryColor } from "@/hooks/usePrimaryColor";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type DateFormat = "MM/DD/YYYY" | "DD/MM/YYYY" | "YYYY-MM-DD";
export type TimeFormat = "12h" | "24h";

export interface UserPreferences {
    displayName: string;
    primaryColor: string;
    dateFormat: DateFormat;
    timeFormat: TimeFormat;
}

// ---------------------------------------------------------------------------
// Defaults
// ---------------------------------------------------------------------------

const DEFAULT_PREFS: UserPreferences = {
    displayName: "",
    primaryColor: "#06b6d4",
    dateFormat: "MM/DD/YYYY",
    timeFormat: "12h"
};

// ---------------------------------------------------------------------------
// Validated enum coercers
// Prefer these over bare `as` casts — an invalid DB value will fall back to
// the default rather than silently propagating a broken enum through the app.
// ---------------------------------------------------------------------------

const DATE_FORMATS: DateFormat[] = ["MM/DD/YYYY", "DD/MM/YYYY", "YYYY-MM-DD"];
const TIME_FORMATS: TimeFormat[] = ["12h", "24h"];

function asDateFormat(value: string | null | undefined): DateFormat {
    return DATE_FORMATS.includes(value as DateFormat)
        ? (value as DateFormat)
        : DEFAULT_PREFS.dateFormat;
}

function asTimeFormat(value: string | null | undefined): TimeFormat {
    return TIME_FORMATS.includes(value as TimeFormat)
        ? (value as TimeFormat)
        : DEFAULT_PREFS.timeFormat;
}

// ---------------------------------------------------------------------------
// Context
// ---------------------------------------------------------------------------

const UserPreferencesContext = createContext<UserPreferences>(DEFAULT_PREFS);

// ---------------------------------------------------------------------------
// Provider
// ---------------------------------------------------------------------------

interface UserPreferencesProviderProps {
    children: React.ReactNode;
    /** Initial primary color from the server loader (avoids flash). */
    initialPrimaryColor?: string;
}

export function UserPreferencesProvider({
    children,
    initialPrimaryColor = "#06b6d4"
}: UserPreferencesProviderProps) {
    const [prefsRows] = useQuery(queries.userPreferences());

    const prefs = useMemo<UserPreferences>(() => {
        const row = prefsRows[0];
        if (!row) {
            return { ...DEFAULT_PREFS, primaryColor: initialPrimaryColor };
        }
        return {
            displayName: row.displayName ?? DEFAULT_PREFS.displayName,
            primaryColor: row.primaryColor ?? initialPrimaryColor,
            dateFormat: asDateFormat(row.dateFormat),
            timeFormat: asTimeFormat(row.timeFormat)
        };
    }, [prefsRows, initialPrimaryColor]);

    // Apply the primary color as a CSS variable on :root
    usePrimaryColor(prefs.primaryColor);

    return (
        <UserPreferencesContext.Provider value={prefs}>{children}</UserPreferencesContext.Provider>
    );
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

export function useUserPreferences(): UserPreferences {
    return useContext(UserPreferencesContext);
}
