/** CAS worker client: generation/revision, timeouts, crash recovery. */
import { LIMITS, runCasCommand, COMMANDS } from "./cas.js";

export function createCasClient(opts = {}) {
  const typicalMs = opts.typicalMs || LIMITS.typicalMs;
  const hardMs = opts.hardMs || LIMITS.hardMs;
  const workerFactory = opts.workerFactory || defaultWorkerFactory;
  let worker = null;
  let generation = 0;
  let revision = 0;
  let pending = null;
  let lastCrash = null;

  function defaultWorkerFactory() {
    if (typeof Worker === "undefined") return null;
    try {
      return new Worker(new URL("./cas-worker.js", import.meta.url), { type: "module" });
    } catch (e) {
      lastCrash = String(e && e.message ? e.message : e);
      return null;
    }
  }

  function killWorker() {
    if (worker) {
      try { worker.terminate(); } catch (e) { /* ignore */ }
    }
    worker = null;
  }

  function spawn() {
    killWorker();
    worker = workerFactory();
    if (!worker) return false;
    worker.onmessage = (ev) => onReply(ev.data || {});
    worker.onerror = (err) => {
      lastCrash = String((err && err.message) || "worker-crash");
      const wait = pending;
      pending = null;
      killWorker();
      spawn();
      if (wait) wait.resolve({ ok: false, reason: "crash", message: lastCrash, generation: wait.generation, revision: wait.revision });
    };
    return true;
  }

  function onReply(data) {
    if (!pending) return;
    if (data.generation !== pending.generation) {
      return;
    }
    const wait = pending;
    pending = null;
    clearTimeout(wait.timer);
    wait.resolve(data);
  }

  function ensure() {
    if (!worker) spawn();
    return !!worker;
  }

  function runLocal(req) {
    return Promise.resolve(runCasCommand(req));
  }

  function request(req = {}) {
    const cmd = String(req.cmd || "");
    if (!COMMANDS.has(cmd)) {
      return Promise.resolve({ ok: false, reason: "unsupported-command", cmd });
    }
    generation += 1;
    const gen = generation;
    const rev = req.revision != null ? req.revision : revision;
    const payload = { ...req, generation: gen, revision: rev };
    const timeout = Math.min(hardMs, Math.max(50, req.timeoutMs || hardMs));

    if (!ensure()) {
      return runLocal(payload).then((r) => ({ ...r, generation: gen, revision: rev, fallback: true }));
    }

    return new Promise((resolve) => {
      if (pending) {
        clearTimeout(pending.timer);
        pending.resolve({ ok: false, reason: "stale", generation: pending.generation, revision: pending.revision });
      }
      const timer = setTimeout(() => {
        if (!pending || pending.generation !== gen) return;
        pending = null;
        killWorker();
        spawn();
        resolve({ ok: false, reason: "timeout", generation: gen, revision: rev, timeoutMs: timeout });
      }, timeout);
      pending = { generation: gen, revision: rev, resolve, timer };
      try {
        worker.postMessage(payload);
      } catch (e) {
        clearTimeout(timer);
        pending = null;
        lastCrash = String(e && e.message ? e.message : e);
        killWorker();
        spawn();
        resolve({ ok: false, reason: "crash", message: lastCrash, generation: gen, revision: rev });
      }
    }).then((data) => {
      if (data && data.generation != null && data.generation !== gen) {
        return { ok: false, reason: "stale", generation: gen, revision: rev };
      }
      return data;
    });
  }

  function bumpRevision() {
    revision += 1;
    generation += 1;
    return revision;
  }

  function cancel() {
    generation += 1;
    if (pending) {
      clearTimeout(pending.timer);
      pending.resolve({ ok: false, reason: "timeout", generation: pending.generation, revision: pending.revision });
      pending = null;
    }
    killWorker();
    spawn();
  }

  spawn();

  return {
    request,
    cancel,
    bumpRevision,
    getGeneration: () => generation,
    getRevision: () => revision,
    getLastCrash: () => lastCrash,
    typicalMs,
    hardMs,
    destroy: () => {
      if (pending) clearTimeout(pending.timer);
      pending = null;
      killWorker();
    },
  };
}

export function acceptReply(currentGeneration, reply) {
  if (!reply) return false;
  if (reply.generation == null) return true;
  return reply.generation === currentGeneration;
}
