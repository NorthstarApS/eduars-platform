import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  __resetRoomsForTests,
  createRoom,
  joinStudent,
  postEvent,
  publicRoom,
} from "../src/lib/classroom/rooms.ts";
import {
  collectQuizReportAnswers,
  emptyState,
  normalizeClassroomState,
  normalizeQuizReports,
} from "../src/lib/classroom/storage.ts";
import { InvalidWorkspacePayloadError, validateWorkspacePayload } from "../src/lib/classroom/workspace-payload.ts";
import { ensurePersonalWorkspace } from "../src/server/authz.server.ts";
import { getPool, query } from "../src/server/db.server.ts";
import { loadWorkspace, saveWorkspace } from "../src/server/workspace.server.ts";

const quizTool = readFileSync("src/components/tools/QuizTool.tsx", "utf8");
const storage = readFileSync("src/lib/classroom/storage.ts", "utf8");
const css = readFileSync("src/styles/classroom.css", "utf8");

test("quiz reports persist actual student answers and correctness, not only answerCount", () => {
  assert.match(quizTool, /collectQuizReportAnswers/, "Last Næste must collect the actual live answers");
  assert.match(quizTool, /answers,/, "The saved quiz report must include the collected answers");
  assert.match(quizTool, /data-quiz-saved-answers="1"/, "The teacher must be able to read the saved answers");
  assert.match(quizTool, /data-quiz-report-answer="1"/, "Each saved student answer must be rendered");
  assert.match(quizTool, /t\.quiz\.correct/, "The saved report must show whether the selected answer was correct");
  assert.match(storage, /quizReports: normalizeQuizReports\(parsed\.quizReports\)/, "Reload must restore saved quiz answers from the workspace snapshot");
});

test("normalizeQuizReports keeps actual answers and repairs incomplete saved reports", () => {
  const reports = normalizeQuizReports([
    {
      id: "rep_keep",
      quizId: "quiz_1",
      title: "W2QRA-SECOND",
      playedAt: 1,
      questionCount: 2,
      answerCount: 2,
      questions: [{ id: "q1", prompt: "Hvad er 4+4?", options: ["6", "8", "9", "16"], correct: 1 }],
      answers: [
        { studentId: "el-1", studentName: "Elev 01", qIndex: 0, option: 1, optionText: "8", correct: true },
        { studentId: "el-1", studentName: "Elev 01", qIndex: 0, option: 1, optionText: "8", correct: true },
        { studentId: "", studentName: "Elev 02", qIndex: 0, option: 0, optionText: "6", correct: false },
        { studentId: "el-3", studentName: "Elev 03", qIndex: 0, option: 0, optionText: "6", correct: false },
      ],
    },
    { title: "mangler id", answerCount: 4 },
    "bad",
  ]);
  assert.equal(reports.length, 1);
  assert.equal(reports[0]?.answers?.length, 2);
  assert.equal(reports[0]?.answers?.[0]?.optionText, "8");
  assert.equal(reports[0]?.answers?.[0]?.correct, true);
  assert.equal(reports[0]?.answers?.[1]?.studentName, "Elev 03");
  assert.equal(reports[0]?.answers?.[1]?.correct, false);
  const repaired = normalizeClassroomState(
    { ...emptyState("da"), quizReports: [{ id: "rep_old", quizId: "quiz_1", title: "Gammel", playedAt: 1, questionCount: 2, answerCount: 8, answers: "bad" }] },
    "da",
  );
  assert.equal(repaired.quizReports.length, 1);
  assert.deepEqual(repaired.quizReports[0]?.answers, []);
  assert.equal(normalizeClassroomState({ ...emptyState("da"), quizReports: "bad" as never }, "da").quizReports.length, 0);
});

