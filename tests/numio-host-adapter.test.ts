import assert from "node:assert/strict";
import test from "node:test";
import {
  decideOpen,
  decideSave,
  numioEmbedSrc,
  overlayInstanceId,
  parseNumioDoc,
  sanitizeInstanceId,
} from "../src/lib/classroom/numio-host.ts";

function doc(revision: number, instanceId: string, objects: unknown[] = [], objs: unknown[] = []) {
  return JSON.stringify({
    objs,
    mathDoc: {
      schemaVersion: 1,
      id: "math-" + instanceId,
      instanceId,
      objects,
      revision,
    },
  });
}

test("numio embed src includes a sanitized mtInstance and rejects unsafe ids", () => {
  assert.equal(sanitizeInstanceId("w_ABC123"), "w_ABC123");
  assert.equal(sanitizeInstanceId("overlay:board_1:page_1"), "overlay:board_1:page_1");
  assert.equal(sanitizeInstanceId("../evil"), null);
  assert.equal(sanitizeInstanceId("id with space"), null);
  assert.match(numioEmbedSrc("w_ABC123"), /\/numio\/\?mtInstance=w_ABC123/);
  assert.equal(overlayInstanceId("b1", "p1"), "overlay:b1:p1");
});

test("parseNumioDoc validates schema, instance and revision", () => {
  const parsed = parseNumioDoc(doc(4, "w_1", [{ id: "p1" }]), "w_1");
  assert.ok(parsed);
  assert.equal(parsed?.revision, 4);
  assert.equal(parsed?.instanceId, "w_1");
  assert.equal(parseNumioDoc(doc(4, "w_other"), "w_1"), null);
  assert.equal(parseNumioDoc("{", "w_1"), null);
  assert.equal(parseNumioDoc(JSON.stringify({ objs: "nope" }), "w_1"), null);
  assert.equal(
    parseNumioDoc(JSON.stringify({ objs: [], mathDoc: { schemaVersion: 99, id: "x", objects: [], revision: 1 } }), "w_1"),
    null,
  );
});

test("decideSave refuses to overwrite a newer stored revision", () => {
  const stored = { numioDoc: doc(8, "w_1", [{ id: "p1" }]), numioRev: 8 };
  const live = parseNumioDoc(doc(3, "w_1", [{ id: "p2" }]), "w_1");
  assert.ok(live);
  const decision = decideSave(stored, live!);
  assert.equal(decision.action, "conflict");
});

test("decideSave writes a newer live revision", () => {
  const stored = { numioDoc: doc(2, "w_1", [{ id: "p1" }]), numioRev: 2 };
  const live = parseNumioDoc(doc(5, "w_1", [{ id: "p1" }, { id: "p2" }]), "w_1");
  assert.ok(live);
  const decision = decideSave(stored, live!);
  assert.equal(decision.action, "save");
});

test("decideOpen restores stored docs and keeps a newer live revision", () => {
  const stored = { numioDoc: doc(6, "overlay:b:p", [{ id: "p1" }]), numioRev: 6 };
  const emptyLive = parseNumioDoc(doc(0, "overlay:b:p"), "overlay:b:p");
  assert.equal(decideOpen(stored, emptyLive).action, "open");
  const newerLive = parseNumioDoc(doc(9, "overlay:b:p", [{ id: "p9" }]), "overlay:b:p");
  assert.equal(decideOpen(stored, newerLive).action, "keep-live");
});
