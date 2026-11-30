import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { sql } from "drizzle-orm";
import * as schema from "./schema";

const connectionString = process.env.DATABASE_URL;

if (!connectionString && process.env.NODE_ENV !== "test") {
  console.warn("[db] DATABASE_URL is not configured yet.");
}

/**
 * Pooled PostgreSQL client configured for Supavisor / PgBouncer transaction mode (port 6543).
 * `prepare: false` is required for transaction pooling.
 */
const globalForDb = globalThis as unknown as {
  pgClient: ReturnType<typeof postgres> | undefined;
};

export const pgClient =
  globalForDb.pgClient ??
  postgres(connectionString ?? "postgresql://localhost:5432/postgres", {
    prepare: false,
    max: 10,
    idle_timeout: 20,
    connect_timeout: 8,
  });

if (process.env.NODE_ENV !== "production") {
  globalForDb.pgClient = pgClient;
}

export const db = drizzle(pgClient, { schema });

export type Database = typeof db;

/**
 * Runs a database transaction with enforced statement/lock timeouts and optional
 * session context variables for defense-in-depth scoped queries.
 */
export async function withScopedTransaction<T>(
  fn: (tx: Parameters<Parameters<typeof db.transaction>[0]>[0]) => Promise<T>,
  context?: { userId?: string; teamId?: string; role?: string },
): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`SET LOCAL statement_timeout = '10s'`);
    await tx.execute(sql`SET LOCAL lock_timeout = '3s'`);
    if (context?.userId) {
      await tx.execute(
        sql`SELECT set_config('app.current_user_id', ${context.userId}, true)`,
      );
    }
    if (context?.teamId) {
      await tx.execute(
        sql`SELECT set_config('app.current_team_id', ${context.teamId}, true)`,
      );
    }
    if (context?.role) {
      await tx.execute(
        sql`SELECT set_config('app.current_role', ${context.role}, true)`,
      );
    }
    return fn(tx);
  });
}
