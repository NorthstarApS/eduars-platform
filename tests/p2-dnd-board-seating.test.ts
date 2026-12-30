import assert from "node:assert/strict";
import test from "node:test";
import {
  canRedo,
  canUndo,
  computeMoveSnap,
  computeResizeSnap,
  createHistory,
  pushHistory,
  redoHistory,
  scaleDelta,
  screenToCanvasPoint,
  snapToGrid,
  undoHistory,
} from "../src/lib/dnd/index.ts";
import { emptySeating, placeOrSwapStudent, toggleDeskLock, unseatStudent } from "../src/lib/classroom/seating.ts";
import { DND_I18N_VERIFIED, dndMessages } from "../src/lib/classroom/dnd-i18n.ts";
import { emptyState, type ClassroomState } from "../src/lib/classroom/storage.ts";
import { getPool, query } from "../src/server/db.server.ts";
import { ensurePersonalWorkspace } from "../src/server/authz.server.ts";
import { loadWorkspace, saveWorkspace } from "../src/server/workspace.server.ts";

test("P2 DnD: snap engine aligns to peer edges, centerlines, grid and clamps within bounds", () => {
  const peer = { id: "w1", x: 100, y: 120, w: 200, h: 100 };
  const snapped = computeMoveSnap(
    { id: "w2", x: 104, y: 260, w: 180, h: 100 },
    [peer],
    { w: 1280, h: 720 },
    { grid: 16, threshold: 8, snapToGrid: true, snapToPeers: true },
  );
  assert.equal(snapped.x, 100);
  assert.ok(snapped.guides.some((g) => g.axis === "x" && g.position === 100));

  const gridOnly = computeMoveSnap(
    { id: "w2", x: 35, y: 53, w: 120, h: 80 },
    [],
    { w: 1280, h: 720 },
    { grid: 16, snapToGrid: true, snapToPeers: false },
  );
  assert.equal(gridOnly.x, 32);
  assert.equal(gridOnly.y, 48);

  const clamped = computeMoveSnap(
    { id: "w2", x: 1500, y: -40, w: 200, h: 100 },
    [],
    { w: 1280, h: 720 },
    { snapToGrid: false, snapToPeers: false },
  );
  assert.equal(clamped.x, 1080);
  assert.equal(clamped.y, 0);
  assert.equal(snapToGrid(37, 16), 32);
});

test("P2 DnD: resize snap aligns edges, respects minSize and zoom coordinate helpers work", () => {
  const peer = { id: "w1", x: 100, y: 100, w: 300, h: 120 };
  const resized = computeResizeSnap(
    { id: "w2", x: 100, y: 260, w: 295, h: 110 },
    "se",
    [peer],
    { w: 1280, h: 720 },
    { w: 160, h: 96 },
    { grid: 16, threshold: 8 },
  );
  assert.equal(resized.w, 300);
  assert.ok(resized.guides.some((g) => g.axis === "x" && g.position === 400));

  const minRes = computeResizeSnap(
    { id: "w2", x: 100, y: 260, w: 50, h: 40 },
    "se",
    [],
    { w: 1280, h: 720 },
    { w: 160, h: 96 },
  );
  assert.equal(minRes.w, 160);
  assert.equal(minRes.h, 96);

  const pt = screenToCanvasPoint(250, 175, { left: 100, top: 50, width: 640 }, 1280, 0.5);
  assert.equal(pt.x, 300);
  assert.equal(pt.y, 250);

  const delta = scaleDelta(75, 150, 1.5);
  assert.equal(delta.x, 50);
  assert.equal(delta.y, 100);
});

test("P2 DnD: undo/redo history stack supports push, undo, redo, branch reset and maxDepth", () => {
  let h = createHistory("v0", 3);
  assert.equal(canUndo(h), false);
  assert.equal(canRedo(h), false);

  h = pushHistory(h, "v1");
  h = pushHistory(h, "v2");
  h = pushHistory(h, "v3");
  h = pushHistory(h, "v4");
  assert.equal(h.present, "v4");
  assert.equal(h.past.length, 3);
  assert.deepEqual(h.past, ["v1", "v2", "v3"]);

  h = undoHistory(h);
  assert.equal(h.present, "v3");
  assert.equal(canRedo(h), true);

  h = redoHistory(h);
  assert.equal(h.present, "v4");

  h = undoHistory(h);
  h = pushHistory(h, "v3-alt");
  assert.equal(h.present, "v3-alt");
  assert.equal(canRedo(h), false);
});

