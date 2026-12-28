import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { query } from "./db.server";
import { optionalEnv } from "./env.server";
import { uid } from "../lib/classroom/id";

export async function sendLocalMail(to: string, subject: string, body: string) {
  const id = uid("mail");
  await query("insert into mail_outbox (id, to_email, subject, body) values ($1,$2,$3,$4)", [id, to, subject, body]);
  const dir = optionalEnv("EDUARS_MAIL_OUTBOX", join(process.cwd(), ".data", "mail-outbox"));
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${id}.txt`), `To: ${to}\nSubject: ${subject}\n\n${body}\n`);
  return id;
}
