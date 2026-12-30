# GrokBuild Wave 2 Quiz reports viewport — 2026-12-30

**Date:** 30 December 2026  
**Role:** Developer implementation and developer testing only  
**Branch:** `fix/grokbuild-wave2-quiz-reports-viewport`  
**Base:** `fix/grokbuild-wave2-quiz-report-answers` @ `0eb2be9b5fd0144cb3992b3dc426b621f2097796`  
**Implementation:** `11da2d80d9f2fb29337caef2c4cefcab31f6a705`  
**Worktree:** `/mnt/ai-data2/eduars/worktrees/fix-grokbuild-wave2-quiz-reports-viewport`  
**Status:** Developer-tested. **NOT_RELEASE_READY**. This work does not raise maturity, does not mark any module level 5, and does not recommend a `develop` or `main` merge. Independent QA has not retested this branch. Developer PASS is not independent QA.

Secrets, passwords, connection strings, and `.env` values are omitted.

## Isolation

| Item | Value |
|---|---|
| Database | `eduars_dev_wave2_quiz_reports_viewport` |
| Port | `127.0.0.1:5359` (confirmed free before start) |
| Mail | `EDUARS_MAIL_TRANSPORT=local` + outbox |
| Staging env | `EDUARS_NO_STAGING_ENV=1` |
| Env file | `/home/grokbot/.eduars/wave2-quiz-reports-viewport.env`, mode 600, outside the repo |
| Users | synthetic `@example.test` |
| Node | `v20.20.2` |
| Browser | `/usr/bin/chromium-browser` via Playwright on Xvfb `:158` |
| Production build hash | `339f55a7fcdb06aadde6e931dc0b62635de79e7f9ede6ae431bce7ffe99a2e99` |
| Client entry | `/assets/index-DqnAZw-6.js` |
| QA baseline | `127.0.0.1:4391` remained listening; `/api/health` 200; not restarted or reused |
| Staging | not used |
| Numio ports 4390/5180/4295/4297/4298 | untouched |
| Heartbeat files | `eduars-status.json`, `eduars-qa-independent.json`, `eduars-orchestration.json` not written by this worker |
| Baseline FAIL artifacts | `/mnt/ai-data2/eduars/reports/grokbuild-wave2-quiz-reports-viewport-2026-12-30/screenshots/baseline-*.png` left in place |
| Regression login FAIL | `journey-regression.json` and `logs/regression-run.log` left in place |

Fetch was done first with `sudo -n git -c safe.directory='*'`. After fetch, `origin/fix/grokbuild-wave2-quiz-report-answers` was `0eb2be9b5fd0144cb3992b3dc426b621f2097796`. The main repo `/mnt/ai-data2/eduars/repos/eduars-platform` stayed on `main`.

## Investigation before the change

On the lineage tip, saved quiz reports already stored actual student answers in `workspace_snapshots.state.quizReports`. The Klassequiz page order was banner, **Mine quizzer**, **Klar til at spille**, then **Rapporter**. After a teacher created two own quizzes, reload of `/da-dk/klasse/klassequiz/` painted the banner and own quizzes in the first viewport. Templates and the saved answers sat below the fold.

## Baseline on the unfixed tip

Unfixed production build on `127.0.0.1:5359`. Teacher `w2qrv-base-teacher-a-20261230@example.test` created class `W2QRV-BASE-KLASSE-A` and two quizzes through the UI. Lesson `W2QRV-BASE-LEKTION-1366`, room `VQJD83`, showed the picker and played `W2QRV-BASE-SECOND`. Four Chromium students joined and submitted actual answers. Last **Næste** saved `rep_T49NEDD3`.

Baseline FAIL, preserved:

- Reload 1366 first viewport: **Rapporter** top `1327.77`, viewport 768
- Reload 390 first viewport: **Rapporter** top `2034.27`, viewport 844
- Separate-profile 1366 login restored the answers in the DOM, with **Rapporter** still below the first viewport

Baseline: **32 PASS / 3 FAIL**.

## What changed

When a saved quiz report exists, Klassequiz now paints **Rapporter** immediately after the banner. Saved Q1 answers appear before own quizzes and templates. Own quizzes remain reachable with **Spil** and **Rediger**. The saved answer payload is unchanged. `workspace_snapshots.state` remains authoritative.

## Developer measurements

Run1 teacher `w2qrv-r1-teacher-a-20261230@example.test` created class `W2QRV-R1-KLASSE-A` and two quizzes through the UI. Lesson room `B27PUR` showed the picker and played `W2QRV-R1-SECOND`. Four Chromium students submitted actual answers. Last **Næste** saved `rep_VNCPQSUV` with 8 answers.

| Check | Measured |
|---|---|
| Reload 1366 first viewport | **Rapporter** top `263.84`; Q1 answers painted; unclamped hit-test PASS |
| Reload 390 first viewport | **Rapporter** top `353.33`; Q1 answers painted; unclamped hit-test PASS |
| Separate profile, cookie count 0, real login | same answers; 1366 first viewport PASS |
| Teacher B | reports `[]`; A answers absent |
| Incomplete save | HTTP 400; 8 answers preserved |
| 390 wheel after draw | Elev 25–28 fully visible at **14.08** px |
| 390 seating names | min visual **12.25** px |

Playwright `isVisible()` was not used as first-viewport proof. Bounding-box-in-viewport was not treated as unclipped-title proof.

## FAIL artifacts and harness honesty

Regression run1 scored `reg-register-login` **FAIL**. The FAIL JSON/log were preserved. A later login retest found the same teacher signed in with class `W2QRV-REG-KLASSE-A` present.

## Developer checks

| Check | Result |
|---|---|
| `npm run typecheck` | PASS |
| `npm test` | **2 + 267** passed, 0 failed |
| `NODE_ENV=production npm run build` | PASS |
| Browser journey run1 | **52/52** |

Evidence: `/mnt/ai-data2/eduars/reports/grokbuild-wave2-quiz-reports-viewport-2026-12-30/`

## Residuals

- Independent QA has not retested this branch.
- No module is maturity 5. Product remains **NOT_RELEASE_READY**.
- Lesson quiz picker cards can still sit below the first viewport.
- 390 seating first viewport remains a spatial slice of the floor.
- Continuous `develop` / `main` were not updated.

## GitHub CI

Public GitHub CI on `466090a85c79bbbee2146fb950d7492812ad598b`: **PASS**  
https://github.com/NorthstarApS/eduars-platform/actions/runs/52785546853

This CI note is documentation only. It does not change product code and is not independent QA.
