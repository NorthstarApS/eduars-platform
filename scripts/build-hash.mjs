#!/usr/bin/env node
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

function walk(dir, root, acc = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) {
      walk(full, root, acc);
    } else if (st.isFile()) {
      const rel = relative(root, full).split(sep).join("/");
      acc.push({ rel, full });
    }
  }
  return acc;
}

export function computeOutputBuildHash(outputDir = join(process.cwd(), ".output")) {
  if (!existsSync(outputDir)) {
    throw new Error(`missing-output-dir:${outputDir}`);
  }
  const files = walk(outputDir, outputDir).sort((a, b) => (a.rel < b.rel ? -1 : a.rel > b.rel ? 1 : 0));
  const master = createHash("sha256");
  let clientEntry = null;
  let clientEntrySha256 = null;
  let serverEntry = null;
  let serverEntrySha256 = null;

  for (const f of files) {
    const hash = createHash("sha256").update(readFileSync(f.full)).digest("hex");
    master.update(`${f.rel}\0${hash}\n`);
    if (!clientEntry && /^public\/assets\/index-[^/]+\.js$/.test(f.rel)) {
      clientEntry = `/${f.rel.replace(/^public\//, "")}`;
      clientEntrySha256 = hash;
    }
    if (f.rel === "server/index.mjs") {
      serverEntry = f.rel;
      serverEntrySha256 = hash;
    }
  }

  return {
    outputDir,
    fileCount: files.length,
    buildHashSha256: master.digest("hex"),
    clientEntry,
    clientEntrySha256,
    serverEntry,
    serverEntrySha256,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const dir = process.argv[2] ? process.argv[2] : join(process.cwd(), ".output");
  const info = computeOutputBuildHash(dir);
  console.log(JSON.stringify(info, null, 2));
}
