/** Bounded CAS worker. Whitelisted commands only. No eval, network, or secrets. */
import { runCasCommand, COMMANDS, LIMITS } from "./cas.js";

let nodePort = null;

function reply(msg) {
  if (nodePort) nodePort.postMessage(msg);
  else if (typeof postMessage === "function") postMessage(msg);
  return msg;
}

function handle(data) {
  const msg = data || {};
  const generation = msg.generation;
  const revision = msg.revision;
  const cmd = String(msg.cmd || "");
  if (!COMMANDS.has(cmd)) {
    return reply({ ok: false, reason: "unsupported-command", generation, revision, cmd });
  }
  const src = String(msg.source || "");
  if (src.length > LIMITS.maxSrc) {
    return reply({ ok: false, reason: "limit", generation, revision, cmd });
  }
  if (Array.isArray(msg.equations)) {
    for (const eq of msg.equations) {
      if (String(eq || "").length > LIMITS.maxSrc) {
        return reply({ ok: false, reason: "limit", generation, revision, cmd });
      }
    }
  }
  try {
    const result = runCasCommand(msg);
    return reply({ ...result, generation, revision });
  } catch (e) {
    return reply({
      ok: false,
      reason: "crash",
      message: String(e && e.message ? e.message : e),
      generation,
      revision,
      cmd,
    });
  }
}

if (typeof self !== "undefined" && typeof self.addEventListener === "function") {
  self.addEventListener("message", (ev) => {
    handle(ev.data);
  });
}

if (typeof process !== "undefined" && process.versions && process.versions.node) {
  import("node:worker_threads").then((wt) => {
    if (!wt.parentPort) return;
    nodePort = wt.parentPort;
    wt.parentPort.on("message", (data) => handle(data));
  }).catch(() => {});
}

export { handle };
