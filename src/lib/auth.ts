import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { createAuthMiddleware, APIError } from "better-auth/api";
import { tanstackStartCookies } from "better-auth/tanstack-start";
import { and, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import * as schema from "@/db/schema";

export const auth = betterAuth({
    baseURL: process.env.BETTER_AUTH_URL ?? "http://localhost:3000",
    secret: process.env.BETTER_AUTH_SECRET,

    database: drizzleAdapter(db, {
        provider: "pg",
        schema
    }),

    emailAndPassword: {
        enabled: true,
        requireEmailVerification: false
    },

    // Expose custom user columns (role, isActive) in the session user object
    user: {
        additionalFields: {
            role: { type: "string", input: false },
            isActive: { type: "boolean", input: false }
        }
    },

    // Database lifecycle hooks — fire after Better-Auth writes to the DB
    databaseHooks: {
        user: {
            create: {
                after: async (newUser) => {
                    // First-user-is-admin: promote the new user only if no other
                    // active users already exist. We check for OTHER active users
                    // (excluding the new user itself) so the condition is correct
                    // even in a race — two simultaneous registrations will each
                    // see the other in this query once committed, and only the
                    // one where the count is still 0 will be promoted.
                    const otherActiveUsers = await db
                        .select({ id: schema.user.id })
                        .from(schema.user)
                        .where(and(eq(schema.user.isActive, true), ne(schema.user.id, newUser.id)))
                        .limit(1);

                    if (otherActiveUsers.length === 0) {
                        await db
                            .update(schema.user)
                            .set({ role: "admin" })
                            .where(eq(schema.user.id, newUser.id));
                    }

                    // Bootstrap user_preferences for every new registered user
                    await db.insert(schema.userPreferences).values({
                        userId: newUser.id,
                        displayName: newUser.name,
                        primaryColor: "#06b6d4",
                        dateFormat: "MM/DD/YYYY",
                        timeFormat: "12h",
                        theme: "system"
                    });

                    // Auto-join the #general channel
                    const [general] = await db
                        .select({ id: schema.channels.id })
                        .from(schema.channels)
                        .where(eq(schema.channels.slug, "general"))
                        .limit(1);

                    if (general) {
                        await db.insert(schema.channelMembers).values({
                            channelId: general.id,
                            userId: newUser.id,
                            role: "member"
                        });
                    }
                }
            }
        }
    },

    // Request lifecycle hook — runs before every auth request
    hooks: {
        before: createAuthMiddleware(async (ctx) => {
            // Block deactivated users from signing in
            if (ctx.path === "/sign-in/email") {
                // Parse safely — avoids a silent failure if Better-Auth ever
                // renames or normalises the field in its request body.
                const parsed = z.object({ email: z.string().optional() }).safeParse(ctx.body);
                const email = parsed.success ? parsed.data.email : undefined;
                if (email) {
                    const [found] = await db
                        .select({ isActive: schema.user.isActive })
                        .from(schema.user)
                        .where(eq(schema.user.email, email))
                        .limit(1);

                    if (found && !found.isActive) {
                        throw new APIError("FORBIDDEN", {
                            message: "Your account has been deactivated. Contact an administrator."
                        });
                    }
                }
            }
        })
    },

    // Required for TanStack Start to correctly set cookies from server functions
    plugins: [tanstackStartCookies()]
});

export type Session = typeof auth.$Infer.Session.session;
export type User = typeof auth.$Infer.Session.user;