test("collectQuizReportAnswers stores each student's latest selected option and correctness", () => {
  __resetRoomsForTests();
  const room = createRoom("lesson", {
    activity: "quiz",
    questions: [
      { prompt: "Hvad er 4+4?", options: ["6", "8", "9", "16"], correct: 1 },
      { prompt: "Hvad er 5+5?", options: ["8", "10", "11", "15"], correct: 1 },
    ],
  });
  const first = joinStudent(room.code, "Elev 01");
  const second = joinStudent(room.code, "Elev 02");
  assert.equal(first.ok, true);
  assert.equal(second.ok, true);
  if (!first.ok || !second.ok) return;
  assert.equal(postEvent(room.code, "answer", { option: 0, qIndex: 0 }, first.student.id).ok, true);
  assert.equal(postEvent(room.code, "answer", { option: 1, qIndex: 0 }, first.student.id).ok, true);
  assert.equal(postEvent(room.code, "answer", { option: 1, qIndex: 0 }, second.student.id).ok, true);
  assert.equal(postEvent(room.code, "answer", { option: 0, qIndex: 1 }, second.student.id).ok, true);
  const live = publicRoom(room);
  const answers = collectQuizReportAnswers(
    live.events as { type: string; body: Record<string, unknown> }[],
    live.students,
    [
      { options: ["6", "8", "9", "16"], correct: 1 },
      { options: ["8", "10", "11", "15"], correct: 1 },
    ],
  );
  assert.equal(answers.length, 3);
  const elev01q1 = answers.find((row) => row.studentName === "Elev 01" && row.qIndex === 0);
  const elev02q2 = answers.find((row) => row.studentName === "Elev 02" && row.qIndex === 1);
  assert.equal(elev01q1?.optionText, "8");
  assert.equal(elev01q1?.correct, true);
  assert.equal(elev02q2?.optionText, "8");
  assert.equal(elev02q2?.correct, false);
});

test("incomplete quiz report payloads are rejected and saved answers stay readable on small screens", () => {
  const incomplete = validateWorkspacePayload({
    ...emptyState("da"),
    quizReports: [{ id: "rep_bad", answers: "bad" }],
  });
  assert.ok(incomplete.some((issue) => issue.code === "quiz-report-answers-not-array" || issue.code === "quiz-report-quiz-id"));
  assert.match(css, /\.edu-quiz-saved-answers li[\s\S]*font-size:\s*1rem/, "Saved answers must stay readable");
  assert.match(css, /\.edu-quiz-saved-answers li,[\s\S]*overflow-wrap:\s*anywhere/, "Saved answers must wrap instead of clipping");
});

test("postgres: quiz report answers persist and an incomplete payload does not overwrite them", async () => {
  const uid = "usr_w2qra_" + Date.now();
  await query('insert into "user" (id, name, email, "emailVerified") values ($1,$2,$3,true)', [
    uid,
    "W2QRA Teacher",
    uid + "@example.test",
  ]);
  const wsId = await ensurePersonalWorkspace(uid);
  try {
    const report = {
      id: "rep_w2qra",
      quizId: "quiz_w2qra",
      title: "W2QRA-SECOND",
      playedAt: Date.now(),
      questionCount: 2,
      answerCount: 2,
      questions: [
        { id: "q1", prompt: "Hvad er 4+4?", options: ["6", "8", "9", "16"], correct: 1 },
        { id: "q2", prompt: "Hvad er 5+5?", options: ["8", "10", "11", "15"], correct: 1 },
      ],
      answers: [
        { studentId: "el-1", studentName: "Elev 01", qIndex: 0, option: 1, optionText: "8", correct: true },
        { studentId: "el-2", studentName: "Elev 02", qIndex: 0, option: 0, optionText: "6", correct: false },
      ],
    };
    const start = { ...emptyState("da"), quizReports: [report] };
    const saved = await saveWorkspace(uid, wsId, 0, start);
    assert.equal(saved.ok, true);
    const loaded = await loadWorkspace(uid, wsId);
    assert.equal(loaded.state.quizReports[0]?.answers?.[0]?.optionText, "8");
    assert.equal(loaded.state.quizReports[0]?.answers?.[1]?.correct, false);

    const incomplete = {
      ...loaded.state,
      quizReports: [{ ...report, answers: "bad" }],
    };
    await assert.rejects(() => saveWorkspace(uid, wsId, loaded.revision, incomplete as never), InvalidWorkspacePayloadError);
    const afterIncomplete = await loadWorkspace(uid, wsId);
    assert.equal(afterIncomplete.revision, loaded.revision);
    assert.equal(afterIncomplete.state.quizReports[0]?.answers?.length, 2);
    assert.equal(afterIncomplete.state.quizReports[0]?.answers?.[0]?.studentName, "Elev 01");

    const dropped = {
      ...loaded.state,
      quizReports: [{ ...report, answers: [] }],
    };
    await assert.rejects(() => saveWorkspace(uid, wsId, loaded.revision, dropped), InvalidWorkspacePayloadError);
    const afterDropped = await loadWorkspace(uid, wsId);
    assert.equal(afterDropped.state.quizReports[0]?.answers?.[1]?.optionText, "6");
  } finally {
    await query('delete from "user" where id = $1', [uid]);
  }
});

test.after(async () => {
  await getPool().end();
});
