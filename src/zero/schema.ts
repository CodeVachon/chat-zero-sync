import { boolean, createSchema, json, number, relationships, string, table } from "@rocicorp/zero";

// ---------------------------------------------------------------------------
// Table Definitions
// Each table mirrors its Drizzle counterpart exactly. Timestamps are stored
// as `number` (Unix ms). UUIDs and nanoid PKs are stored as `string`.
// ---------------------------------------------------------------------------

export const users = table("users")
    .from("user")
    .columns({
        id: string(),
        name: string(),
        // email is intentionally excluded — never expose PII via Zero real-time sync.
        // If email is needed in admin contexts, query Drizzle directly in a server fn.
        role: string(),
        isActive: boolean().from("is_active"),
        createdAt: number().from("created_at"),
        updatedAt: number().from("updated_at")
    })
    .primaryKey("id");

export const userPreferences = table("userPreferences")
    .from("user_preferences")
    .columns({
        userId: string().from("user_id"),
        displayName: string().optional().from("display_name"),
        primaryColor: string().optional().from("primary_color"),
        dateFormat: string().optional().from("date_format"),
        timeFormat: string().optional().from("time_format"),
        theme: string().optional().from("theme"),
        updatedAt: number().optional().from("updated_at")
    })
    .primaryKey("userId");

export const channels = table("channels")
    .columns({
        id: string(),
        name: string(),
        slug: string(),
        description: string().optional(),
        isPrivate: boolean().from("is_private"),
        isArchived: boolean().from("is_archived"),
        createdBy: string().from("created_by"),
        createdAt: number().from("created_at"),
        updatedAt: number().from("updated_at")
    })
    .primaryKey("id");

export const channelMembers = table("channelMembers")
    .from("channel_members")
    .columns({
        id: string(),
        channelId: string().from("channel_id"),
        userId: string().from("user_id"),
        role: string(),
        joinedAt: number().from("joined_at")
    })
    .primaryKey("id");

export const messages = table("messages")
    .columns({
        id: string(),
        channelId: string().from("channel_id"),
        userId: string().optional().from("user_id"),
        content: json(),
        isDeleted: boolean().from("is_deleted"),
        createdAt: number().from("created_at"),
        updatedAt: number().from("updated_at")
    })
    .primaryKey("id");

export const dmConversations = table("dmConversations")
    .from("dm_conversations")
    .columns({
        id: string(),
        user1Id: string().from("user1_id"),
        user2Id: string().from("user2_id"),
        createdAt: number().from("created_at"),
        user1LastReadAt: number().optional().from("user1_last_read_at"),
        user2LastReadAt: number().optional().from("user2_last_read_at"),
        lastMessageAt: number().optional().from("last_message_at")
    })
    .primaryKey("id");

export const directMessages = table("directMessages")
    .from("direct_messages")
    .columns({
        id: string(),
        conversationId: string().from("conversation_id"),
        senderId: string().optional().from("sender_id"),
        content: json(),
        isDeleted: boolean().from("is_deleted"),
        createdAt: number().from("created_at"),
        updatedAt: number().from("updated_at")
    })
    .primaryKey("id");

// ---------------------------------------------------------------------------
// Relationships
// ---------------------------------------------------------------------------

const channelRelationships = relationships(channels, ({ many }) => ({
    messages: many({
        sourceField: ["id"],
        destSchema: messages,
        destField: ["channelId"]
    }),
    members: many({
        sourceField: ["id"],
        destSchema: channelMembers,
        destField: ["channelId"]
    })
}));

const channelMemberRelationships = relationships(channelMembers, ({ one }) => ({
    user: one({
        sourceField: ["userId"],
        destField: ["id"],
        destSchema: users
    }),
    channel: one({
        sourceField: ["channelId"],
        destField: ["id"],
        destSchema: channels
    })
}));

const messageRelationships = relationships(messages, ({ one }) => ({
    user: one({
        sourceField: ["userId"],
        destField: ["id"],
        destSchema: users
    }),
    channel: one({
        sourceField: ["channelId"],
        destField: ["id"],
        destSchema: channels
    })
}));

const dmConversationRelationships = relationships(dmConversations, ({ one, many }) => ({
    messages: many({
        sourceField: ["id"],
        destSchema: directMessages,
        destField: ["conversationId"]
    }),
    user1: one({
        sourceField: ["user1Id"],
        destField: ["id"],
        destSchema: users
    }),
    user2: one({
        sourceField: ["user2Id"],
        destField: ["id"],
        destSchema: users
    })
}));

const directMessageRelationships = relationships(directMessages, ({ one }) => ({
    sender: one({
        sourceField: ["senderId"],
        destField: ["id"],
        destSchema: users
    }),
    conversation: one({
        sourceField: ["conversationId"],
        destField: ["id"],
        destSchema: dmConversations
    })
}));

const userPreferencesRelationships = relationships(userPreferences, ({ one }) => ({
    user: one({
        sourceField: ["userId"],
        destField: ["id"],
        destSchema: users
    })
}));

// ---------------------------------------------------------------------------
// Schema
// ---------------------------------------------------------------------------

export const schema = createSchema({
    tables: [
        users,
        userPreferences,
        channels,
        channelMembers,
        messages,
        dmConversations,
        directMessages
    ],
    relationships: [
        channelRelationships,
        channelMemberRelationships,
        messageRelationships,
        dmConversationRelationships,
        directMessageRelationships,
        userPreferencesRelationships
    ]
});

export type Schema = typeof schema;

// ---------------------------------------------------------------------------
// Context — authenticated user info available in all queries and mutators
// ---------------------------------------------------------------------------

export type AppContext = {
    userID: string;
    role: "admin" | "member";
};

// Register schema and context globally so they don't need to be passed
// explicitly to every Zero API call.
declare module "@rocicorp/zero" {
    interface DefaultTypes {
        schema: Schema;
        context: AppContext;
    }
}
