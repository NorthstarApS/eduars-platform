import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { classroomOwner, clearClassroomLocal, emptyState, loadState, type ClassroomState } from "../src/lib/classroom/storage.ts";
import { conflictFrom, mergeWorkspaceStates, readConflictBackup } from "../src/lib/classroom/workspace-conflict.ts";
import { clearUnsaved, markUnsaved, ownsLocalCopy, readUnsaved, sameWork, saveLocal, takeOverLocal } from "../src/lib/classroom/unsaved.ts";
import { signPayload, skoleAbcWebhookResponse } from "../src/server/skoleabc.server.ts";
import { __resetRateLimitForTests } from "../src/server/rate-limit.server.ts";
import { getPool } from "../src/server/db.server.ts";

const store = new Map<string, string>();
globalThis.localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, String(v)),
  removeItem: (k: string) => void store.delete(k),
  clear: () => store.clear(),
  key: (i: number) => [...store.keys()][i] ?? null,
  get length() { return store.size; },
} as Storage;

const withClass = (name: string): ClassroomState => ({ ...emptyState("da"), classes: [{ id: "k1", name, students: [] }], activeClassId: "k1" });
const className = (state?: ClassroomState | null) => state?.classes[0]?.name;

test.beforeEach(() => store.clear());
test.after(async () => { await getPool().end(); });

test("P2 work: an unsaved change is found again on the next visit, with the revision it was based on", () => {
  takeOverLocal("lærer-a", withClass("Gemt"));
  assert.equal(readUnsaved("lærer-a"), null);
  markUnsaved("lærer-a", 4);
  saveLocal("lærer-a", withClass("Første"));
  markUnsaved("lærer-a", 9);
  saveLocal("lærer-a", withClass("Anden"));
  const left = readUnsaved("lærer-a");
  assert.equal(left?.revision, 4);
  assert.equal(className(left?.state), "Anden");
  clearUnsaved("lærer-a");
  assert.equal(readUnsaved("lærer-a"), null);
});

test("P2 work: the next teacher sees nothing, and the first one's unsaved work waits", () => {
  takeOverLocal("lærer-a", withClass("Gemt"));
  markUnsaved("lærer-a", 4);
  saveLocal("lærer-a", withClass("Ugemt"));
  takeOverLocal("guest", emptyState("da"));
  assert.equal(loadState().classes.length, 0);
  takeOverLocal("lærer-b", withClass("B's klasse"));
  assert.equal(readUnsaved("lærer-b"), null);
  assert.equal(className(readUnsaved("lærer-a")?.state), "Ugemt");
});

test("P2 work: a tab left open by the first teacher never writes into the next teacher's copy", () => {
  takeOverLocal("lærer-a", withClass("A"));
  takeOverLocal("lærer-b", withClass("B"));
  assert.equal(ownsLocalCopy("lærer-a"), false);
  markUnsaved("lærer-a", 2);
  assert.equal(saveLocal("lærer-a", withClass("A senere")), false);
  assert.equal(className(loadState()), "B");
  assert.equal(className(readUnsaved("lærer-a")?.state), "A senere");
});

test("P2 work: signing out keeps unsaved work for the same teacher and leaves nothing for others", () => {
  takeOverLocal("lærer-a", withClass("Gemt"));
  markUnsaved("lærer-a", 1);
  saveLocal("lærer-a", withClass("Ugemt"));
  clearClassroomLocal();
  assert.equal(classroomOwner(), null);
  assert.equal(loadState().classes.length, 0);
  assert.equal(className(readUnsaved("lærer-a")?.state), "Ugemt");
  store.clear();
  takeOverLocal("lærer-a", withClass("Gemt"));
  clearClassroomLocal();
  assert.equal(store.size, 0, "nothing is kept when everything was saved");
});

