import { Pool } from "pg";

if (!process.env.DATABASE_URL) console.warn("DATABASE_URL is not configured.");
export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_SSL === "disable" ? false : { rejectUnauthorized: process.env.DATABASE_SSL_REJECT_UNAUTHORIZED !== "false" },
  max: 5,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 10_000,
});
export async function query<T extends Record<string, unknown> = Record<string, unknown>>(sql: string, values: unknown[] = []) {
  return pool.query<T>(sql, values);
}
