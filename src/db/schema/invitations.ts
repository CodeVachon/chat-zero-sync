import { pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { user } from "./auth";

export const invitations = pgTable("invitations", {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email"), // nullable: link-only invites have no email
    invitedBy: text("invited_by")
        .notNull()
        .references(() => user.id, { onDelete: "restrict" }),
    // onDelete: "restrict" — prevents deleting an admin who has outstanding invitations.
    // Previously "set null" contradicted the .notNull() constraint and would have
    // caused a Postgres constraint error if the inviting admin was ever deleted.
    token: text("token").notNull().unique(), // nanoid(32)
    expiresAt: timestamp("expires_at").notNull(), // default: 7 days from creation
    acceptedAt: timestamp("accepted_at"), // null = not yet used
    createdAt: timestamp("created_at").notNull().defaultNow()
});
