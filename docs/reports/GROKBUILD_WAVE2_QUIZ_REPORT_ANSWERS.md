# GrokBuild Wave 2 Quiz report answers — 2026-12-30

**Date:** 30 December 2026  
**Role:** Developer implementation and developer testing only  
**Branch:** `fix/grokbuild-wave2-quiz-report-answers`  
**Base:** `feature/grokbuild-wave2-skriveraes` @ `486f2a925f5f423c33d8cdf8d7fe3112d5deca2d`  
**Worktree:** `/mnt/ai-data2/eduars/worktrees/fix-grokbuild-wave2-quiz-report-answers`  
**Status:** Developer-tested. **NOT_RELEASE_READY**. This work does not raise maturity, does not mark any module level 5, and does not recommend a `develop` or `main` merge. Independent QA has not retested this branch. Developer PASS is not independent QA.

Secrets, passwords, connection strings, and `.env` values are omitted.

## Isolation

| Item | Value |
|---|---|
| Database | `eduars_dev_wave2_quiz_report_answers` |
| Port | `127.0.0.1:5356` (confirmed free before start) |
| Mail | `EDUARS_MAIL_TRANSPORT=local` + outbox |
| Staging env | `EDUARS_NO_STAGING_ENV=1` |
| Env file | `/home/grokbot/.eduars/wave2-quiz-report-answers.env`, mode 600, outside the repo |
| Users | synthetic `@example.test` |
| Node | `v20.20.2` |
| Browser | `/usr/bin/chromium-browser` via Playwright on Xvfb `:156` |
| QA baseline | `127.0.0.1:4391` remained listening; PID `2152117`; not restarted or reused |
| Staging | not used |
| Numio ports 4390/5180/4295/4297/4298 | untouched |
| Heartbeat files | `eduars-status.json`, `eduars-qa-independent.json`, `eduars-orchestration.json` not written by this worker |
| Baseline FAIL artifacts | `/mnt/ai-data2/eduars/reports/grokbuild-wave2-quiz-report-answers-2026-12-30/screenshots/baseline-*.png` left in place |
| npm test FAIL artifacts | `logs/npm-test-after.log` and `logs/npm-test-after-i18n.log` left in place |
| Regression login FAIL | `journey-regression.json` and `logs/regression-run.log` left in place |

Fetch was done first with `sudo -n git -c safe.directory='*'`. After fetch, `origin/feature/grokbuild-wave2-skriveraes` was `486f2a925f5f423c33d8cdf8d7fe3112d5deca2d`. The main repo `/mnt/ai-data2/eduars/repos/eduars-platform` stayed on `main`.

## Baseline on the unfixed tip

Unfixed production build on `127.0.0.1:5356`. Teacher `w2qra-base-teacher-a-20261230@example.test` created class `W2QRA-BASE-KLASSE-A` and two quizzes through the UI. Lesson `W2QRA-BASE-LEKTION-1366`, room `Y3TFYH`, showed the picker and played `W2QRA-BASE-SECOND`. Four Chromium students joined and submitted actual answers. Last **Næste** saved `rep_47S5GU9B`.

Baseline FAIL, preserved:

- Snapshot report keys were only `id`, `title`, `quizId`, `playedAt`, `answerCount`, `questionCount`
- Finished panel showed `2 spørgsmål · 8 svar` and no student answers
- Reload, 390 reports, and cookie-0 real login also showed only the count line
- Live answers existed: Elev 01–03 chose `8` on Q1, Elev 04 chose `6`; Q2 Elev 01/02/04 chose `10`, Elev 03 chose `8`

Baseline screenshots inspected with the Read tool: `baseline-after-last-naeste-1366.png`, `baseline-reports-reload-1366.png`, `baseline-reports-390.png`, `baseline-new-profile-reports-1440.png`.

Baseline: **39 PASS / 8 FAIL**.

## What changed

Quiz reports now store the actual selected answers in `workspace_snapshots.state.quizReports`.

- Last **Næste** collects each student's latest live answer, the selected option text, and whether it was correct.
- The finished lesson panel and the Rapporter list show those answers, not only `answerCount`.
- Reload and cookie-0 real login restore the saved answers from the workspace snapshot.
- Incomplete saved `quizReports` are normalized without crashing.
- An incomplete save is rejected and does not overwrite previously saved answers.
- No migration. `workspace_snapshots.state` remains authoritative.

