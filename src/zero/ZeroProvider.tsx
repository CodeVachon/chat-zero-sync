import { useConnectionState, ZeroProvider as BaseZeroProvider } from "@rocicorp/zero/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createZeroClient, type ZeroClient } from "@/zero/client";

// ---------------------------------------------------------------------------
// Token fetching
// ---------------------------------------------------------------------------

async function fetchToken(): Promise<string> {
    const res = await fetch("/api/zero/token", { credentials: "include" });
    if (!res.ok) {
        throw new Error(`Failed to fetch Zero token: ${res.status}`);
    }
    const data = (await res.json()) as { token: string };
    return data.token;
}

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface ZeroProviderProps {
    userID: string;
    role: "admin" | "member";
    children: ReactNode;
}

// ---------------------------------------------------------------------------
// Inner component — handles needs-auth reconnection
// ---------------------------------------------------------------------------

function ZeroReconnectHandler({ zero }: { zero: ZeroClient }) {
    const connectionState = useConnectionState();

    useEffect(() => {
        if (connectionState.name === "needs-auth") {
            // JWT expired — fetch a fresh one and reconnect
            void fetchToken()
                .then((auth) => {
                    zero.connection.connect({ auth });
                })
                .catch(console.error);
        }
    }, [connectionState.name, zero]);

    return null;
}

// ---------------------------------------------------------------------------
// ZeroProvider
// ---------------------------------------------------------------------------

/**
 * Wraps the subtree with a Zero context.
 *
 * Fetches a JWT from /api/zero/token, creates the Zero singleton, and
 * re-authenticates automatically when the connection enters needs-auth state.
 *
 * Add this inside the `_app` layout so it is always mounted for authenticated
 * routes and is torn down when the user logs out.
 */
export function ZeroProvider({ userID, role, children }: ZeroProviderProps) {
    const [zero, setZero] = useState<ZeroClient | null>(null);
    const prevUserID = useRef<string | null>(null);

    useEffect(() => {
        // Re-create the Zero instance when the user changes (e.g. after logout
        // and re-login in the same browser tab).
        if (prevUserID.current === userID && zero !== null) return;
        prevUserID.current = userID;

        let cancelled = false;

        void fetchToken().then((auth) => {
            if (cancelled) return;
            const client = createZeroClient({ userID, role, auth });
            setZero((prev) => {
                // Tear down the previous instance before replacing it
                void prev?.close();
                return client;
            });
        });

        return () => {
            cancelled = true;
        };
        // `zero` is intentionally omitted from deps: the teardown effect below reads
        // `zero` separately. Including it here would create a close/re-open cycle
        // because this effect both reads and writes the `zero` state.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [userID, role]);

    // Tear down on unmount (logout)
    useEffect(() => {
        return () => {
            if (zero) void zero.close();
        };
    }, [zero]);

    if (!zero) {
        // Zero is initialising — do NOT render children because downstream
        // consumers (e.g. UserPreferencesProvider) call useQuery which requires
        // the BaseZeroProvider context to be mounted.
        return null;
    }

    return (
        <BaseZeroProvider zero={zero}>
            <ZeroReconnectHandler zero={zero} />
            {children}
        </BaseZeroProvider>
    );
}