test("P2 work: the same content is not a conflict, whatever the field order and language", () => {
  const a = withClass("4. B");
  const b = JSON.parse(JSON.stringify(Object.fromEntries(Object.entries({ ...a, uiLang: "de" }).reverse()))) as ClassroomState;
  assert.equal(sameWork(a, b), true);
  assert.equal(sameWork(a, withClass("5. B")), false);
});

test("P2 work: unsaved work and a newer server copy become a choice with a backup", () => {
  const { conflict } = conflictFrom("lærer-a", { revision: 3, state: withClass("Her") }, { revision: 5, stateJson: JSON.stringify(withClass("Der")) });
  assert.equal(className(conflict.localState), "Her");
  assert.equal(className(conflict.serverState), "Der");
  assert.equal(className(readConflictBackup("lærer-a")?.localState), "Her");
});

test("P2 work: merging keeps reports, wall notes, race results and trash from both sides", () => {
  const report = (id: string, playedAt: number) => ({ id, quizId: "q", title: id, playedAt, questionCount: 1, answerCount: 1 });
  const note = (id: string) => ({ id, text: id, color: "gul", author: "Asta", status: "approved" }) as unknown as ClassroomState["wallApproved"][number];
  const local = { ...withClass("K"), quizReports: [report("her", 1)], wallApproved: [note("n1")], wallPending: [note("n3")], typingResults: [{ name: "Asta", wpm: 20, acc: 90 }], classTrash: [{ id: "k9", name: "Slettet her", students: [] }] };
  const server = { ...withClass("K"), quizReports: [report("der", 2)], wallApproved: [note("n2")], wallPending: [note("n1"), note("n4")], typingResults: [{ name: "Bo", wpm: 25, acc: 95 }], classTrash: [{ id: "k1", name: "K", students: [] }] };
  const merged = mergeWorkspaceStates(local, server);
  assert.deepEqual(merged.quizReports.map((r) => r.id), ["der", "her"]);
  assert.deepEqual(merged.wallApproved.map((n) => n.id).sort(), ["n1", "n2"]);
  assert.deepEqual(merged.wallPending.map((n) => n.id).sort(), ["n3", "n4"], "an approved note does not wait again");
  assert.deepEqual(merged.typingResults.map((r) => r.name).sort(), ["Asta", "Bo"]);
  assert.deepEqual(merged.classTrash.map((c) => c.id), ["k9"], "a class in use is not in the trash as well");
});

test("P2 work: the classroom retries, asks before replacing, and names the owner on every save", () => {
  const state = readFileSync("src/components/classroom/state.tsx", "utf8");
  assert.match(state, /addEventListener\("online", online\)/);
  assert.match(state, /retry\.current\.timer = window\.setTimeout\(\(\) => void persistRemote\(latest\.current\)/);
  assert.equal(state.match(/saveTeacherWorkspace\(\{/g)?.length, state.match(/ownerId: ownerKeyRef\.current/g)?.length);
  assert.match(readFileSync("src/lib/platform-api.ts", "utf8"), /data\.ownerId !== user\.id/);
});

test("P2 SkoleABC: strangers cannot use up the webhook limit and keep real purchases out", async () => {
  process.env.EDUARS_SKOLEABC_WEBHOOK_SECRET ||= "syntetisk-test-hemmelighed";
  __resetRateLimitForTests();
  const send = (body: string, signed: boolean) => {
    const ts = String(Date.now());
    return skoleAbcWebhookResponse(new Request("http://local.test/api/skoleabc/webhook", { method: "POST", body, headers: { "x-eduars-timestamp": ts, "x-eduars-signature": signed ? signPayload(body, ts) : "0".repeat(64) } }));
  };
  for (let i = 0; i < 60; i++) assert.equal((await send("{}", false)).status, 401);
  assert.equal((await send("{}", false)).status, 429);
  assert.equal((await send("{}", true)).status, 400, "a signed call is still read");
  assert.equal((await send("x".repeat(70_000), true)).status, 413);
});
