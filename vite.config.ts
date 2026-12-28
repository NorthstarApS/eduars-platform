import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "vite";

function loadEnvFile(path: string) {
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

loadEnvFile(resolve(".data/dev.env"));
if (process.env.EDUARS_ALLOW_STAGING_ENV === "1") {
  loadEnvFile("/etc/eduars-staging/app.env");
}
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tsConfigPaths from "vite-tsconfig-paths";
import { nitro } from "nitro/vite";

export default defineConfig({
  server: { port: 4177, host: "127.0.0.1" },
  plugins: [
    tsConfigPaths(),
    tanstackStart(),
    nitro({ preset: "node-server" }),
    viteReact(),
  ],
});
