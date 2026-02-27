import { createBuilder, defineQueries, defineQueryWithType } from "@rocicorp/zero";
import { z } from "zod";
import { schema, type AppContext } from "@/zero/schema";

// ZQL query builder — used throughout this file
export const zql = createBuilder(schema);

// Typed defineQuery helper — binds AppContext so we don't annotate it everywhere
const defineAppQuery = defineQueryWithType<AppContext>();

// ---------------------------------------------------------------------------
// Query definitions
// All security-relevant filtering is applied in the function bodies below.
// These same definitions are used on both client and server.
// ---------------------------------------------------------------------------

export const queries = defineQueries({
    /**
     * All active workspace users (safe fields only — no email exposed to clients).
     * Used for @mentions, DM user picker, admin panel, etc.
     */
    users: defineAppQuery(() => zql.users.where("isActive", true).orderBy("name", "asc")),

    /**
     * Current user's own preferences — no other user can query another's prefs.
     */
    userPreferences: defineAppQuery(({ ctx: { userID } }) =>
        zql.userPreferences.where("userId", userID)
    ),

    /**
     * Channels visible to the caller:
     *   - All public (non-private) channels
     *   - Private channels where the caller is a member
     */
    channels: defineAppQuery(({ ctx: { userID } }) =>
        zql.channels
            .where(({ or, cmp, exists }) =>
                or(
                    cmp("isPrivate", false),
                    exists("members", (q) => q.where("userId", userID))
                )
            )
            .orderBy("name", "asc")
    ),

    /**
     * All channel memberships for the current user — used to determine which
     * channels the user has already joined (e.g. in the Browse Channels page).
     */
    myChannelMemberships: defineAppQuery(({ ctx: { userID } }) =>
        zql.channelMembers.where("userId", userID)
    ),

    /**
     * Members of a specific channel — only returned if the caller is also a member.
     */
    channelMembers: defineAppQuery(
        z.object({ channelId: z.string() }),
        ({ args: { channelId }, ctx: { userID } }) =>
            zql.channelMembers.where("channelId", channelId).where(({ exists }) =>
                // Ensure the caller is a member of this channel before returning any members
                exists("channel", (q) => q.related("members", (m) => m.where("userId", userID)))
            )
    ),

    /**
     * Messages in a channel — only returned if the caller is a channel member.
     */
    channelMessages: defineAppQuery(
        z.object({ channelId: z.string() }),
        ({ args: { channelId }, ctx: { userID } }) =>
            zql.messages
                .where("channelId", channelId)
                .where(({ exists }) =>
                    // Caller must be a member of the channel to read its messages
                    exists("channel", (q) => q.related("members", (m) => m.where("userId", userID)))
                )
                .orderBy("createdAt", "asc")
    ),

    /**
     * DM conversations for the current user.
     */
    dmConversations: defineAppQuery(({ ctx: { userID } }) =>
        zql.dmConversations
            .where(({ or, cmp }) => or(cmp("user1Id", userID), cmp("user2Id", userID)))
            .orderBy("createdAt", "desc")
    ),

    /**
     * Direct messages in a conversation — only returned if the caller is a participant.
     */
    directMessages: defineAppQuery(
        z.object({ conversationId: z.string() }),
        ({ args: { conversationId }, ctx: { userID } }) =>
            zql.directMessages
                .where("conversationId", conversationId)
                .where(({ exists }) =>
                    // Caller must be a participant (user1 or user2) to read messages
                    exists("conversation", (q) =>
                        q.where(({ or, cmp }) => or(cmp("user1Id", userID), cmp("user2Id", userID)))
                    )
                )
                .orderBy("createdAt", "asc")
    )
});

export type Queries = typeof queries;
