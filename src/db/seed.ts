/**
 * Seed script — creates default channels.
 *
 * The #general and #announcements channels require a `created_by` FK to `user`.
 * We insert a system sentinel user that owns these channels. In Phase 3, the
 * first registered human user will be promoted to admin automatically.
 *
 * Run: bun run db:seed
 */

import { db } from "@/db";
import { channels, user } from "@/db/schema";
import { eq } from "drizzle-orm";

const SYSTEM_USER_ID = "system";

async function seed() {
    console.log("Seeding database...");

    // 1. Ensure the system sentinel user exists
    const existingSystem = await db
        .select({ id: user.id })
        .from(user)
        .where(eq(user.id, SYSTEM_USER_ID));

    if (existingSystem.length === 0) {
        await db.insert(user).values({
            id: SYSTEM_USER_ID,
            name: "System",
            email: "system@localhost",
            emailVerified: true,
            role: "admin",
            isActive: false // never signs in
        });
        console.log("  Created system sentinel user");
    }

    // 2. Seed #general channel
    const existingGeneral = await db
        .select({ id: channels.id })
        .from(channels)
        .where(eq(channels.slug, "general"));

    if (existingGeneral.length === 0) {
        await db.insert(channels).values({
            name: "General",
            slug: "general",
            description: "General discussion for everyone",
            isPrivate: false,
            isArchived: false,
            createdBy: SYSTEM_USER_ID
        });
        console.log("  Created #general channel");
    } else {
        console.log("  #general already exists, skipping");
    }

    // 3. Seed #announcements channel
    const existingAnnouncements = await db
        .select({ id: channels.id })
        .from(channels)
        .where(eq(channels.slug, "announcements"));

    if (existingAnnouncements.length === 0) {
        await db.insert(channels).values({
            name: "Announcements",
            slug: "announcements",
            description: "Important announcements from the team",
            isPrivate: false,
            isArchived: false,
            createdBy: SYSTEM_USER_ID
        });
        console.log("  Created #announcements channel");
    } else {
        console.log("  #announcements already exists, skipping");
    }

    console.log("Seeding complete.");
    process.exit(0);
}

seed().catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
});
