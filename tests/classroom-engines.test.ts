import assert from "node:assert/strict";
import test from "node:test";
import { BRAIN_BREAKS, filterBreaks } from "../src/lib/classroom/brainbreaks.ts";
import { formGroups } from "../src/lib/classroom/groups.ts";
import { countNormalPages, countWithRule, mergeCounts, resolveRule } from "../src/lib/classroom/normalsider.ts";
import { translationComplete } from "../src/lib/classroom/i18n.ts";
import { CORE_TWELVE, TOOLS } from "../src/lib/classroom/registry.ts";
import { remainingFromEnd, stationSnapshot, formatMs } from "../src/lib/classroom/timer.ts";
import { marksFor, progress } from "../src/lib/classroom/typing.ts";
import { parseYouTubeId, pauseNear } from "../src/lib/classroom/video.ts";
import { I18N_LANGS, i18nCoverage, messages } from "../src/lib/classroom/i18n.ts";
import { emptyState, mergeGuestWorkspace, stripInventedStarter } from "../src/lib/classroom/storage.ts";
import { fingerprintGroups, groupsForStations, stationPlanFromGroups } from "../src/lib/classroom/stations.ts";
import {
  applyGuestMigration,
  defaultResolutions,
  inventoryGuestMaterials,
  mergeGuestWorkspace as mergeGuestSafe,
  validateClassroomReferences,
} from "../src/lib/classroom/guest-migrate.ts";

test("normalsider counts letters including æøå and ignores digits and punctuation", () => {
  const a = countNormalPages("rødgrød med fløde!");
  assert.equal(a.letters, 15);
  const b = countNormalPages("abc 123");
  assert.equal(b.letters, 3);
  const c = countNormalPages("hej 🙂");
  assert.equal(c.letters, 3);
  const merged = mergeCounts([countNormalPages("a".repeat(1300)), countNormalPages("b".repeat(650))]);
  assert.equal(merged.letters, 1950);
  assert.equal(merged.pagesRounded, "1.500");
});

test("danish standard pages use 2400 characters including spaces and stay separate from 1300 letters", () => {
  const text = "Hej verden";
  const danish = countWithRule(text, resolveRule("da-2400-chars"));
  const legacy = countWithRule(text, resolveRule("legacy-1300-letters"));
  assert.equal(danish.charsWithSpaces, 10);
  assert.equal(danish.unitLength, 2400);
  assert.equal(legacy.letters, 9);
  assert.equal(legacy.unitLength, 1300);
  assert.notEqual(danish.pagesRounded, legacy.pagesRounded);
  const long = countWithRule("a ".repeat(1200), resolveRule("da-2400-chars"));
  assert.equal(long.charsWithSpaces, 2400);
  assert.equal(long.pagesRounded, "1.000");
});

