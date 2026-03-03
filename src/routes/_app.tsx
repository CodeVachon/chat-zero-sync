import { createFileRoute, redirect } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import { userPreferences } from "@/db/schema";
import { ZeroProvider } from "@/zero/ZeroProvider";
import { AppShell } from "@/components/layout/AppShell";
import { UserPreferencesProvider } from "@/context/UserPreferencesContext";
import type { ThemePreference } from "@/context/UserPreferencesContext";

// ---------------------------------------------------------------------------
// Server function — fetch session + user preferences in one shot
// ---------------------------------------------------------------------------

const getServerSession = createServerFn().handler(async () => {
    const request = getRequest();
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session) return null;

    const [prefs] = await db
        .select({
            primaryColor: userPreferences.primaryColor,
            theme: userPreferences.theme
        })
        .from(userPreferences)
        .where(eq(userPreferences.userId, session.user.id))
        .limit(1);

    return {
        session,
        primaryColor: prefs?.primaryColor ?? "#06b6d4",
        theme: (prefs?.theme ?? "system") as ThemePreference
    };
});

// ---------------------------------------------------------------------------
// Route
// ---------------------------------------------------------------------------

export const Route = createFileRoute("/_app")({
    beforeLoad: async () => {
        const result = await getServerSession();
        if (!result) {
            throw redirect({ to: "/login" });
        }
        return {
            session: result.session,
            primaryColor: result.primaryColor,
            theme: result.theme
        };
    },
    component: AppLayout
});

function AppLayout() {
    const { session, primaryColor, theme } = Route.useRouteContext();
    const role = session.user.role === "admin" ? "admin" : "member";

    return (
        <ZeroProvider userID={session.user.id} role={role}>
            <UserPreferencesProvider initialPrimaryColor={primaryColor} initialTheme={theme}>
                <AppShell session={session} />
            </UserPreferencesProvider>
        </ZeroProvider>
    );
}
