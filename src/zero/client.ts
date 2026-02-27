import { Zero } from "@rocicorp/zero";
import { schema, type AppContext } from "@/zero/schema";
import { mutators } from "@/zero/mutators";

// ---------------------------------------------------------------------------
// Zero client factory
//
// Creates a typed Zero instance bound to a specific authenticated user.
// Typically called once from ZeroProvider when a session is established.
// ---------------------------------------------------------------------------

export interface ZeroClientOptions {
    userID: string;
    role: "admin" | "member";
    /** JWT string returned by /api/zero/token */
    auth: string;
}

export function createZeroClient({ userID, role, auth }: ZeroClientOptions) {
    return new Zero({
        // zero-cache URL — set in VITE_ env so it's available on the client
        cacheURL: import.meta.env["VITE_ZERO_SERVER_URL"] as string,

        userID,

        // JWT used by zero-cache to authenticate the client
        auth,

        // Context is forwarded by zero-cache to the queries and mutate endpoints
        context: {
            userID,
            role
        } satisfies AppContext,

        schema,
        mutators,

        // Log level — verbose in development, errors only in production
        logLevel: import.meta.env.DEV ? "info" : "error"
    });
}

export type ZeroClient = ReturnType<typeof createZeroClient>;