test("P2 Seating: place, swap, unseat and locked-seat protection behave atomically", () => {
  let seating = {
    ...emptySeating(),
    desks: [
      { id: "d1", x: 32, y: 96, studentId: "s1" },
      { id: "d2", x: 180, y: 96, studentId: "s2" },
      { id: "d3", x: 328, y: 96, studentId: null },
    ],
  };

  // Swap s1 and s2
  const swapped = placeOrSwapStudent(seating, "s1", "d2");
  assert.equal(swapped.ok, true);
  if (swapped.ok) {
    assert.equal(swapped.kind, "swapped");
    assert.equal(swapped.seating.desks.find((d) => d.id === "d1")?.studentId, "s2");
    assert.equal(swapped.seating.desks.find((d) => d.id === "d2")?.studentId, "s1");
    seating = swapped.seating;
  }

  // Place unplaced s3 onto occupied d2 displaces s1 cleanly
  const displaced = placeOrSwapStudent(seating, "s3", "d2");
  assert.equal(displaced.ok, true);
  if (displaced.ok) {
    assert.equal(displaced.kind, "placed");
    assert.equal(displaced.seating.desks.find((d) => d.id === "d2")?.studentId, "s3");
    assert.equal(displaced.seating.desks.some((d) => d.studentId === "s1"), false);
    seating = displaced.seating;
  }

  // Unseat s3
  const unseated = unseatStudent(seating, "s3");
  assert.equal(unseated.ok, true);
  if (unseated.ok) {
    assert.equal(unseated.seating.desks.find((d) => d.id === "d2")?.studentId, null);
    seating = unseated.seating;
  }

  // Lock d1 (has s2) and verify s2 cannot be moved, swapped or unseated
  seating = toggleDeskLock(seating, "d1");
  assert.equal(placeOrSwapStudent(seating, "s3", "d1").ok, false);
  assert.equal(placeOrSwapStudent(seating, "s2", "d3").ok, false);
  assert.equal(unseatStudent(seating, "s2").ok, false);
});

test("P2 dnd-i18n: all 5 languages have non-empty strings and remain honestly unverified", () => {
  const langs = ["da", "en", "de", "sv", "nb"] as const;
  for (const lang of langs) {
    assert.equal(DND_I18N_VERIFIED[lang], false);
    const pack = dndMessages(lang);
    for (const [k, v] of Object.entries(pack)) {
      assert.ok(typeof v === "string" && v.trim().length > 0, `missing ${lang}.${k}`);
    }
  }
});

test("P2 Persistence (PostgreSQL): board widget geometry, favorites, recent and seating swaps/locks survive reload with revision check", async () => {
  const stamp = Date.now();
  const uid = `u_p2dnd_${stamp}`;
  
  await query(
    'insert into "user" (id, name, email, "emailVerified", "createdAt", "updatedAt") values ($1, $2, $3, true, now(), now())',
    [uid, "P2 DnD Test", `p2dnd_${stamp}@example.test`],
  );
  const wsId = await ensurePersonalWorkspace(uid, "P2 DnD Test");
  try {
    const base = emptyState("da");
    const classId = `cls_dnd_${stamp}`;
    const state: ClassroomState = {
      ...base,
      classes: [
        {
          id: classId,
          name: "6.B",
          students: [
            { id: `s1_${stamp}`, name: "Alma" },
            { id: `s2_${stamp}`, name: "Birk" },
          ],
        },
      ],
      activeClassId: classId,
      boardWidgetFavs: ["timer", "dice"],
      boardWidgetRecent: ["dice", "timer"],
      boards: [
        {
          id: `b_dnd_${stamp}`,
          title: "Morgentavle",
          active: 0,
          pages: [
            {
              id: `p_${stamp}`,
              background: "chalk",
              widgets: [
                { id: `w_${stamp}`, type: "timer", x: 160, y: 128, w: 416, h: 256, z: 2, data: { ms: 300000, endsAt: null } },
              ],
            },
          ],
        },
      ],
      activeBoardId: `b_dnd_${stamp}`,
      seating: {
        [classId]: {
          cols: 4,
          rows: 3,
          desks: [
            { id: `d1_${stamp}`, x: 64, y: 112, studentId: `s2_${stamp}` },
            { id: `d2_${stamp}`, x: 224, y: 112, studentId: `s1_${stamp}` },
          ],
          lockedDeskIds: [`d1_${stamp}`],
          rules: [],
          layouts: [],
          activeLayoutId: null,
        },
      },
    };

    const saved = await saveWorkspace(uid, wsId, 0, state);
    assert.equal(saved.ok, true);
    if (!saved.ok) return;

    // Stale revision must conflict instead of overwriting
    const stale = await saveWorkspace(uid, wsId, 0, { ...state, boardWidgetFavs: [] });
    assert.equal(stale.ok, false);

    const loaded = await loadWorkspace(uid, wsId);
    assert.equal(loaded.revision, saved.revision);
    assert.deepEqual(loaded.state.boardWidgetFavs, ["timer", "dice"]);
    assert.deepEqual(loaded.state.boardWidgetRecent, ["dice", "timer"]);
    assert.equal(loaded.state.boards[0]?.pages[0]?.widgets[0]?.x, 160);
    assert.equal(loaded.state.boards[0]?.pages[0]?.widgets[0]?.w, 416);
    assert.equal(loaded.state.seating[classId]?.desks[0]?.studentId, `s2_${stamp}`);
    assert.deepEqual(loaded.state.seating[classId]?.lockedDeskIds, [`d1_${stamp}`]);
  } finally {
    await query('delete from "user" where id = $1', [uid]);
  }
});

test.after(async () => {
  await getPool().end();
});
