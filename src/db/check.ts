/**
 * Quick connectivity check — run with: bun src/db/check.ts
 * Verifies the DATABASE_URL is reachable and returns a result from Postgres.
 */
import postgres from "postgres";

if (!process.env.DATABASE_URL) {
    console.error("ERROR: DATABASE_URL is not set in environment");
    process.exit(1);
}

const client = postgres(process.env.DATABASE_URL);

try {
    const result = await client`SELECT 1 AS ok, current_database() AS db, version() AS version`;
    console.log("✓ Database connection successful");
    console.log(`  Database : ${result[0].db}`);
    console.log(`  Version  : ${result[0].version}`);

    const wal = await client`SHOW wal_level`;
    console.log(`  WAL level: ${wal[0].wal_level}`);

    if (wal[0].wal_level !== "logical") {
        console.warn("⚠  WARNING: wal_level is not 'logical' — Zero Sync will not work");
    } else {
        console.log("✓ wal_level=logical confirmed");
    }
} catch (err) {
    console.error("✗ Database connection failed:", err);
    process.exit(1);
} finally {
    await client.end();
}
