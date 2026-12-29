import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { emptyState, normalizeClassroomState, type ClassroomState } from "../src/lib/classroom/storage.ts";
import { InvalidWorkspacePayloadError, validateWorkspacePayload } from "../src/lib/classroom/workspace-payload.ts";
import { ensurePersonalWorkspace } from "../src/server/authz.server.ts";
import { getPool, query } from "../src/server/db.server.ts";
import { loadWorkspace, saveWorkspace } from "../src/server/workspace.server.ts";

const subjects = readFileSync("src/components/tools/SubjectTools.tsx", "utf8");
const materials = readFileSync("src/components/tools/SubjectMaterialsPanel.tsx", "utf8");
const bookshelf = readFileSync("src/components/tools/BookshelfTool.tsx", "utf8");
const videoTool = readFileSync("src/components/tools/VideoTool.tsx", "utf8");

test("wave3-gaps: each subject room can create, edit, and delete teacher materials", () => {
  for (const room of ["dansk", "sprog", "historie", "naturfag", "geografi", "musik"]) {
    assert.match(subjects, new RegExp(`SubjectMaterialsPanel room="${room}"`));
  }
  assert.match(materials, /addMaterial/);
  assert.match(materials, /editMaterial/);
  assert.match(materials, /uid\("mat"\)/);
  assert.match(materials, /subjectMaterials/);
});

test("wave3-gaps: bookshelf exposes loan and return status", () => {
  assert.match(bookshelf, /markLoaned/);
  assert.match(bookshelf, /markReturned/);
  assert.match(bookshelf, /status/);
  assert.match(bookshelf, /borrower/);
  assert.match(bookshelf, /onDelete/);
});

test("wave3-gaps: local video files stay device-local and the file name is explicit", () => {
  assert.match(videoTool, /fileName: f\.name/);
  assert.match(videoTool, /setupRef/);
  assert.match(videoTool, /t\.video\.fileLocal/);
  assert.match(videoTool, /t\.video\.fileReselect/);
  assert.match(videoTool, /t\.video\.fileNotOnServer/);
  assert.doesNotMatch(videoTool, /FileReader|readAsDataURL|arrayBuffer/);
});

test("wave3-gaps: load repairs missing book status and subject materials", () => {
  const loaded = normalizeClassroomState({
    ...emptyState("da"),
    books: {
      cls1: [{ id: "b1", title: "Bog", author: "A", pages: 12, color: "#000", month: "jan", reader: "Elev 01" } as never],
    },
  });
  assert.equal(loaded.books.cls1[0]?.status, "available");
  assert.equal(loaded.books.cls1[0]?.borrower, "");
  assert.deepEqual(loaded.subjectMaterials.dansk, []);
  assert.equal(loaded.videoSetup.source, "youtube");
  assert.equal(loaded.videoSetup.fileName, "");
});

test("wave3-gaps: incomplete materials, book status, and video file payloads are rejected", () => {
  const missingMaterials = validateWorkspacePayload({
    ...emptyState("da"),
    subjectMaterials: undefined,
  });
  assert.ok(missingMaterials.some((issue) => issue.code === "subjectMaterials-required-object"));

  const badMaterial = validateWorkspacePayload({
    ...emptyState("da"),
    subjectMaterials: { ...emptyState("da").subjectMaterials, dansk: [{ title: "Uden id" }] },
  });
  assert.ok(badMaterial.some((issue) => issue.code === "subject-material-id"));

  const emptyTitle = validateWorkspacePayload({
    ...emptyState("da"),
    subjectMaterials: {
      ...emptyState("da").subjectMaterials,
      dansk: [{ id: "mat_1", title: "  ", body: "Tekst", createdAt: 1, updatedAt: 1 }],
    },
  });
  assert.ok(emptyTitle.some((issue) => issue.code === "subject-material-title"));

  const badStatus = validateWorkspacePayload({
    ...emptyState("da"),
    books: { cls1: [{ id: "b1", title: "Bog", status: "lost" }] },
  });
  assert.ok(badStatus.some((issue) => issue.code === "book-status"));

  const badFile = validateWorkspacePayload({
    ...emptyState("da"),
    videoSetup: { link: "", title: "Klip", before: "", after: "", pauses: [], source: "cloud", fileName: "film.mp4" },
  });
  assert.ok(badFile.some((issue) => issue.code === "video-source"));

  const complete = validateWorkspacePayload({
    ...emptyState("da"),
    books: {
      cls1: [{ id: "b1", title: "Bog", author: "A", pages: 12, color: "#000", month: "jan", reader: "Elev 01", status: "loaned", borrower: "Elev 01" }],
    },
    subjectMaterials: {
      ...emptyState("da").subjectMaterials,
      dansk: [{ id: "mat_1", title: "Ordjagt", body: "Find navneord", createdAt: 1, updatedAt: 1 }],
    },
    videoSetup: { link: "", title: "Klip", before: "", after: "", pauses: [], source: "file", fileName: "time.mp4" },
  });
  assert.deepEqual(complete, []);
});

