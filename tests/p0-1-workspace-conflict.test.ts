import assert from "node:assert/strict";
import test from "node:test";
import { emptyState, type ClassRecord, type ClassroomState } from "../src/lib/classroom/storage.ts";

let seq = 1;
function upsertClass(name: string, names: string[]): ClassRecord {
  const id = "cls_p01_" + Date.now() + "_" + (seq++);
  return {
    id,
    name,
    students: names.map((n, i) => ({ id: id + "_st_" + i, name: n, present: true })),
  };
}
import {
  applyWorkspaceSaveOutcome,
  clearConflictBackup,
  mergeWorkspaceStates,
  readConflictBackup,
  readDiscardedLocalBackup,
  saveDiscardedLocalBackup,
  type StorageLike,
} from "../src/lib/classroom/workspace-conflict.ts";
import { getPool, query } from "../src/server/db.server.ts";
import { ensurePersonalWorkspace } from "../src/server/authz.server.ts";
import { loadWorkspace, saveWorkspace } from "../src/server/workspace.server.ts";

function makeMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

test("P0.1: conflict preserves local changes and writes recovery backup instead of overwriting", () => {
  const storage = makeMemoryStorage();
  const local: ClassroomState = {
    ...emptyState("da"),
    classes: [upsertClass("8.A Lokal", ["Alma", "Birk"])],
  };
  const server: ClassroomState = {
    ...emptyState("da"),
    classes: [upsertClass("9.B Server", ["Clara"])],
  };

  const outcome = applyWorkspaceSaveOutcome({
    ownerKey: "teacher-1",
    localState: local,
    localRevision: 1,
    response: { ok: false, conflict: true, revision: 2, stateJson: JSON.stringify(server) },
    storage,
  });

  assert.equal(outcome.kind, "conflict");
  assert.equal(outcome.preservedLocalState.classes[0]?.name, "8.A Lokal");
  assert.equal(outcome.conflict.localRevision, 1);
  assert.equal(outcome.conflict.serverRevision, 2);
  assert.equal(outcome.conflict.summary.local.classes, 1);
  assert.equal(outcome.conflict.summary.server.classes, 1);

  const recovered = readConflictBackup("teacher-1", storage);
  assert.ok(recovered, "conflict backup must survive reload");
  assert.equal(recovered.localState.classes[0]?.name, "8.A Lokal");
  assert.equal(recovered.serverState.classes[0]?.name, "9.B Server");

  clearConflictBackup("teacher-1", storage);
  assert.equal(readConflictBackup("teacher-1", storage), null);
});

test("P0.1: mergeWorkspaceStates keeps both server and local additions without data loss", () => {
  const clsLocal = upsertClass("7.A Lokal", ["Emil"]);
  const clsServer = upsertClass("7.B Server", ["Freja"]);
  const local: ClassroomState = { ...emptyState("da"), classes: [clsLocal] };
  const server: ClassroomState = { ...emptyState("da"), classes: [clsServer] };

  const merged = mergeWorkspaceStates(local, server);
  const names = merged.classes.map((c) => c.name).sort();
  assert.deepEqual(names, ["7.A Lokal", "7.B Server"]);
});

test("P0.1: choosing server version stores discarded local copy for recovery", () => {
  const storage = makeMemoryStorage();
  const local: ClassroomState = {
    ...emptyState("da"),
    classes: [upsertClass("6.C Lokal", ["Gry"])],
  };
  saveDiscardedLocalBackup("teacher-1", local, 4, storage);
  const restored = readDiscardedLocalBackup("teacher-1", storage);
  assert.ok(restored);
  assert.equal(restored.replacedByRevision, 4);
  assert.equal(restored.state.classes[0]?.name, "6.C Lokal");
});

test("P0.1 (PostgreSQL): stale revision triggers conflict and rebase saves merged work cleanly", async () => {
  const userId = "usr_p01_" + Date.now();
  await query(
    'insert into "user" (id, name, email, "emailVerified", "createdAt", "updatedAt") values ($1,$2,$3,true,now(),now())',
    [userId, "P01 Teacher", userId + "@example.test"],
  );
  const wsId = await ensurePersonalWorkspace(userId);
  const storage = makeMemoryStorage();
  try {

  // Initial save moves past the unsaved workspace's revision 1 -> rev 2
  const s1: ClassroomState = { ...emptyState("da"), classes: [upsertClass("5.A Base", ["Hanna"])] };
  const r1 = await saveWorkspace(userId, wsId, 0, s1);
  assert.equal(r1.ok, true);
  assert.equal(r1.revision, 2);

  // Tab A saves -> rev 3
  const s2: ClassroomState = { ...s1, classes: [...s1.classes, upsertClass("5.B Tab A", ["Ida"])] };
  const r2 = await saveWorkspace(userId, wsId, r1.revision, s2);
  assert.equal(r2.ok, true);
  assert.equal(r2.revision, 3);

  // Tab B attempts to save from stale rev 2
  const sLocal: ClassroomState = { ...s1, classes: [...s1.classes, upsertClass("5.C Tab B", ["Jonas"])] };
  const rConflict = await saveWorkspace(userId, wsId, r1.revision, sLocal);
  assert.equal(rConflict.ok, false);
  if (rConflict.ok) throw new Error("expected conflict");
  assert.equal(rConflict.conflict, true);
  assert.equal(rConflict.revision, 3);

  const outcome = applyWorkspaceSaveOutcome({
    ownerKey: userId,
    localState: sLocal,
    localRevision: r1.revision,
    response: { ok: false, conflict: true, revision: rConflict.revision, stateJson: JSON.stringify(rConflict.state) },
    storage,
  });
  assert.equal(outcome.kind, "conflict");

  // Teacher chooses Merge and rebases onto rev 3 -> rev 4
  const merged = mergeWorkspaceStates(outcome.conflict.localState, outcome.conflict.serverState);
  const r3 = await saveWorkspace(userId, wsId, outcome.conflict.serverRevision, merged);
  assert.equal(r3.ok, true);
  assert.equal(r3.revision, 4);

  const loaded = await loadWorkspace(userId, wsId);
  assert.equal(loaded.revision, 4);
  const loadedNames = loaded.state.classes.map((c) => c.name).sort();
  assert.deepEqual(loadedNames, ["5.A Base", "5.B Tab A", "5.C Tab B"]);
  } finally {
    await query('delete from "user" where id = $1', [userId]);
    await getPool().end();
  }
});
