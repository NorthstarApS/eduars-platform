import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const quizTool = readFileSync("src/components/tools/QuizTool.tsx", "utf8");
const css = readFileSync("src/styles/classroom.css", "utf8");
const storage = readFileSync("src/lib/classroom/storage.ts", "utf8");

test("saved quiz reports are painted before own quizzes and templates", () => {
  assert.match(quizTool, /const reportsFirst = reports\.length > 0/, "A saved report must change the Klassequiz page order");
  assert.match(quizTool, /\{reportsFirst \? reportsSection : null\}/, "Saved reports must render immediately after the banner");
  assert.match(quizTool, /data-quiz-reports="1"/, "The reports section must be identifiable");
  assert.match(quizTool, /data-quiz-page-has-reports=\{reportsFirst \? "1" : "0"\}/, "The page must mark when saved reports are present");
  const reportsAt = quizTool.indexOf("{reportsFirst ? reportsSection : null}");
  const mineAt = quizTool.indexOf("<h2>{t.quiz.mine}</h2>");
  const readyAt = quizTool.indexOf("<h2>{t.quiz.ready}</h2>");
  assert.ok(reportsAt > 0 && mineAt > reportsAt, "Rapporter must come before Mine quizzer when a saved report exists");
  assert.ok(readyAt > mineAt, "Templates must stay after the teacher's own quizzes");
});

test("teachers can still create, play, and edit their own quizzes after reports move up", () => {
  assert.match(quizTool, /t\.quiz\.newQuiz/, "Ny quiz must stay on the Klassequiz page");
  assert.match(quizTool, /t\.quiz\.mine/, "Own quizzes must stay reachable");
  assert.match(quizTool, /t\.quiz\.play/, "Play must stay available");
  assert.match(quizTool, /t\.quiz\.edit/, "Edit must stay available");
  assert.match(quizTool, /mine\.map\(\(q\) =>/, "Own quiz cards must still be rendered");
});

test("saved report answers stay readable in a compact first-viewport layout", () => {
  assert.match(css, /\.edu-quiz-page-has-reports \.edu-quiz-banner[\s\S]*min-height:\s*0/, "The reports page banner must not keep the tall empty height");
  assert.match(css, /\.edu-quiz-saved-answers li[\s\S]*font-size:\s*1rem/, "Saved answers must stay readable");
  assert.match(css, /@media \(max-width: 700px\)[\s\S]*\.edu-quiz-page-has-reports \.edu-quiz-banner/, "390 layout must compact the banner so Q1 answers can paint");
  assert.match(quizTool, /data-quiz-report-answer="1"/, "Each saved student answer must still be rendered");
  assert.match(quizTool, /collectQuizReportAnswers/, "The saved answer payload must stay collected from live answers");
  assert.match(storage, /quizReports: normalizeQuizReports\(parsed\.quizReports\)/, "Reload must restore saved quiz answers from the workspace snapshot");
});
