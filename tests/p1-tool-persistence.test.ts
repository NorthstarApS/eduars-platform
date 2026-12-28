import assert from "node:assert/strict";
import test from "node:test";
import { emptyState, migrateLegacyLocalToolData, type ClassroomState } from "../src/lib/classroom/storage.ts";
import { mergeWorkspaceStates } from "../src/lib/classroom/workspace-conflict.ts";
import { ensurePersonalWorkspace } from "../src/server/authz.server.ts";
import { getPool, query } from "../src/server/db.server.ts";
import { loadWorkspace, saveWorkspace } from "../src/server/workspace.server.ts";

function memStorage(initial: Record<string, string> = {}) {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
    removeItem: (k: string) => { map.delete(k); },
    dump: () => Object.fromEntries(map),
  };
}

test("P1.5: migrateLegacyLocalToolData migrates checklist, video, brainFavs and board widgets once and clears legacy keys", () => {
  const st = memStorage({
    "eduars.checklist": JSON.stringify([{ id: "ck1", text: "Find bøger frem", done: false }]),
    "eduars.brain.fav": JSON.stringify(["bb_1", "bb_2"]),
    "eduars.video": JSON.stringify({ link: "https://youtu.be/dQw4w9WgXcQ", title: "Introduktion", before: "Tænk over...", after: "Opsummer", pauses: [{ id: "p1", atSec: 30, question: "Hvad skete der?" }] }),
    "eduars.board.widgetFavs": JSON.stringify(["timer", "clock"]),
    "eduars.board.widgetRecent": JSON.stringify(["dice", "timer"]),
  });

  const first = migrateLegacyLocalToolData(emptyState("da"), st);
  assert.equal(first.migrated, true);
  assert.equal(first.state.checklist.length, 1);
  assert.equal(first.state.checklist[0]?.text, "Find bøger frem");
  assert.deepEqual(first.state.brainFavs, ["bb_1", "bb_2"]);
  assert.equal(first.state.videoSetup.title, "Introduktion");
  assert.equal(first.state.videoSetup.pauses.length, 1);
  assert.deepEqual(first.state.boardWidgetFavs, ["timer", "clock"]);
  assert.deepEqual(first.state.boardWidgetRecent, ["dice", "timer"]);

  // Legacy keys must be removed and marker set
  const afterDump = st.dump();
  assert.equal(afterDump["eduars.tool_data_migrated.v1"], "1");
  assert.equal("eduars.checklist" in afterDump, false);
  assert.equal("eduars.brain.fav" in afterDump, false);
  assert.equal("eduars.video" in afterDump, false);
  assert.equal("eduars.board.widgetFavs" in afterDump, false);
  assert.equal("eduars.board.widgetRecent" in afterDump, false);

  // Second run on empty state (after teacher deleted all items) must NOT resurrect anything
  const second = migrateLegacyLocalToolData(emptyState("da"), st);
  assert.equal(second.migrated, false);
  assert.equal(second.state.checklist.length, 0);
  assert.equal(second.state.brainFavs.length, 0);
});

test("P1.5: mergeWorkspaceStates preserves checklist, brainFavs and boardWidgetFavs from both sides", () => {
  const server: ClassroomState = {
    ...emptyState("da"),
    checklist: [{ id: "ck_srv", text: "Serverpunkt", done: false }],
    brainFavs: ["bb_srv"],
    boardWidgetFavs: ["timer"],
  };
  const local: ClassroomState = {
    ...emptyState("da"),
    checklist: [{ id: "ck_loc", text: "Lokalt punkt", done: true }],
    brainFavs: ["bb_loc"],
    boardWidgetFavs: ["clock"],
  };
  const merged = mergeWorkspaceStates(local, server);
  assert.equal(merged.checklist.length, 2);
  assert.deepEqual([...merged.brainFavs].sort(), ["bb_loc", "bb_srv"]);
  assert.deepEqual([...(merged.boardWidgetFavs ?? [])].sort(), ["clock", "timer"]);
});

test("P1.5 (PostgreSQL): checklist, videoSetup, brainFavs and board widget preferences persist in workspace_snapshots.state", async () => {
  const uid = "usr_p15_" + Date.now();
  await query('insert into "user" (id, name, email, "emailVerified") values ($1,$2,$3,true)', [
    uid,
    "P15 Teacher",
    uid + "@example.test",
  ]);
  const wsId = await ensurePersonalWorkspace(uid);
  try {
    const state: ClassroomState = {
      ...emptyState("da"),
      checklist: [{ id: "ck_db_1", text: "Tænd projektor", done: true }],
      brainFavs: ["bb_fav_1", "bb_fav_2"],
      videoSetup: {
        link: "https://youtu.be/dQw4w9WgXcQ",
        title: "Naturfag klip",
        before: "Hvad ved I?",
        after: "Hvad lærte I?",
        pauses: [{ id: "vp_1", atSec: 45, question: "Stop og drøft" }],
      },
      boardWidgetFavs: ["timer", "noise"],
      boardWidgetRecent: ["noise", "timer"],
    };

    const saved = await saveWorkspace(uid, wsId, 0, state);
    assert.equal(saved.ok, true);

    const loaded = await loadWorkspace(uid, wsId);
    assert.equal(loaded.state.checklist.length, 1);
    assert.equal(loaded.state.checklist[0]?.text, "Tænd projektor");
    assert.equal(loaded.state.checklist[0]?.done, true);
    assert.deepEqual(loaded.state.brainFavs, ["bb_fav_1", "bb_fav_2"]);
    assert.equal(loaded.state.videoSetup.title, "Naturfag klip");
    assert.equal(loaded.state.videoSetup.pauses[0]?.question, "Stop og drøft");
    assert.deepEqual(loaded.state.boardWidgetFavs, ["timer", "noise"]);
    assert.deepEqual(loaded.state.boardWidgetRecent, ["noise", "timer"]);
  } finally {
    await query('delete from "user" where id = $1', [uid]);
  }
});

test.after(async () => {
  await getPool().end();
});