test("german swedish and norwegian are not complete translations", () => {
  assert.equal(translationComplete("da"), true);
  assert.equal(translationComplete("en"), true);
  assert.equal(translationComplete("de"), false);
  assert.equal(translationComplete("sv"), false);
  assert.equal(translationComplete("nb"), false);
  assert.ok(messages("de").translationGap.length > 10);
  for (const lang of ["de", "sv", "nb"] as const) {
    const coverage = i18nCoverage(lang);
    assert.equal(coverage.complete, false);
    assert.ok(coverage.surfaces.dashboard.translated >= 19);
    assert.ok(coverage.surfaces.login.translated >= 38);
    assert.ok(coverage.surfaces.save.translated >= 12);
    assert.equal(coverage.surfaces.groups.fallback, 0);
    assert.equal(coverage.surfaces.pages.fallback, 0);
    assert.equal(coverage.surfaces.board.fallback, 0);
    assert.equal(coverage.surfaces.timer.fallback, 0);
    assert.equal(coverage.surfaces.quiz.fallback, 0);
    assert.equal(coverage.surfaces.student.fallback, 0);
    assert.equal(coverage.surfaces.brain.fallback, 0);
    assert.equal(coverage.surfaces.seating.fallback, 0);
    assert.equal(coverage.surfaces.books.fallback, 0);
    assert.equal(coverage.surfaces.typing.fallback, 0);
    assert.equal(coverage.surfaces.video.fallback, 0);
    assert.equal(coverage.surfaces.wheel.fallback, 0);
    assert.equal(coverage.surfaces.lesson.fallback, 0);
    assert.equal(coverage.surfaces.noise.fallback, 0);
    assert.equal(coverage.surfaces.traffic.fallback, 0);
    assert.equal(coverage.surfaces.checklist.fallback, 0);
    assert.equal(coverage.surfaces.talk.fallback, 0);
    assert.equal(coverage.surfaces.dice.fallback, 0);
    assert.equal(coverage.surfaces.subjects.fallback, 0);
    assert.equal(coverage.surfaces.week.fallback, 0);
    assert.notEqual(messages(lang).dash.title, messages("da").dash.title);
    assert.notEqual(messages(lang).saveSaved, messages("da").saveSaved);
    assert.notEqual(messages(lang).auth.loginTitle, messages("da").auth.loginTitle);
    assert.notEqual(messages(lang).room, messages("da").room);
    assert.notEqual(messages(lang).themes.playful, messages("da").themes.playful);
    assert.notEqual(messages(lang).presentToday, messages("da").presentToday);
    assert.notEqual(messages(lang).groups.shuffle, messages("da").groups.shuffle);
    assert.notEqual(messages(lang).pages.yourText, messages("da").pages.yourText);
    assert.notEqual(messages(lang).pages.untitled, messages("da").pages.untitled);
    assert.notEqual(messages(lang).board.addBoard, messages("da").board.addBoard);
    assert.notEqual(messages(lang).board.schedStart, messages("da").board.schedStart);
    assert.notEqual(messages(lang).timer.stationReading, messages("da").timer.stationReading);
    assert.notEqual(messages(lang).quiz.tplNatur, messages("da").quiz.tplNatur);
    assert.notEqual(messages(lang).student.title, messages("da").student.title);
  }
});

test("empty classroom state does not invent a starter board", () => {
  const empty = emptyState("da");
  assert.equal(empty.classes.length, 0);
  assert.equal(empty.boards.length, 0);
  assert.equal(empty.activeBoardId, null);
});

test("guest class can be merged onto an existing account without dropping either class", () => {
  const account = emptyState("da");
  account.classes = [{ id: "konto", name: "Konto-klasse", students: [{ id: "a", name: "A" }] }];
  account.activeClassId = "konto";
  const guest = emptyState("da");
  guest.classes = [{ id: "gaest", name: "Gæsteklasse", students: [{ id: "b", name: "B" }] }];
  guest.activeClassId = "gaest";
  const merged = mergeGuestWorkspace(account, guest);
  assert.deepEqual(
    merged.classes.map((item) => item.name).sort(),
    ["Gæsteklasse", "Konto-klasse"],
  );
});

test("invented starter board is stripped from an empty account", () => {
  const state = emptyState("da");
  state.boards = [
    {
      id: "board-1",
      title: "Godmorgen",
      active: 0,
      pages: [{ id: "page-1", background: "chalk", widgets: [{ id: "w", type: "heading", x: 0, y: 0, w: 10, h: 10, z: 1, data: { text: "Godmorgen, klassen!" } }] }],
    },
  ];
  const next = stripInventedStarter(state);
  assert.equal(next.boards.length, 0);
});

test("timer remaining uses timestamps", () => {
  assert.equal(remainingFromEnd(1000, 400), 600);
  assert.equal(remainingFromEnd(1000, 1400), 0);
  assert.equal(formatMs(65000), "01:05");
});

