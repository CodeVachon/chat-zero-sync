import { redirect } from "@tanstack/react-router";
import type { Session, User } from "@/lib/auth";

export interface RouterContext {
    session: { session: Session; user: User } | null;
}

/**
 * Throws a redirect to /login if the session is missing.
 * Call this in route loaders / beforeLoad hooks.
 */
export function requireAuth(
    context: RouterContext
): asserts context is { session: { session: Session; user: User } } {
    if (!context.session) {
        throw redirect({ to: "/login" });
    }
}

/**
 * Throws a redirect to / if the user is not an admin.
 * Must be called after requireAuth so session is guaranteed.
 */
export function requireAdmin(context: RouterContext): void {
    requireAuth(context);
    if (context.session.user.role !== "admin") {
        throw redirect({ to: "/" });
    }
}

/**
 * Returns the typed session user, or throws a redirect to /login.
 */
export function getCurrentUser(context: RouterContext): User {
    requireAuth(context);
    return context.session.user;
}
