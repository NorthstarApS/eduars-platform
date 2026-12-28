import { getMigrations } from "better-auth/db/migration";
import { auth } from "../src/server/auth.server";

const { toBeCreated, toBeAdded, runMigrations } = await getMigrations(auth.options);
console.log("auth-to-create", toBeCreated.map((t) => t.table).join(",") || "none");
console.log("auth-to-add", toBeAdded.map((t) => t.table).join(",") || "none");
await runMigrations();
console.log("auth-migrations-done");
