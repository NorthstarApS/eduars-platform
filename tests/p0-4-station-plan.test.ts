import assert from "node:assert/strict";
import test from "node:test";
import { emptyState, normalizeGroupSettings, type ClassRecord, type ClassroomState } from "../src/lib/classroom/storage.ts";
import { groupsForStations, stationPlanFromGroups } from "../src/lib/classroom/stations.ts";
import { ensurePersonalWorkspace } from "../src/server/authz.server.ts";
import { getPool, query } from "../src/server/db.server.ts";
import { loadWorkspace, saveWorkspace } from "../src/server/workspace.server.ts";

test("P0.4 (PostgreSQL): stationPlans persist in workspace_snapshots.state without altering group_sets.settings", async () => {
  const ts = Date.now();
  const userId = "usr_p04_" + ts;
  await query(
    'insert into "user" (id, name, email, "emailVerified", "createdAt", "updatedAt") values ($1,$2,$3,true,now(),now())',
    [userId, "P04 Teacher", userId + "@example.test"],
  );
  const wsId = await ensurePersonalWorkspace(userId);

  const cls: ClassRecord = {
    id: "cls_p04_" + ts,
    name: "7.A Stations",
    students: [
      { id: "st_p04_1_" + ts, name: "Alma", present: true },
      { id: "st_p04_2_" + ts, name: "Birk", present: true },
      { id: "st_p04_3_" + ts, name: "Clara", present: true },
      { id: "st_p04_4_" + ts, name: "Ditlev", present: true },
    ],
  };

  const savedGroups = [
    [cls.students[0].id, cls.students[1].id],
    [cls.students[2].id, cls.students[3].id],
  ];
  const originalGroupSettings = {
    mode: "size" as const,
    size: 2,
    saved: [
      {
        id: "sav_p04_" + ts,
        name: "Læsehold",
        createdAt: ts,
        groups: savedGroups,
      },
    ],
  };

  const baseState: ClassroomState = {
    ...emptyState("da"),
    classes: [cls],
    activeClassId: cls.id,
    groups: { [cls.id]: savedGroups },
    groupRules: { [cls.id]: [{ a: cls.students[0].id, b: cls.students[1].id, kind: "together" }] },
    groupSettings: { [cls.id]: originalGroupSettings },
  };

  const r1 = await saveWorkspace(userId, wsId, 0, baseState);
  assert.equal(r1.ok, true);

  const gsBefore = await query<{ settings: Record<string, unknown> }>(
    "select settings from group_sets where class_id = $1",
    [cls.id],
  );
  assert.equal(gsBefore.rowCount, 1);
  const expectedSettings = normalizeGroupSettings(originalGroupSettings);
  assert.deepEqual(gsBefore.rows[0].settings, expectedSettings);

  // Add and update a station plan for the same class
  const plan = stationPlanFromGroups(cls, savedGroups, "saved", originalGroupSettings.saved[0].id, ["Læsning", "Regning"]);
  const withStations: ClassroomState = {
    ...baseState,
    stationPlans: { [cls.id]: plan },
  };

  const r2 = await saveWorkspace(userId, wsId, r1.revision, withStations);
  assert.equal(r2.ok, true);

  // Verify stationPlans persisted in workspace_snapshots.state and reloads intact
  const loaded = await loadWorkspace(userId, wsId);
  assert.ok(loaded.state.stationPlans?.[cls.id]);
  assert.equal(loaded.state.stationPlans[cls.id].count, 2);
  assert.deepEqual(loaded.state.stationPlans[cls.id].stationNames, ["Læsning", "Regning"]);
  assert.deepEqual(loaded.state.stationPlans[cls.id].teamNames, [
    ["Alma", "Birk"],
    ["Clara", "Ditlev"],
  ]);

  // Verify group_sets.settings was NOT altered by station plan updates
  const gsAfter = await query<{ settings: Record<string, unknown> }>(
    "select settings from group_sets where class_id = $1",
    [cls.id],
  );
  assert.equal(gsAfter.rowCount, 1);
  assert.deepEqual(gsAfter.rows[0].settings, expectedSettings);
  assert.equal("stationPlan" in gsAfter.rows[0].settings, false);
  assert.equal("stationPlans" in gsAfter.rows[0].settings, false);

  // Verify station engine still resolves the saved groups cleanly after reload
  const resolved = groupsForStations(loaded.state, cls.id);
  assert.equal(resolved.groups.length, 2);

  await getPool().end();
});
