import { createFileRoute } from "@tanstack/react-router";
import { mustGetQuery } from "@rocicorp/zero";
import { handleQueryRequest } from "@rocicorp/zero/server";
import { jwtVerify } from "jose";
import { schema, type AppContext } from "@/zero/schema";
import { queries } from "@/zero/queries";

/**
 * POST /api/zero/queries
 *
 * Called by zero-cache to resolve named queries to ZQL expressions.
 * The client's JWT is forwarded in `Authorization: Bearer <token>`.
 *
 * This endpoint is the read security boundary: all per-user access control
 * is enforced inside each query definition via the `ctx` parameter.
 */
async function handleQueriesRequest(request: Request): Promise<Response> {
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
    // Transform each named query to a ZQL expression with the caller's context
    // ---------------------------------------------------------------------------
    const result = await handleQueryRequest(
        (name, args) => {
            const query = mustGetQuery(queries, name);
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            return query.fn({ args: args as any, ctx });
        },
        schema,
        request
    );

    return new Response(JSON.stringify(result), {
        status: 200,
        headers: { "Content-Type": "application/json" }
    });
}

export const Route = createFileRoute("/api/zero/queries")({
    server: {
        handlers: {
            POST: ({ request }: { request: Request }) => handleQueriesRequest(request)
        }
    }
});
