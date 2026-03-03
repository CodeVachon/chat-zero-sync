import { defineMutator, defineMutators } from "@rocicorp/zero";
import { z } from "zod";
import { zql } from "@/zero/queries";

// ---------------------------------------------------------------------------
// Content schema for TipTap documents.
//
// Zero's defineMutator requires all schemas to validate to ReadonlyJSONValue,
// which is incompatible with z.unknown() (too wide). Using z.any() satisfies
// Zero's type constraint. Runtime structural validation is performed inside
// server-side guards via assertTiptapDoc() below.
// ---------------------------------------------------------------------------
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const tiptapContentSchema = z.any();

/**
 * Runtime guard: asserts that `content` is a TipTap document root node
 * (`{ type: "doc", ... }`). Only called from `tx.location === "server"` guards
 * so it never executes in the optimistic client path.
 */
function assertTiptapDoc(content: unknown): void {
    if (
        typeof content !== "object" ||
        content === null ||
        (content as Record<string, unknown>).type !== "doc"
    ) {
        throw new Error("Invalid message content: must be a TipTap document");
    }
}

// ---------------------------------------------------------------------------
// Shared mutator definitions — run optimistically on the client and
// authoritatively on the server (via the /api/zero/mutate endpoint).
//
// Permission checks guarded by `tx.location === "server"` run only
// server-side, where `tx.run()` returns authoritative Postgres data.
// ---------------------------------------------------------------------------

