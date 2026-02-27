import { pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { user } from "./auth";
import { channels } from "./channels";

export const channelMembers = pgTable(
    "channel_members",
    {
        id: uuid("id").primaryKey().defaultRandom(),
        channelId: uuid("channel_id")
            .notNull()
            .references(() => channels.id, { onDelete: "cascade" }),
        userId: text("user_id")
            .notNull()
            .references(() => user.id, { onDelete: "cascade" }),
        role: text("role").notNull().default("member"), // "owner" | "member"
        joinedAt: timestamp("joined_at").notNull().defaultNow()
    },
    (table) => [unique("channel_members_channel_user_unique").on(table.channelId, table.userId)]
);
