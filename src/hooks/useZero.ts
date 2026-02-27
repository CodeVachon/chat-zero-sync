import { useZero as useZeroBase } from "@rocicorp/zero/react";
import type { ZeroClient } from "@/zero/client";

/**
 * Typed wrapper around Zero's `useZero()` hook.
 *
 * Returns the app-specific Zero client instance from the nearest
 * `<ZeroProvider>` ancestor. Throws with a clear message if called outside
 * of a `<ZeroProvider>` rather than producing a cryptic downstream null error.
 *
 * The return type is automatically inferred from the `DefaultTypes` declaration
 * in `@/zero/schema` (schema, mutators, and context are all typed).
 */
export function useZero(): ZeroClient {
    const zero = useZeroBase();
    if (!zero) {
        throw new Error("useZero must be called within a <ZeroProvider>");
    }
    return zero as ZeroClient;
}