export const mutators = defineMutators({
    // -------------------------------------------------------------------------
    // Messages
    // -------------------------------------------------------------------------
    messages: {
        send: defineMutator(
            z.object({
                id: z.string(),
                channelId: z.string(),
                content: tiptapContentSchema
            }),
            async ({ tx, ctx, args: { id, channelId, content } }) => {
                if (tx.location === "server") {
                    assertTiptapDoc(content);
                    // Verify caller is a member of this channel
                    const membership = await tx.run(
                        zql.channelMembers
                            .where("channelId", channelId)
                            .where("userId", ctx.userID)
                            .limit(1)
                    );
                    if (membership.length === 0) {
                        throw new Error("Access denied: not a member of this channel");
                    }
                }

                await tx.mutate.messages.insert({
                    id,
                    channelId,
                    userId: ctx.userID,
                    content,
                    isDeleted: false,
                    createdAt: Date.now(),
                    updatedAt: Date.now()
                });
            }
        ),

        edit: defineMutator(
            z.object({ id: z.string(), content: tiptapContentSchema }),
            async ({ tx, ctx, args: { id, content } }) => {
                if (tx.location === "server") {
                    assertTiptapDoc(content);
                    const message = await tx.run(zql.messages.where("id", id).one());
                    if (!message || message.userId !== ctx.userID) {
                        throw new Error("Access denied: you do not own this message");
                    }
                }

                await tx.mutate.messages.update({
                    id,
                    content,
                    updatedAt: Date.now()
                });
            }
        ),

        delete: defineMutator(z.object({ id: z.string() }), async ({ tx, ctx, args: { id } }) => {
            if (tx.location === "server") {
                const message = await tx.run(zql.messages.where("id", id).one());
                if (!message) return;

                const isOwner = message.userId === ctx.userID;
                if (!isOwner) {
                    // Check if caller is a channel owner or global admin
                    const membership = await tx.run(
                        zql.channelMembers
                            .where("channelId", message.channelId)
                            .where("userId", ctx.userID)
                            .limit(1)
                    );
                    const isChannelOwner = membership.length > 0 && membership[0].role === "owner";
                    const isAdmin = ctx.role === "admin";

                    if (!isChannelOwner && !isAdmin) {
                        throw new Error("Access denied: insufficient permissions");
                    }
                }
            }

            await tx.mutate.messages.update({ id, isDeleted: true });
        })
    },

    // -------------------------------------------------------------------------
    // Direct Messages
    // -------------------------------------------------------------------------
    directMessages: {
        send: defineMutator(
            z.object({
                id: z.string(),
                conversationId: z.string(),
                content: tiptapContentSchema
            }),
            async ({ tx, ctx, args: { id, conversationId, content } }) => {
                if (tx.location === "server") {
                    assertTiptapDoc(content);
                    const conv = await tx.run(
                        zql.dmConversations.where("id", conversationId).one()
                    );
                    if (!conv || (conv.user1Id !== ctx.userID && conv.user2Id !== ctx.userID)) {
                        throw new Error("Access denied: not a participant in this conversation");
                    }
                }

                const now = Date.now();
                await tx.mutate.directMessages.insert({
                    id,
                    conversationId,
                    senderId: ctx.userID,
                    content,
                    isDeleted: false,
                    createdAt: now,
                    updatedAt: now
                });
                // Denormalize the latest-message timestamp so the sidebar can show
                // accurate unread dots without fetching all messages per conversation.
                await tx.mutate.dmConversations.update({
                    id: conversationId,
                    lastMessageAt: now
                });
            }
        ),

        edit: defineMutator(
            z.object({ id: z.string(), content: tiptapContentSchema }),
            async ({ tx, ctx, args: { id, content } }) => {
                if (tx.location === "server") {
                    assertTiptapDoc(content);
                    const dm = await tx.run(zql.directMessages.where("id", id).one());
                    if (!dm || dm.senderId !== ctx.userID) {
                        throw new Error("Access denied: you do not own this message");
                    }
                }

                await tx.mutate.directMessages.update({
                    id,
                    content,
                    updatedAt: Date.now()
                });
            }
        ),

        delete: defineMutator(z.object({ id: z.string() }), async ({ tx, ctx, args: { id } }) => {
            if (tx.location === "server") {
                const dm = await tx.run(zql.directMessages.where("id", id).one());
                if (!dm || dm.senderId !== ctx.userID) {
                    throw new Error("Access denied: you do not own this message");
                }
            }

            await tx.mutate.directMessages.update({ id, isDeleted: true });
        })
    },

    // -------------------------------------------------------------------------
    // Channels
    // -------------------------------------------------------------------------
    channels: {
        create: defineMutator(
            z.object({
                id: z.string().min(1),
                memberId: z.string().min(1),
                name: z.string().min(1).max(100),
                slug: z.string().min(1).max(100),
                description: z.string().optional(),
                isPrivate: z.boolean().default(false)
            }),
            async ({ tx, ctx, args: { id, memberId, name, slug, description, isPrivate } }) => {
                if (tx.location === "server") {
                    // Guard against duplicate slugs — surface a user-friendly error
                    // rather than a raw Postgres UNIQUE constraint violation.
                    const existing = await tx.run(zql.channels.where("slug", slug).limit(1));
                    if (existing.length > 0) {
                        throw new Error(
                            `A channel with the name "${name}" already exists. Please choose a different name.`
                        );
                    }
                }

                await tx.mutate.channels.insert({
                    id,
                    name,
                    slug,
                    description: description ?? null,
                    isPrivate,
                    isArchived: false,
                    createdBy: ctx.userID,
                    createdAt: Date.now(),
                    updatedAt: Date.now()
                });

                // Add the creator as an owner member
                await tx.mutate.channelMembers.insert({
                    id: memberId,
                    channelId: id,
                    userId: ctx.userID,
                    role: "owner",
                    joinedAt: Date.now()
                });
            }
        ),

        update: defineMutator(
            z.object({
                id: z.string(),
                name: z.string().min(1).max(100).optional(),
                description: z.string().optional(),
                isPrivate: z.boolean().optional()
            }),
            async ({ tx, ctx, args: { id, name, description, isPrivate } }) => {
                if (tx.location === "server") {
                    await assertChannelOwnerOrAdmin(tx, ctx, id);
                }

                await tx.mutate.channels.update({
                    id,
                    ...(name !== undefined && { name }),
                    ...(description !== undefined && { description }),
                    ...(isPrivate !== undefined && { isPrivate }),
                    updatedAt: Date.now()
                });
            }
        ),

        archive: defineMutator(z.object({ id: z.string() }), async ({ tx, ctx, args: { id } }) => {
            if (tx.location === "server") {
                const channel = await tx.run(zql.channels.where("id", id).one());
                if (channel?.slug === "general") {
                    throw new Error("The #general channel cannot be archived");
                }
                await assertChannelOwnerOrAdmin(tx, ctx, id);
            }

            await tx.mutate.channels.update({ id, isArchived: true, updatedAt: Date.now() });
        }),

        join: defineMutator(
            z.object({ channelId: z.string(), memberId: z.string() }),
            async ({ tx, ctx, args: { channelId, memberId } }) => {
                if (tx.location === "server") {
                    const channel = await tx.run(zql.channels.where("id", channelId).one());
                    if (!channel || channel.isPrivate) {
                        throw new Error("Access denied: cannot join a private channel directly");
                    }
                }

                await tx.mutate.channelMembers.insert({
                    id: memberId,
                    channelId,
                    userId: ctx.userID,
                    role: "member",
                    joinedAt: Date.now()
                });
            }
        ),

        leave: defineMutator(
            z.object({ channelId: z.string() }),
            async ({ tx, ctx, args: { channelId } }) => {
                if (tx.location === "server") {
                    const membership = await tx.run(
                        zql.channelMembers
                            .where("channelId", channelId)
                            .where("userId", ctx.userID)
                            .one()
                    );
                    if (!membership) return;

                    if (membership.role === "owner") {
                        // Prevent leaving if sole owner
                        const owners = await tx.run(
                            zql.channelMembers.where("channelId", channelId).where("role", "owner")
                        );
                        if (owners.length <= 1) {
                            throw new Error(
                                "Cannot leave: you are the sole owner. Transfer ownership first."
                            );
                        }
                    }

                    // Delete using the already-fetched ID — avoids a second tx.run() call
                    await tx.mutate.channelMembers.delete({ id: membership.id });
                    return;
                }

                // Optimistic client path: look up the membership from the local Zero cache
                // and delete it immediately for instant UI feedback. The server guard above
                // will validate ownership rules and roll back if they are violated.
                const memberships = await tx.run(
                    zql.channelMembers
                        .where("channelId", channelId)
                        .where("userId", ctx.userID)
                        .limit(1)
                );
                if (memberships.length > 0) {
                    await tx.mutate.channelMembers.delete({ id: memberships[0].id });
                }
            }
        ),

        invite: defineMutator(
            z.object({
                channelId: z.string(),
                userId: z.string(),
                memberId: z.string()
            }),
            async ({ tx, ctx, args: { channelId, userId, memberId } }) => {
                if (tx.location === "server") {
                    await assertChannelOwnerOrAdmin(tx, ctx, channelId);

                    // Guard against duplicate membership — produces a friendly error
                    // rather than letting Postgres throw a raw UNIQUE constraint violation.
                    const existing = await tx.run(
                        zql.channelMembers
                            .where("channelId", channelId)
                            .where("userId", userId)
                            .limit(1)
                    );
                    if (existing.length > 0) {
                        throw new Error("User is already a member of this channel");
                    }
                }

                await tx.mutate.channelMembers.insert({
                    id: memberId,
                    channelId,
                    userId,
                    role: "member",
                    joinedAt: Date.now()
                });
            }
        ),

        removeMember: defineMutator(
            z.object({ channelId: z.string(), userId: z.string() }),
            async ({ tx, ctx, args: { channelId, userId } }) => {
                if (tx.location === "server") {
                    await assertChannelOwnerOrAdmin(tx, ctx, channelId);

                    const targetMembership = await tx.run(
                        zql.channelMembers
                            .where("channelId", channelId)
                            .where("userId", userId)
                            .one()
                    );
                    if (!targetMembership) return;

                    // Prevent orphaning the channel by removing its last owner
                    if (targetMembership.role === "owner") {
                        const owners = await tx.run(
                            zql.channelMembers.where("channelId", channelId).where("role", "owner")
                        );
                        if (owners.length <= 1) {
                            throw new Error(
                                "Cannot remove the last owner. Transfer ownership first."
                            );
                        }
                    }

                    await tx.mutate.channelMembers.delete({ id: targetMembership.id });
                    return;
                }

                // Optimistic client path
                const memberships = await tx.run(
                    zql.channelMembers
                        .where("channelId", channelId)
                        .where("userId", userId)
                        .limit(1)
                );
                if (memberships.length > 0) {
                    await tx.mutate.channelMembers.delete({ id: memberships[0].id });
                }
            }
        ),

        delete: defineMutator(z.object({ id: z.string() }), async ({ tx, ctx, args: { id } }) => {
            if (tx.location === "server") {
                if (ctx.role !== "admin") {
                    throw new Error("Access denied: only admins can delete channels");
                }
                const channel = await tx.run(zql.channels.where("id", id).one());
                if (channel?.slug === "general") {
                    throw new Error("The #general channel cannot be deleted");
                }
            }

            await tx.mutate.channels.delete({ id });
        })
    },

    // -------------------------------------------------------------------------
    // DM Conversations
    // -------------------------------------------------------------------------
    dmConversations: {
        create: defineMutator(
            z.object({
                id: z.string().min(1),
                otherUserId: z.string().min(1)
            }),
            async ({ tx, ctx, args: { id, otherUserId } }) => {
                if (tx.location === "server") {
                    // Prevent self-DMs
                    if (ctx.userID === otherUserId) {
                        throw new Error("Cannot create a DM conversation with yourself");
                    }

                    // Verify the other user exists and is active
                    const otherUser = await tx.run(
                        zql.users.where("id", otherUserId).where("isActive", true).one()
                    );
                    if (!otherUser) {
                        throw new Error("User not found or is inactive");
                    }

                    // Guard against duplicate conversations (race condition between two
                    // simultaneous creates for the same pair). The DB UNIQUE constraint
                    // will also catch this, but a friendly error is better than a crash.
                    const [u1, u2] = [ctx.userID, otherUserId].sort();
                    const existing = await tx.run(
                        zql.dmConversations.where("user1Id", u1).where("user2Id", u2).one()
                    );
                    if (existing) {
                        throw new Error("A conversation with this user already exists");
                    }
                }

                // Enforce user1_id < user2_id (lexicographic order)
                const [user1Id, user2Id] = [ctx.userID, otherUserId].sort();
                const now = Date.now();

                // Initialise both lastReadAt to now so a brand-new conversation with
                // no messages yet does not immediately show the unread dot for either
                // participant. The dot will only appear after an actual message arrives.
                await tx.mutate.dmConversations.insert({
                    id,
                    user1Id,
                    user2Id,
                    createdAt: now,
                    user1LastReadAt: now,
                    user2LastReadAt: now
                });
            }
        ),

        updateLastRead: defineMutator(
            z.object({ conversationId: z.string() }),
            async ({ tx, ctx, args: { conversationId } }) => {
                const conv = await tx.run(zql.dmConversations.where("id", conversationId).one());
                if (!conv) return;

                const isUser1 = conv.user1Id === ctx.userID;
                const isUser2 = conv.user2Id === ctx.userID;
                if (!isUser1 && !isUser2) return; // not a participant — silently ignore

                const now = Date.now();
                if (isUser1) {
                    await tx.mutate.dmConversations.update({
                        id: conversationId,
                        user1LastReadAt: now
                    });
                } else {
                    await tx.mutate.dmConversations.update({
                        id: conversationId,
                        user2LastReadAt: now
                    });
                }
            }
        )
    },

    // -------------------------------------------------------------------------
    // User Preferences
    // -------------------------------------------------------------------------
    userPreferences: {
        update: defineMutator(
            z.object({
                displayName: z.string().min(2).max(50).optional(),
                primaryColor: z
                    .string()
                    .regex(/^#[0-9a-fA-F]{6}$/)
                    .optional(),
                dateFormat: z.enum(["MM/DD/YYYY", "DD/MM/YYYY", "YYYY-MM-DD"]).optional(),
                timeFormat: z.enum(["12h", "24h"]).optional(),
                theme: z.enum(["light", "dark", "system"]).optional()
            }),
            async ({ tx, ctx, args }) => {
                await tx.mutate.userPreferences.update({
                    userId: ctx.userID,
                    ...args,
                    updatedAt: Date.now()
                });
            }
        )
    }
});

export type Mutators = typeof mutators;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Asserts that the calling user is the channel owner or a global admin.
 * Only call this from within `tx.location === "server"` guards.
 */
async function assertChannelOwnerOrAdmin(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    tx: any,
    ctx: { userID: string; role: string },
    channelId: string
): Promise<void> {
    const isAdmin = ctx.role === "admin";
    if (isAdmin) return;

    const membership = await tx.run(
        zql.channelMembers.where("channelId", channelId).where("userId", ctx.userID).one()
    );

    if (!membership || membership.role !== "owner") {
        throw new Error("Access denied: you must be the channel owner or an admin");
    }
}