test("station rotation advances by elapsed wall time", () => {
  const cfg = {
    stationCount: 4,
    stationMs: 10_000,
    transitionMs: 5_000,
    stationNames: ["A", "B", "C", "D"],
    teams: [["1"], ["2"], ["3"], ["4"]],
  };
  const start = 1_000_000;
  const idle = stationSnapshot(cfg, null, start);
  assert.equal(idle.round, 1);
  const mid = stationSnapshot(cfg, start, start + 12_000);
  assert.equal(mid.round, 1);
  assert.equal(mid.inTransition, true);
  const r2 = stationSnapshot(cfg, start, start + 16_000);
  assert.equal(r2.round, 2);
});

test("groups honors together, apart, and explains impossible rules", () => {
  const ids = ["a", "b", "c", "d"];
  const ok = formGroups({
    studentIds: ids,
    mode: "count",
    size: 2,
    count: 2,
    rules: [{ id: "1", a: "a", b: "b", kind: "together" }],
    locks: [],
    seed: 1,
  });
  assert.equal(ok.ok, true);
  if (ok.ok) {
    const together = ok.groups.find((g) => g.includes("a"));
    assert.ok(together?.includes("b"));
  }
  const bad = formGroups({
    studentIds: ids,
    mode: "count",
    size: 2,
    count: 2,
    rules: [
      { id: "1", a: "a", b: "b", kind: "together" },
      { id: "2", a: "a", b: "b", kind: "apart" },
    ],
    locks: [],
    seed: 1,
  });
  assert.equal(bad.ok, false);
  if (!bad.ok) assert.equal(bad.code, "together-apart");
});

test("groups can split 10, 20 and 35 students", () => {
  for (const n of [10, 20, 35]) {
    const ids = Array.from({ length: n }, (_, i) => `s${i}`);
    const result = formGroups({
      studentIds: ids,
      mode: "count",
      size: 4,
      count: 5,
      rules: [{ id: "t", a: "s0", b: "s1", kind: "together" }],
      locks: [],
      seed: 7,
    });
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.groups.flat().length, n);
      const together = result.groups.find((g) => g.includes("s0"));
      assert.ok(together?.includes("s1"));
    }
  }
});

test("brain break catalog has at least 100 original activities", () => {
  assert.ok(BRAIN_BREAKS.length >= 100);
  const ids = new Set(BRAIN_BREAKS.map((b) => b.id));
  assert.equal(ids.size, BRAIN_BREAKS.length);
  const calm = filterBreaks(BRAIN_BREAKS, { kind: "calm" });
  assert.ok(calm.length > 5);
});

test("wheel rotation lands on the chosen slice from any starting angle", async () => {
  const { landingIndex, nextWheelRotation } = await import("../src/components/classroom/Wheel.tsx");
  let rot = 0;
  for (const count of [7, 8]) {
    for (let spin = 0; spin < 6; spin++) {
      const index = (spin * 3) % count;
      rot = nextWheelRotation(rot, index, count);
      assert.equal(landingIndex(rot, count), index);
    }
  }
});

test("brain break wheel sample can include activities beyond the first twelve", async () => {
  const { wheelSample } = await import("../src/lib/classroom/brainbreaks.ts");
  const sampleA = wheelSample(BRAIN_BREAKS, 12, 1);
  const sampleB = wheelSample(BRAIN_BREAKS, 12, 99);
  assert.equal(sampleA.length, 12);
  assert.equal(sampleB.length, 12);
  const firstTwelve = new Set(BRAIN_BREAKS.slice(0, 12).map((b) => b.id));
  assert.ok(sampleA.some((b) => !firstTwelve.has(b.id)) || sampleB.some((b) => !firstTwelve.has(b.id)));
});

test("typing progress tracks real characters including æøå", () => {
  const target = "rød";
  assert.equal(progress(target, "rø"), 2 / 3);
  const marks = marksFor(target, "rå");
  assert.equal(marks[0], "ok");
  assert.equal(marks[1], "bad");
});

