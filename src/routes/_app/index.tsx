import { createFileRoute, redirect } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { eq, asc } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import { channelMembers, channels } from "@/db/schema";

// ---------------------------------------------------------------------------
// Server function — find the user's first channel membership
// ---------------------------------------------------------------------------

const getFirstChannelId = createServerFn().handler(async () => {
    const request = getRequest();
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session) return null;

    // Try to get the user's first joined channel (ordered by joinedAt)
    const [membership] = await db
        .select({ channelId: channelMembers.channelId })
        .from(channelMembers)
        .where(eq(channelMembers.userId, session.user.id))
        .orderBy(asc(channelMembers.joinedAt))
        .limit(1);

    if (membership) return membership.channelId;

    // Fallback: return the #general channel ID
    const [general] = await db
        .select({ id: channels.id })
        .from(channels)
        .where(eq(channels.slug, "general"))
        .limit(1);

    return general?.id ?? null;
});

// ---------------------------------------------------------------------------
// Route — redirect server-side to the first channel
// ---------------------------------------------------------------------------

export const Route = createFileRoute("/_app/")({
    beforeLoad: async () => {
        const channelId = await getFirstChannelId();
        if (channelId) {
            throw redirect({ to: "/channels/$channelId", params: { channelId } });
        }
        // No channels at all — stay on this page and show a message
    },
    component: NoChannels
});

function NoChannels() {
    return (
        <div className="flex flex-1 items-center justify-center text-muted-foreground">
            No channels available. Ask an admin to create one.
        </div>
    );
}
