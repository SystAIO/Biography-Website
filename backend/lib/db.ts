/**
 * Thin, parameterised PostgreSQL access layer.
 *
 * Every value is bound with $1/$2 placeholders — table and column names come
 * only from our own source, never from request input. A single Pool is shared
 * by the process; `withTransaction` hands out a dedicated client for the
 * multi-statement writes (biography autosave, decisions, OTP consumption).
 */
import { Pool, PoolClient, QueryResult, QueryResultRow } from "pg";

let pool: Pool | null = null;

export function getPool(): Pool {
  if (!pool) {
    const url = String(process.env.DATABASE_URL ?? "").trim();
    if (!url) {
      throw new Error(
        "DATABASE_URL is not set. Add it to backend/.env, e.g. " +
          "postgres://celebbio:password@127.0.0.1:5432/celebbio"
      );
    }
    pool = new Pool({ connectionString: url, max: 10, idleTimeoutMillis: 30000 });
    pool.on("error", (err) => console.error("Postgres pool error:", err.message));
  }
  return pool;
}

export async function query<T extends QueryResultRow = any>(
  text: string,
  params: any[] = []
): Promise<QueryResult<T>> {
  return getPool().query<T>(text, params);
}

export async function all<T extends QueryResultRow = any>(
  text: string,
  params: any[] = []
): Promise<T[]> {
  return (await query<T>(text, params)).rows;
}

export async function one<T extends QueryResultRow = any>(
  text: string,
  params: any[] = []
): Promise<T | null> {
  const rows = await all<T>(text, params);
  return rows[0] ?? null;
}

export async function withTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

/** Map a snake_case Postgres row to the camelCase shape the UI consumes. */
export function camel(row: any): any {
  if (!row || typeof row !== "object") return row;
  if (Array.isArray(row)) return row.map(camel);
  const out: Record<string, any> = {};
  for (const [key, value] of Object.entries(row)) {
    const camelKey = key.replace(/_([a-z])/g, (_m, c: string) => c.toUpperCase());
    out[camelKey] = value instanceof Date ? value.toISOString() : value;
  }
  return out;
}

export function camelAll(rows: any[]): any[] {
  return rows.map(camel);
}