test("wave3-gaps (PostgreSQL): materials, loan status, and video file name persist and stay isolated", async () => {
  const ts = Date.now();
  const uid = "usr_w3g_" + ts;
  await query('insert into "user" (id, name, email, "emailVerified") values ($1,$2,$3,true)', [
    uid,
    "Wave3 Gaps Teacher",
    uid + "@example.test",
  ]);
  const wsId = await ensurePersonalWorkspace(uid, "Wave3 Gaps Teacher");
  try {
    const original: ClassroomState = {
      ...emptyState("da"),
      classes: [{ id: "cls_w3g_" + ts, name: "W3G klasse", students: [{ id: "st_w3g_" + ts, name: "Elev 01" }] }],
      activeClassId: "cls_w3g_" + ts,
      books: {
        ["cls_w3g_" + ts]: [{
          id: "book_w3g_" + ts,
          title: "Udlånt bog",
          author: "A",
          pages: 40,
          color: "#000",
          month: "jan",
          reader: "Elev 01",
          status: "loaned",
          borrower: "Elev 01",
        }],
      },
      bookGoal: { ["cls_w3g_" + ts]: 12 },
      subjectMaterials: {
        ...emptyState("da").subjectMaterials,
        dansk: [{ id: "mat_w3g_" + ts, title: "Beholdt materiale", body: "Klasseopgave", createdAt: 10, updatedAt: 10 }],
      },
      videoSetup: { link: "", title: "Beholdt video", before: "", after: "", pauses: [], source: "file", fileName: "lokal-time.mp4" },
    };
    const saved = await saveWorkspace(uid, wsId, 0, original);
    assert.equal(saved.ok, true);

    const loaded = await loadWorkspace(uid, wsId);
    assert.equal(loaded.state.subjectMaterials.dansk[0]?.title, "Beholdt materiale");
    assert.equal(loaded.state.books["cls_w3g_" + ts]?.[0]?.status, "loaned");
    assert.equal(loaded.state.books["cls_w3g_" + ts]?.[0]?.borrower, "Elev 01");
    assert.equal(loaded.state.videoSetup.fileName, "lokal-time.mp4");
    assert.equal(loaded.state.videoSetup.source, "file");

    const broken = {
      ...original,
      subjectMaterials: { ...original.subjectMaterials, dansk: [{ title: "Overskriv" }] },
    } as unknown as ClassroomState;
    await assert.rejects(() => saveWorkspace(uid, wsId, saved.ok ? saved.revision : 1, broken), (error: unknown) => {
      assert.ok(error instanceof InvalidWorkspacePayloadError);
      return true;
    });
    const kept = await loadWorkspace(uid, wsId);
    assert.equal(kept.state.subjectMaterials.dansk[0]?.title, "Beholdt materiale");
    assert.equal(kept.revision, saved.ok ? saved.revision : kept.revision);

    const other = "usr_w3g_b_" + ts;
    await query('insert into "user" (id, name, email, "emailVerified") values ($1,$2,$3,true)', [
      other,
      "Wave3 Gaps Other",
      other + "@example.test",
    ]);
    const otherWs = await ensurePersonalWorkspace(other, "Wave3 Gaps Other");
    const otherLoaded = await loadWorkspace(other, otherWs);
    assert.equal(otherLoaded.state.subjectMaterials.dansk.length, 0);
    assert.equal(Object.values(otherLoaded.state.books).flat().length, 0);
    await assert.rejects(() => loadWorkspace(other, wsId), /forbidden/);
    await query('delete from "user" where id = $1', [other]);
  } finally {
    await query('delete from "user" where id = $1', [uid]);
  }
});

test.after(async () => {
  await getPool().end();
});
