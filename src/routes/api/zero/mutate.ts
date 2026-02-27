import { createFileRoute } from "@tanstack/react-router";
import { mustGetMutator } from "@rocicorp/zero";
import { handleMutateRequest } from "@rocicorp/zero/server";
import { zeroDrizzle } from "@rocicorp/zero/server/adapters/drizzle";
import { jwtVerify } from "jose";
import { db } from "@/db";
import { schema, type AppContext } from "@/zero/schema";
import { mutators } from "@/zero/mutators";

// Create the Zero database provider once (wraps Drizzle for ZQL CRUD ops).
// This is a configuration object, not a live connection, so it's safe to
// create at module level.
const zeroDb = zeroDrizzle(schema, db);

/**
 * POST /api/zero/mutate
 *
 * Called by zero-cache to execute named mutators against Postgres.
 * The client's JWT is forwarded in `Authorization: Bearer <token>`.
 *
 * All input is validated by Zod inside each mutator definition.
 * Permission checks run server-side inside the mutator functions.
 */
async function handleMutateEndpoint(request: Request): Promise<Response> {
    // ---------------------------------------------------------------------------
    // Authenticate the request — validate the JWT forwarded by zero-cache
    // ---------------------------------------------------------------------------
    const authHeader = request.headers.get("Authorization") ?? "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : authHeader;

    if (!token) {
        return new Response(JSON.stringify({ error: "Unauthorized" }), {
            status: 401,
            headers: { "Content-Type": "application/json" }
        });
    }

    const secret = process.env["ZERO_AUTH_SECRET"];
    if (!secret) {
        return new Response(JSON.stringify({ error: "Server misconfiguration" }), {
            status: 500,
            headers: { "Content-Type": "application/json" }
        });
    }

    let ctx: AppContext;
    try {
        const secretKey = new TextEncoder().encode(secret);
        const { payload } = await jwtVerify(token, secretKey);

        const userID = payload.sub;
        const role = (payload["role"] as string | undefined) ?? "member";

        if (!userID) {
            throw new Error("Missing sub claim in JWT");
        }

        ctx = {
            userID,
            role: role === "admin" ? "admin" : "member"
        };
    } catch {
        return new Response(JSON.stringify({ error: "Invalid token" }), {
            status: 401,
            headers: { "Content-Type": "application/json" }
        });
    }

    // ---------------------------------------------------------------------------
    // Process each mutation using the Zero mutators registry
    // ---------------------------------------------------------------------------
    const result = await handleMutateRequest(
        zeroDb,
        (transact) =>
            transact(async (tx, name, args) => {
                const mutator = mustGetMutator(mutators, name);
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                await mutator.fn({ tx: tx as any, ctx, args });
            }),
        request
    );

    return new Response(JSON.stringify(result), {
        status: 200,
        headers: { "Content-Type": "application/json" }
    });
}

export const Route = createFileRoute("/api/zero/mutate")({
    server: {
        handlers: {
            POST: ({ request }: { request: Request }) => handleMutateEndpoint(request)
        }
    }
});
