import test from "node:test";
import assert from "node:assert/strict";
import {
  applyGuestMigration,
  defaultResolutions,
  guestStateHasMigratableWork,
  inventoryGuestMaterials,
} from "../src/lib/classroom/guest-migrate";
import { emptyState } from "../src/lib/classroom/storage";

test("P2 guest-migrate: detects guest with only checklist/brainFavs/videoSetup as migratable work", () => {
  const guest = {
    ...emptyState(),
    checklist: [{ id: "chk-1", text: "Hent bøger", done: false }],
    brainFavs: ["bb-1"],
  };
  assert.equal(guestStateHasMigratableWork(guest), true);
  const materials = inventoryGuestMaterials(emptyState(), guest);
  assert.ok(materials.some((m) => m.kind === "tools" && m.id === "guest-tools"));
});

test("P2 guest-migrate: unions guest checklist and brainFavs with existing account items without dropping either", () => {
  const account = {
    ...emptyState(),
    classes: [{ id: "cls-a", name: "8.A", students: [] }],
    checklist: [{ id: "chk-a", text: "Eksisterende punkt", done: false }],
    brainFavs: ["bb-existing"],
  };
  const guest = {
    ...emptyState(),
    checklist: [
      { id: "chk-g1", text: "Eksisterende punkt", done: false },
      { id: "chk-g2", text: "Gæstepunkt", done: false },
    ],
    brainFavs: ["bb-existing", "bb-guest"],
  };
  const materials = inventoryGuestMaterials(account, guest);
  const merged = applyGuestMigration(account, guest, defaultResolutions(materials, "all"));
  assert.deepEqual(merged.checklist.map((x) => x.text), ["Eksisterende punkt", "Gæstepunkt"]);
  assert.deepEqual(merged.brainFavs, ["bb-existing", "bb-guest"]);
});

test("P2 guest-migrate: respects skip resolution for guest tools data", () => {
  const account = {
    ...emptyState(),
    checklist: [{ id: "chk-a", text: "Kun konto", done: false }],
    brainFavs: ["bb-existing"],
  };
  const guest = {
    ...emptyState(),
    checklist: [{ id: "chk-g", text: "Skal springes over", done: false }],
    brainFavs: ["bb-guest"],
  };
  const merged = applyGuestMigration(account, guest, [{ kind: "tools", id: "guest-tools", action: "skip" }]);
  assert.deepEqual(merged.checklist.map((x) => x.text), ["Kun konto"]);
  assert.deepEqual(merged.brainFavs, ["bb-existing"]);
});