test("youtube id parser", () => {
  assert.equal(parseYouTubeId("https://www.youtube.com/watch?v=dQw4w9wgGcQ"), "dQw4w9wgGcQ");
  assert.equal(parseYouTubeId("https://youtu.be/dQw4w9wgGcQ"), "dQw4w9wgGcQ");
  assert.equal(parseYouTubeId("not a link"), null);
  assert.equal(pauseNear([{ id: "p1", atSec: 3, question: "Stop" }], 2.86)?.id, "p1");
  assert.equal(pauseNear([{ id: "p1", atSec: 3, question: "Stop" }], 3.5), null);
});

test("module registry contains the twelve tools and numio", () => {
  assert.equal(CORE_TWELVE.length, 12);
  assert.ok(TOOLS.some((t) => t.id === "numio" && t.href === "/numio/"));
  assert.ok(TOOLS.some((t) => t.id === "lydmaaler"));
  assert.ok(TOOLS.some((t) => t.id === "terninger"));
  assert.ok(TOOLS.some((t) => t.id === "dansk"));
  assert.ok(TOOLS.some((t) => t.id === "ugeplan"));
  assert.ok(TOOLS.some((t) => t.id === "numio" && t.href === "/numio/"));
});

test("subject engines score word classes, history order and spelling keys", async () => {
  const subjects = await import("../src/lib/classroom/subjects.ts");
  const round = subjects.WORD_CLASS_ROUNDS[0];
  const picked = Object.fromEntries(round.words.map((w) => [w.word, w.cls]));
  assert.equal(subjects.scoreWordClass(picked, round.words), round.words.length);
  assert.equal(subjects.historyInOrder(subjects.HISTORY_EVENTS.map((e) => e.id)), true);
  assert.equal(subjects.historyInOrder(["befri", "viking"]), false);
  assert.equal(subjects.SPELLING_ITEMS[0].options[subjects.SPELLING_ITEMS[0].correct], "cykel");
});

test("public tool landings stay off numio paths and keep danish titles", async () => {
  const { TOOL_LANDINGS } = await import("../src/lib/classroom/landings.ts");
  assert.ok(TOOL_LANDINGS.length >= 6);
  for (const item of TOOL_LANDINGS) {
    assert.equal(item.toolPath.startsWith("/klasse/"), true);
    assert.equal(item.toolPath.includes("numio"), false);
    assert.ok(item.h1.length > 3);
  }
});

test("i18n packs exist for da en de sv nb and cover tool names", () => {
  for (const lang of I18N_LANGS) {
    const m = messages(lang);
    assert.ok(m.tools.tidstager.name.length > 1);
    assert.ok(m.tools.skriveraes.name.length > 1);
    assert.ok(m.pages.ruleDanish.includes("2400") || m.pages.ruleDanish.includes("2.400") || m.pages.ruleDanish.includes("2 400"));
    assert.ok(m.pages.ruleLegacy.includes("1300") || m.pages.ruleLegacy.includes("1.300") || m.pages.ruleLegacy.includes("1 300"));
    assert.ok(m.live.openRoom.length > 1);
  }
});

test("qr encoder places finder patterns", async () => {
  const { encodeQr, qrSvg } = await import("../src/lib/classroom/qr.ts");
  const m = encodeQr("http://127.0.0.1:4177/deltag/ABC234/");
  assert.equal(m[0][0], 1);
  assert.equal(m[6][6], 1);
  assert.equal(m[3][3], 1);
  assert.equal(m[0][m[0].length - 1], 1);
  const svg = qrSvg("ABC234");
  assert.match(svg, /<svg /);
  assert.match(svg, /<rect /);
});