## Developer measurements

Final run1 teacher `w2qra-r1-teacher-a-20261230@example.test` created class `W2QRA-R1-KLASSE-A` and two quizzes through the UI. Lesson `W2QRA-R1-LEKTION-1366`, room `47RZBA`, showed the picker and played `W2QRA-R1-SECOND`. Baseline room `Y3TFYH` was not reused.

| Actor | Method |
|---|---|
| Teacher A | Real Chromium UI: register/verify/login, class, two quizzes, picker, chosen second quiz, **Næste**, reload |
| Elev 01–Elev 04 | Real Chromium `/deltag/<kode>/` join and answer |
| Separate-profile reopen | New Chromium context, cookie count 0, real login |
| Teacher B | Real Chromium UI |

HTTP joins alone were not treated as a finished quiz. Skipping **Næste** was not used.

| Check | Measured |
|---|---|
| Lesson started quiz | `W2QRA-R1-SECOND` |
| Chromium students | **4** |
| Unique student-question answers | **8** |
| Report after last **Næste** | `rep_8CBWARXR`, `answerCount` **8**, `answers.length` **8** |
| Q1 saved answers | Elev 01–03 `8` Rigtigt; Elev 04 `6` Forkert |
| Q2 saved answers | Elev 01/02/04 `10` Rigtigt; Elev 03 `8` Forkert |
| Reload | same answers |
| Separate profile, cookie count 0, real login | same answers |
| Teacher B | reports `[]`; A titles and answers absent |
| Incomplete `quizReports` load | page rendered; no crash |
| Incomplete save | HTTP 400 `invalid-workspace-payload`; revision stayed 19; 8 answers preserved |
| 1366 / 390 saved answers | reachable after recorded scroll; hit-test on visible answer rows hit `LI` |
| 390 wheel after draw | Elev 25–28 fully visible at **14.08** px |
| 390 seating names | min visual **12.25** px |

390 lesson `W2QRA-R1-LEKTION-390`, room `7HJ8MV`, also stored 8 actual answers.

## FAIL artifacts and harness honesty

The first `npm test` after the code change failed `german swedish and norwegian are not complete translations` because the new quiz strings were missing from those packs. After adding the strings, Swedish and Norwegian `savedAnswers` still matched the Danish text, so coverage counted them as fallback. Both FAIL logs were preserved. Final `npm test`: **2 + 264** passed.

Regression run1 scored `reg-register-login` **FAIL** after a 15 s signed-in wait. The teacher account was created and verified, class `W2QRA-REG-KLASSE-A` existed, and the later Wave 1 / overlay checks ran. The FAIL JSON/log were preserved. A later login retest found the same teacher signed in with the class present.

Saved reports still sit below the first viewport on 1366 and 390. They remain reachable by scroll. First-viewport proof of the saved answers was not obtained.

## Developer checks

| Check | Result |
|---|---|
| `npm run typecheck` | PASS |
| `npm test` | **2 + 264** passed, 0 failed |
| `NODE_ENV=production npm run build` | PASS |
| Browser journey run1 | **47/47** |
| Incomplete payload | no crash; previous answers preserved |
| Wave 1 / overlay regression | wheel, seating, Wall/Poll/Ordsky/Exit/Skriveræs overlays PASS; first login FAIL preserved |

Evidence: `/mnt/ai-data2/eduars/reports/grokbuild-wave2-quiz-report-answers-2026-12-30/`

## Residuals

- Independent QA has not retested this branch.
- No module is maturity 5. Product remains **NOT_RELEASE_READY**.
- Saved reports still sit below the first viewport on 1366 and 390. They remain reachable by scroll.
- On 1366 the lesson quiz picker can show the first quiz card in the first viewport; the second card is reachable by scroll.
- Older reports saved before this change still have only `answerCount`.
- Continuous `develop` / `main` were not updated.

## GitHub CI

CI is recorded after the branch is pushed. This CI note is documentation only. It does not change product code and is not independent QA.
