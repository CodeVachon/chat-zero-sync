import { check, index, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { user } from "./auth";

export const dmConversations = pgTable(
    "dm_conversations",
    {
        id: uuid("id").primaryKey().defaultRandom(),
        user1Id: text("user1_id")
            .notNull()
            .references(() => user.id, { onDelete: "cascade" }),
        user2Id: text("user2_id")
            .notNull()
            .references(() => user.id, { onDelete: "cascade" }),
        createdAt: timestamp("created_at").notNull().defaultNow(),
        user1LastReadAt: timestamp("user1_last_read_at"),
        user2LastReadAt: timestamp("user2_last_read_at"),
        // Denormalized latest-message timestamp for efficient unread detection in the sidebar.
        // Updated by the directMessages.send mutator each time a message is sent.
        lastMessageAt: timestamp("last_message_at")
    },
    (table) => [
        unique("dm_conversations_pair_unique").on(table.user1Id, table.user2Id),
        check("dm_conversations_sorted_pair", sql`${table.user1Id} < ${table.user2Id}`),
        // Individual indexes so the sidebar OR query (user1_id = X OR user2_id = X)
        // can use an index scan rather than a full table scan.
        index("dm_conversations_user1_idx").on(table.user1Id),
        index("dm_conversations_user2_idx").on(table.user2Id)
    ]
);