test("board widgets are placed without overlap", async () => {
  const layout = await import("../src/lib/classroom/board-layout.ts");
  const first = { x: 24, y: 24, w: 320, h: 180 };
  const pos = layout.placeWidget([first], { w: 320, h: 180 });
  assert.equal(layout.widgetsOverlap(first, { ...pos, w: 320, h: 180 }), false);
  const starter = [
    { x: 80, y: 40, w: 640, h: 90 },
    { x: 760, y: 36, w: 220, h: 220 },
    { x: 760, y: 420, w: 200, h: 120 },
  ];
  const placed = [...starter];
  for (const size of [
    { w: 340, h: 220 },
    { w: 560, h: 360 },
    { w: 360, h: 260 },
  ]) {
    const next = layout.placeWidget(placed, size);
    const box = { ...next, ...size };
    assert.equal(placed.some((widget) => layout.widgetsOverlap(widget, box)), false);
    placed.push(box);
  }
});

test("board widgets stay inside the canvas when clamped", async () => {
  const layout = await import("../src/lib/classroom/board-layout.ts");
  const clamped = layout.clampWidget({ x: -40, y: -12, w: 320, h: 180 }, { w: 1280, h: 720 });
  assert.equal(clamped.x, 0);
  assert.equal(clamped.y, 0);
  const right = layout.clampWidget({ x: 1200, y: 40, w: 320, h: 180 }, { w: 1280, h: 720 });
  assert.equal(right.x, 960);
  assert.ok(right.x + right.w <= 1280);
  const bottom = layout.clampWidget({ x: 40, y: 700, w: 320, h: 180 }, { w: 1280, h: 720 });
  assert.equal(bottom.y, 540);
  assert.ok(bottom.y + bottom.h <= 720);
});

test("seating reports impossible neighbor rules", async () => {
  const seating = await import("../src/lib/classroom/seating.ts");
  const state = {
    cols: 2,
    rows: 1,
    desks: [
      { id: "d1", x: 40, y: 40, studentId: "a" },
      { id: "d2", x: 80, y: 40, studentId: "b" },
    ],
    rules: [{ a: "a", b: "b", kind: "apart" as const }],
  };
  const result = seating.evaluateSeating(state);
  assert.equal(result.ok, false);
});

test("live rooms support join, reconnect, events and idle expiry", async () => {
  const rooms = await import("../src/lib/classroom/rooms.ts");
  rooms.__resetRoomsForTests();
  const created = rooms.createRoom("quiz", { qIndex: 0 });
  const first = rooms.joinStudent(created.code, "Asta");
  assert.equal(first.ok, true);
  if (!first.ok) return;
  const again = rooms.joinStudent(created.code, "Asta 2", first.student.id);
  assert.equal(again.ok, true);
  if (!again.ok) return;
  assert.equal(again.student.id, first.student.id);
  assert.equal(again.room.students.length, 1);
  const ev = rooms.postEvent(created.code, "answer", { option: 2, qIndex: 0 }, first.student.id);
  assert.equal(ev.ok, true);
  const renamed = rooms.joinStudent(created.code, "Asta 2");
  assert.equal(renamed.ok, true);
  if (!renamed.ok) return;
  assert.equal(renamed.student.id, first.student.id);
  assert.equal(renamed.room.students.length, 1);
  rooms.postEvent(created.code, "vote", { option: 0 }, first.student.id);
  const secondVote = rooms.postEvent(created.code, "vote", { option: 1 }, first.student.id);
  assert.equal(secondVote.ok, false);
  if (!secondVote.ok) assert.equal(secondVote.error, "already-voted");
  const voted = rooms.getRoom(created.code);
  assert.equal(voted?.events.filter((event) => event.type === "vote").length, 1);
  assert.equal(voted?.events.find((event) => event.type === "vote")?.body.option, 0);
  const latest = rooms.latestRoom("quiz");
  assert.equal(latest?.code, created.code);
  assert.equal(latest?.teacherToken, created.teacherToken);
  const ownedA = rooms.createRoom("quiz", { qIndex: 1 }, "teacher-a");
  const ownedB = rooms.createRoom("quiz", { qIndex: 2 }, "teacher-b");
  assert.equal(rooms.latestRoomForOwner("quiz", "teacher-a")?.code, ownedA.code);
  assert.equal(rooms.latestRoomForOwner("quiz", "teacher-b")?.code, ownedB.code);
  assert.notEqual(rooms.latestRoomForOwner("quiz", "teacher-a")?.code, ownedB.code);
  rooms.createRoom("quiz", { qIndex: 3 }, "teacher-a");
  rooms.closeOwnerRooms("quiz", "teacher-a");
  assert.equal(rooms.latestRoomForOwner("quiz", "teacher-a"), undefined);
  assert.equal(rooms.latestRoomForOwner("quiz", "teacher-b")?.code, ownedB.code);
  created.lastActivity = Date.now() - rooms.ROOM_IDLE_MS - 1000;
  assert.equal(rooms.getRoom(created.code), undefined);
});

