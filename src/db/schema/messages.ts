import { boolean, index, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { user } from "./auth";
import { channels } from "./channels";

export const messages = pgTable(
    "messages",
    {
        id: text("id").primaryKey(), // nanoid(), generated client-side
        channelId: uuid("channel_id")
            .notNull()
            .references(() => channels.id, { onDelete: "cascade" }),
        userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
        content: jsonb("content").notNull(),
        isDeleted: boolean("is_deleted").notNull().default(false),
        createdAt: timestamp("created_at").notNull().defaultNow(),
        updatedAt: timestamp("updated_at")
            .notNull()
            .defaultNow()
            .$onUpdate(() => new Date())
    },
    (table) => [index("messages_channel_created_idx").on(table.channelId, table.createdAt)]
);
