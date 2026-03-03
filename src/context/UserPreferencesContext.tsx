import { createContext, useContext, useEffect, useMemo } from "react";
import { useQuery } from "@rocicorp/zero/react";
import { queries } from "@/zero/queries";
import { usePrimaryColor } from "@/hooks/usePrimaryColor";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type DateFormat = "MM/DD/YYYY" | "DD/MM/YYYY" | "YYYY-MM-DD";
export type TimeFormat = "12h" | "24h";
export type ThemePreference = "light" | "dark" | "system";

export interface UserPreferences {
    displayName: string;
    primaryColor: string;
    dateFormat: DateFormat;
    timeFormat: TimeFormat;
    theme: ThemePreference;
}

// ---------------------------------------------------------------------------
// Defaults
// ---------------------------------------------------------------------------

const DEFAULT_PREFS: UserPreferences = {
    displayName: "",
    primaryColor: "#06b6d4",
    dateFormat: "MM/DD/YYYY",
    timeFormat: "12h",
    theme: "system"
};

// ---------------------------------------------------------------------------
// Validated enum coercers
// Prefer these over bare `as` casts — an invalid DB value will fall back to
// the default rather than silently propagating a broken enum through the app.
// ---------------------------------------------------------------------------

const DATE_FORMATS: DateFormat[] = ["MM/DD/YYYY", "DD/MM/YYYY", "YYYY-MM-DD"];
const TIME_FORMATS: TimeFormat[] = ["12h", "24h"];
const THEME_PREFS: ThemePreference[] = ["light", "dark", "system"];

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

function asThemePreference(value: string | null | undefined): ThemePreference {
    return THEME_PREFS.includes(value as ThemePreference)
        ? (value as ThemePreference)
        : DEFAULT_PREFS.theme;
}

// ---------------------------------------------------------------------------
// Context
// ---------------------------------------------------------------------------

const UserPreferencesContext = createContext<UserPreferences>(DEFAULT_PREFS);

// ---------------------------------------------------------------------------
// Theme helper — applies or removes `.dark` class on <html>
// ---------------------------------------------------------------------------

function useApplyTheme(theme: ThemePreference): void {
    useEffect(() => {
        const root = document.documentElement;

        function apply(isDark: boolean) {
            if (isDark) {
                root.classList.add("dark");
            } else {
                root.classList.remove("dark");
            }
        }

        if (theme === "dark") {
            apply(true);
            return;
        }

        if (theme === "light") {
            apply(false);
            return;
        }

        // "system" — follow the OS media query
        const mq = window.matchMedia("(prefers-color-scheme: dark)");
        apply(mq.matches);

        const handler = (e: MediaQueryListEvent) => apply(e.matches);
        mq.addEventListener("change", handler);
        return () => mq.removeEventListener("change", handler);
    }, [theme]);
}

// ---------------------------------------------------------------------------
// Provider
// ---------------------------------------------------------------------------

interface UserPreferencesProviderProps {
    children: React.ReactNode;
    /** Initial primary color from the server loader (avoids flash). */
    initialPrimaryColor?: string;
    /** Initial theme from the server loader (avoids flash of wrong theme). */
    initialTheme?: ThemePreference;
}

export function UserPreferencesProvider({
    children,
    initialPrimaryColor = "#06b6d4",
    initialTheme = "system"
}: UserPreferencesProviderProps) {
    const [prefsRows] = useQuery(queries.userPreferences());

    const prefs = useMemo<UserPreferences>(() => {
        const row = prefsRows[0];
        if (!row) {
            return { ...DEFAULT_PREFS, primaryColor: initialPrimaryColor, theme: initialTheme };
        }
        return {
            displayName: row.displayName ?? DEFAULT_PREFS.displayName,
            primaryColor: row.primaryColor ?? initialPrimaryColor,
            dateFormat: asDateFormat(row.dateFormat),
            timeFormat: asTimeFormat(row.timeFormat),
            theme: asThemePreference(row.theme)
        };
    }, [prefsRows, initialPrimaryColor, initialTheme]);

    // Apply the primary color as a CSS variable on :root
    usePrimaryColor(prefs.primaryColor);

    // Apply or remove the .dark class on <html>
    useApplyTheme(prefs.theme);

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
