import { createFileRoute } from "@tanstack/react-router";
import { SignJWT } from "jose";
import { auth } from "@/lib/auth";

/**
 * GET /api/zero/token
 *
 * Returns a signed JWT for the authenticated user. Zero clients use this
 * token to authenticate with zero-cache (Authorization: Bearer <token>).
 *
 * The JWT is signed with ZERO_AUTH_SECRET so zero-cache can verify it.
 * Payload: { sub: userId, role }
 */
async function handleTokenRequest(request: Request): Promise<Response> {
    const session = await auth.api.getSession({ headers: request.headers });

    if (!session) {
        return new Response(JSON.stringify({ error: "Unauthorized" }), {
            status: 401,
            headers: { "Content-Type": "application/json" }
        });
    }

    const secret = process.env["ZERO_AUTH_SECRET"];
    if (!secret) {
        console.error("ZERO_AUTH_SECRET is not set");
        return new Response(JSON.stringify({ error: "Server misconfiguration" }), {
            status: 500,
            headers: { "Content-Type": "application/json" }
        });
    }

    const secretKey = new TextEncoder().encode(secret);

    const token = await new SignJWT({
        sub: session.user.id,
        role: session.user.role
    })
        .setProtectedHeader({ alg: "HS256" })
        .setIssuedAt()
        .setExpirationTime("1h")
        .sign(secretKey);

    return new Response(JSON.stringify({ token }), {
        status: 200,
        headers: { "Content-Type": "application/json" }
    });
}

export const Route = createFileRoute("/api/zero/token")({
    server: {
        handlers: {
            GET: ({ request }: { request: Request }) => handleTokenRequest(request)
        }
    }
});
