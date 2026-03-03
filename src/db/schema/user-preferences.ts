import { pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { user } from "./auth";

export const userPreferences = pgTable("user_preferences", {
    userId: text("user_id")
        .primaryKey()
        .references(() => user.id, { onDelete: "cascade" }),
    // displayName remains nullable — a user may not have customised it yet.
    displayName: text("display_name"),
    primaryColor: text("primary_color").notNull().default("#06b6d4"),
    dateFormat: text("date_format").notNull().default("MM/DD/YYYY"),
    timeFormat: text("time_format").notNull().default("12h"),
    theme: text("theme").notNull().default("system"),
    updatedAt: timestamp("updated_at")
        .notNull()
        .defaultNow()
        .$onUpdate(() => new Date())
});
