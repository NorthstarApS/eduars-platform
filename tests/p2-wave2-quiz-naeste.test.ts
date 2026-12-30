import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const quizTool = readFileSync("src/components/tools/QuizTool.tsx", "utf8");
const studentJoin = readFileSync("src/components/classroom/StudentJoin.tsx", "utf8");
const css = readFileSync("src/styles/classroom.css", "utf8");

test("lesson quiz auto-starts once and does not restart after the teacher finishes with Næste", () => {
  assert.match(quizTool, /lessonAutoStarted/, "Lesson quiz auto-start must be remembered so a finished quiz cannot reopen itself");
  assert.match(quizTool, /lessonFinished/, "A finished lesson quiz must keep a finished report state");
  assert.match(
    quizTool,
    /if \(play \|\| editing \|\| lessonFinished \|\| lessonAutoStarted\.current\) return;/,
    "Auto-start must not run again after the teacher ends the quiz with Næste",
  );
  assert.match(quizTool, /data-quiz-finished="1"/, "The teacher lesson view must show that the quiz is finished");
  assert.match(quizTool, /t\.quiz\.finished/, "The finished lesson quiz must tell the teacher that the report is saved");
  assert.match(quizTool, /edu-board-overlay-body/, "Finishing the lesson quiz must scroll the overlay back to the saved report");
  assert.match(css, /\.edu-quiz-stage\[data-quiz-finished="1"\][\s\S]*min-height:\s*0/, "The finished lesson quiz panel must not keep the tall empty stage height");
});

test("last Næste writes the quiz report from actual live answers and marks the live room finished", () => {
  assert.match(quizTool, /uniqueAnswers/, "Report answerCount must be counted from live answer events");
  assert.match(quizTool, /quizReports: \[report, \.\.\.\(s\.quizReports \?\? \[\]\)\]/, "Last Næste must persist the quiz report");
  assert.match(quizTool, /finished: true/, "Finishing with Næste must publish a finished live payload");
  assert.match(quizTool, /activity: "wait"/, "A finished lesson quiz must stop presenting the next question as live");
});

test("students stop seeing a live quiz question after the teacher finishes with Næste", () => {
  assert.match(studentJoin, /quizFinished/, "Student join must recognise a finished quiz payload");
  assert.match(studentJoin, /quiz\?\.finished/, "Standalone quiz finish must be visible on the student payload");
  assert.match(studentJoin, /room\?\.payload\?\.finished === true/, "Lesson quiz finish must be visible after the teacher ends the quiz");
});

test("lesson quiz asks the teacher to choose when more than one own quiz exists", () => {
  assert.match(quizTool, /ownReady\.length > 1/, "A lesson with more than one own quiz must not silently start the first quiz");
  assert.match(quizTool, /data-lesson-quiz-pick="1"/, "The teacher must see a lesson quiz picker");
  assert.match(quizTool, /data-lesson-quiz-choice=\{q\.id\}/, "Each own quiz must be choosable");
  assert.match(quizTool, /startLessonQuiz\(q\)/, "The live lesson must start the quiz the teacher chose");
  assert.match(quizTool, /if \(ownReady\.length > 1\) return;/, "Auto-start must wait when the teacher has more than one own quiz");
});

test("390 lesson quiz keeps Næste and the finished title paintable", () => {
  assert.match(quizTool, /data-quiz-next="1"/, "The lesson quiz Næste button must be measurable");
  assert.match(quizTool, /edu-quiz-actions/, "Quiz actions must have a dedicated layout hook");
  assert.match(css, /\.edu-lesson-live \.edu-quiz-actions[\s\S]*position:\s*sticky/, "The lesson quiz Næste actions must stay in the overlay viewport");
  assert.match(quizTool, /overlay\.scrollTop = 0/, "Starting or advancing the lesson quiz must show the question from the top of the overlay");
  assert.match(css, /\.edu-lesson-live \.edu-quiz-stage\[data-quiz-finished="1"\] h1[\s\S]*overflow:\s*visible/, "The finished 390 quiz title must not clip");
  assert.doesNotMatch(quizTool, /scrollIntoView\(\{ block: "start" \}\)/, "Finishing the lesson quiz must not scroll the title under the lesson bar");
});
