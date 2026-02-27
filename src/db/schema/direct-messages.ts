import { boolean, index, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { user } from "./auth";
import { dmConversations } from "./dm-conversations";

export const directMessages = pgTable(
    "direct_messages",
    {
        id: text("id").primaryKey(), // nanoid(), generated client-side
        conversationId: uuid("conversation_id")
            .notNull()
            .references(() => dmConversations.id, { onDelete: "cascade" }),
        senderId: text("sender_id").references(() => user.id, { onDelete: "set null" }),
        content: jsonb("content").notNull(),
        isDeleted: boolean("is_deleted").notNull().default(false),
        createdAt: timestamp("created_at").notNull().defaultNow(),
        updatedAt: timestamp("updated_at")
            .notNull()
            .defaultNow()
            .$onUpdate(() => new Date())
    },
    (table) => [
        index("direct_messages_conversation_created_idx").on(table.conversationId, table.createdAt)
    ]
);
