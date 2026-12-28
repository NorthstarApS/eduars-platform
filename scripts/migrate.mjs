import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { existsSync } from "node:fs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function loadEnv(path) {
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq < 1) continue;
    const key = trimmed.slice(0, eq);
    if (!process.env[key]) process.env[key] = trimmed.slice(eq + 1);
  }
}

loadEnv(join(root, ".data/dev.env"));
if (process.env.EDUARS_ALLOW_STAGING_ENV === "1") {
  loadEnv("/etc/eduars-staging/app.env");
}

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL missing");
  process.exit(1);
}

const client = new pg.Client({ connectionString: url });
await client.connect();
await client.query(`create table if not exists schema_migrations (id text primary key, applied_at timestamptz not null default now())`);

const dir = join(root, "migrations");
const files = readdirSync(dir).filter((f) => f.endsWith(".sql") && !f.endsWith(".down.sql")).sort();
for (const file of files) {
  const applied = await client.query("select 1 from schema_migrations where id = $1", [file]);
  if (applied.rowCount) {
    console.log("skip", file);
    continue;
  }
  const sql = readFileSync(join(dir, file), "utf8");
  await client.query("begin");
  try {
    await client.query(sql);
    await client.query("insert into schema_migrations (id) values ($1)", [file]);
    await client.query("commit");
    console.log("applied", file);
  } catch (err) {
    await client.query("rollback");
    throw err;
  }
}
await client.end();
console.log("sql-migrations-done");