test("rooms persist to a local file and expire by idle time", async () => {
  const { mkdtempSync, readFileSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const rooms = await import("../src/lib/classroom/rooms.ts");
  const disk = await import("../src/lib/classroom/rooms-disk.server.ts");
  const dir = mkdtempSync(join(tmpdir(), "eduars-rooms-"));
  process.env.EDUARS_ROOMS_FILE = join(dir, "live-rooms.json");
  rooms.__resetRoomsForTests();
  disk.__resetHydrationForTests();
  const created = rooms.createRoom("wall", {});
  rooms.joinStudent(created.code, "Asta");
  disk.persistRoomsToDisk();
  const saved = JSON.parse(readFileSync(process.env.EDUARS_ROOMS_FILE, "utf8")) as { rooms: { code: string }[] };
  assert.equal(saved.rooms[0]?.code, created.code);
  rooms.__resetRoomsForTests();
  disk.__resetHydrationForTests();
  disk.hydrateRoomsFromDisk();
  const restored = rooms.getRoom(created.code);
  assert.ok(restored);
  assert.equal(restored?.students[0]?.name, "Asta");
  restored!.lastActivity = Date.now() - rooms.ROOM_IDLE_MS - 1000;
  disk.persistRoomsToDisk();
  rooms.__resetRoomsForTests();
  disk.__resetHydrationForTests();
  disk.hydrateRoomsFromDisk();
  assert.equal(rooms.getRoom(created.code), undefined);
  delete process.env.EDUARS_ROOMS_FILE;
});

test("pdf extracts uncompressed Tj and FlateDecode streams", async () => {
  const { extractPdfText } = await import("../src/lib/classroom/normalsider.ts");
  const { deflateSync } = await import("node:zlib");
  const plain = "%PDF-1.1\n4 0 obj << /Length 30 >> stream\nBT (Hej verden) Tj ET\nendstream\nendobj\n";
  const a = await extractPdfText(new TextEncoder().encode(plain).buffer);
  assert.match(a, /Hej verden/);
  const inner = Buffer.from("BT (FlateHej) Tj ET");
  const compressed = deflateSync(inner);
  const head = Buffer.from(`%PDF-1.1\n4 0 obj << /Length ${compressed.length} /Filter /FlateDecode >> stream\n`);
  const tail = Buffer.from("\nendstream\nendobj\n");
  const pdf = Buffer.concat([head, compressed, tail]);
  const b = await extractPdfText(pdf.buffer.slice(pdf.byteOffset, pdf.byteOffset + pdf.byteLength));
  assert.match(b, /FlateHej/);
});

test("guest migration keeps both classes on name conflict and remaps ids", () => {
  const account = emptyState("da");
  account.classes = [{ id: "konto", name: "7.A", students: [{ id: "a", name: "A" }] }];
  account.activeClassId = "konto";
  account.boards = [{ id: "board-konto", title: "Mandag", active: 0, pages: [{ id: "p1", background: "chalk", widgets: [{ id: "w1", type: "heading", x: 0, y: 0, w: 10, h: 10, z: 1, data: { text: "Konto" } }] }] }];
  const guest = emptyState("da");
  guest.classes = [{ id: "gaest", name: "7.A", students: [{ id: "b", name: "B" }] }];
  guest.boards = [{ id: "board-gaest", title: "Mandag", active: 0, pages: [{ id: "p2", background: "chalk", widgets: [{ id: "w2", type: "text", x: 0, y: 0, w: 10, h: 10, z: 1, data: { text: "Gæst" } }] }] }];
  const materials = inventoryGuestMaterials(account, guest);
  assert.equal(materials.filter((item) => item.conflict).length, 2);
  const merged = mergeGuestSafe(account, guest);
  assert.equal(merged.classes.length, 2);
  assert.ok(merged.classes.some((item) => item.id === "konto" && item.name === "7.A"));
  assert.ok(merged.classes.some((item) => item.name === "7.A (gæst)"));
  assert.equal(merged.boards.filter((item) => item.pages.some((page) => page.widgets.length)).length, 2);
  assert.equal(validateClassroomReferences(merged).length, 0);
});

test("guest migration can import a selected subset and rename", () => {
  const account = emptyState("da");
  account.classes = [{ id: "konto", name: "Konto", students: [{ id: "a", name: "A" }] }];
  const guest = emptyState("da");
  guest.classes = [
    { id: "g1", name: "Hold 1", students: [{ id: "b", name: "B" }] },
    { id: "g2", name: "Hold 2", students: [{ id: "c", name: "C" }] },
  ];
  const materials = inventoryGuestMaterials(account, guest);
  const selected = defaultResolutions(materials, "selected", new Set(["class:g1"]));
  selected[0] = { kind: "class", id: "g1", action: "rename", newName: "Gæstehold" };
  const merged = applyGuestMigration(account, guest, selected);
  assert.deepEqual(
    merged.classes.map((item) => item.name).sort(),
    ["Gæstehold", "Konto"],
  );
});

test("stations resolve saved groups instead of inventing class pairs", () => {
  const state = emptyState("da");
  const cls = {
    id: "c1",
    name: "KTOOLS",
    students: [
      { id: "a", name: "Alma Kontrol" },
      { id: "b", name: "Bertil Kontrol" },
      { id: "c", name: "Carla Kontrol" },
      { id: "d", name: "Dina Kontrol" },
      { id: "e", name: "Emil Kontrol" },
      { id: "f", name: "Freja Kontrol" },
    ],
  };
  state.classes = [cls];
  state.groups[cls.id] = [["f", "d"], ["e", "c"], ["b"], ["a"]];
  state.groupSettings[cls.id] = {
    mode: "count",
    size: 4,
    count: 4,
    locks: {},
    avoidRepeats: false,
    history: [],
    previousPairs: [],
    saved: [{ id: "gs1", name: "Hold KONTROL", createdAt: 1, groups: state.groups[cls.id] }],
  };
  const resolved = groupsForStations(state, cls.id);
  assert.deepEqual(resolved.groups, [["f", "d"], ["e", "c"], ["b"], ["a"]]);
  const plan = stationPlanFromGroups(cls, resolved.groups, "saved", "gs1");
  assert.deepEqual(plan.teamNames, [["Freja Kontrol", "Dina Kontrol"], ["Emil Kontrol", "Carla Kontrol"], ["Bertil Kontrol"], ["Alma Kontrol"]]);
  assert.equal(plan.fingerprint, fingerprintGroups(resolved.groups));
  state.groups[cls.id] = [];
  const fromSaved = groupsForStations(state, cls.id);
  assert.equal(fromSaved.source, "saved");
  assert.deepEqual(fromSaved.groups[0], ["f", "d"]);
});

test("guest references must stay inside the guest payload", () => {
  const guest = emptyState("da");
  guest.classes = [{ id: "g1", name: "Gæst", students: [{ id: "b", name: "B" }] }];
  guest.normalPages.docs = [{ id: "np1", title: "Tekst", text: "Hej", createdAt: 1, updatedAt: 1, classId: "anden-laerer-klasse" }];
  guest.normalPages.activeId = "np1";
  assert.ok(validateClassroomReferences(guest).includes("page-class-missing"));
});
