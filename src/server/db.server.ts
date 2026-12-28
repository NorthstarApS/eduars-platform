import { Pool, type QueryResultRow } from "pg";
import { optionalEnv } from "./env.server";

let pool: Pool | null = null;

export function getPool(): Pool {
  if (!pool) {
    const url = optionalEnv("DATABASE_URL");
    if (!url) throw new Error("missing-env:DATABASE_URL");
    pool = new Pool({ connectionString: url, max: 10 });
  }
  return pool;
}

export async function query<T extends QueryResultRow = QueryResultRow>(text: string, params: unknown[] = []) {
  return getPool().query<T>(text, params);
}

export async function withTx<T>(fn: (q: typeof query) => Promise<T>): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const q: typeof query = (text, params = []) => client.query(text, params);
    const result = await fn(q);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export async function dbHealthy(): Promise<boolean> {
  try {
    await query("select 1");
    return true;
  } catch {
    return false;
  }
}
