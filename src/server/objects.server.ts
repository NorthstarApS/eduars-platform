import { mkdirSync, readFileSync, writeFileSync, existsSync, unlinkSync } from "node:fs";
import { dirname, join } from "node:path";
import { optionalEnv } from "./env.server";

export type StoredObject = { key: string; contentType: string; bytes: Buffer };

function root() {
  return optionalEnv("EDUARS_OBJECT_ROOT", join(process.cwd(), ".data", "objects"));
}

export function putObject(key: string, bytes: Buffer, contentType: string): StoredObject {
  const path = join(root(), key);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, bytes);
  writeFileSync(`${path}.type`, contentType);
  return { key, contentType, bytes };
}

export function getObject(key: string): StoredObject | null {
  const path = join(root(), key);
  if (!existsSync(path)) return null;
  const typePath = `${path}.type`;
  return {
    key,
    bytes: readFileSync(path),
    contentType: existsSync(typePath) ? readFileSync(typePath, "utf8") : "application/octet-stream",
  };
}

export function deleteObject(key: string) {
  const path = join(root(), key);
  if (existsSync(path)) unlinkSync(path);
}
