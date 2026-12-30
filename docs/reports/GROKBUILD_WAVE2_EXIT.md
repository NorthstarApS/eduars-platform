# GrokBuild Wave 2 Exit ticket — 2026-12-30

**Date:** 30 December 2026  
**Role:** Developer implementation and developer testing only  
**Branch:** `feature/grokbuild-wave2-exit`  
**Base:** `feature/grokbuild-wave2-cloud` @ `4707f2ac17b0bd9e2ed7a326c62d5bb70c91f29f`  
**Implementation:** `92b912bd3d34db9f271e705857068cf86954d9c6`  
**Worktree:** `/mnt/ai-data2/eduars/worktrees/grokbuild-wave2-exit`  
**Status:** Developer-tested. **NOT_RELEASE_READY**. This work does not raise maturity, does not mark any module level 5, and does not recommend a `develop` or `main` merge. Independent QA has not retested this branch. Developer PASS is not independent QA.

Secrets, passwords, connection strings, and `.env` values are omitted.

## Isolation

| Item | Value |
|---|---|
| Database | `eduars_dev_wave2_exit` |
| Port | `127.0.0.1:5350` (confirmed free before start) |
| Mail | `EDUARS_MAIL_TRANSPORT=local` + outbox |
| Staging env | `EDUARS_NO_STAGING_ENV=1` |
| Env file | `/home/grokbot/.eduars/wave2-exit.env`, mode 600, outside the repo |
| Users | synthetic `@example.test` |
| Node | `v20.20.2` |
| Browser | `/usr/bin/chromium-browser` via Playwright on Xvfb `:148` |
| QA baseline | `127.0.0.1:4391` remained listening; PID `2152117`, started `Tue Dec 29 15:25:49 2026`; not restarted or reused |
| Staging | inactive |
| Forbidden DBs unused | `eduars_qa_indep_20261229`, `eduars_qa_wave2_cloud_20261230` |
| Numio ports 4390/5180/4295/4297/4298 | untouched |
| Heartbeat files | `eduars-status.json`, `eduars-qa-independent.json`, `eduars-orchestration.json` not written by this worker |
| Baseline FAIL artifacts | `/mnt/ai-data2/eduars/reports/grokbuild-wave2-exit-2026-12-30/screenshots/baseline-*.png` left in place |
| Run1 / run2 artifacts | `journey-run1.json`, `journey-run2.json` and `run1-*.png` / `run2-*.png` left in place |
| Regression FAIL artifacts | first regression login FAIL and seating run2 empty-desk FAIL left in place |

Fetch was done first with `sudo -n git -c safe.directory='*'`. After fetch, `origin/feature/grokbuild-wave2-cloud` was `4707f2ac17b0bd9e2ed7a326c62d5bb70c91f29f`. The main repo `/mnt/ai-data2/eduars/repos/eduars-platform` stayed on `main` and clean.

## Baseline on the unfixed tip

Unfixed production build on `127.0.0.1:5350`. Teacher `w2exit-base-teacher-a-20261230@example.test` created class `W2EXIT-BASE-KLASSE-A` and opened Exit ticket in lesson `W2EXIT-BASE-LEKTION`, room `89BT3X`.

The lesson room already kept `activity: exit` and the prompt. Four Chromium student answers appeared on the teacher board. 1366 prompt and **Luk værktøj** were painted. 390 **Luk værktøj** was painted, and clicking it closed the overlay.

Baseline FAIL, preserved:

- 390 prompt sat below the first viewport (top **878.95**)
- 390 results measured the whole answers stage, which started at top **426** and extended below the viewport
- Reload opened standalone Exit ticket room `Q59Z4L` with **Ingen svar endnu.**
- `workspace_snapshots.state.classExit` was absent
- Cookie-0 real login also showed **Ingen svar endnu.**

Baseline screenshots inspected with the Read tool: `baseline-lesson-exit-setup-390.png`, `baseline-lesson-exit-setup-1366.png`, `baseline-teacher-exit-results-1366.png`, `baseline-teacher-exit-results-390.png`, `baseline-exit-reload-1366.png`, `baseline-exit-cookie0-1366.png`, `baseline-student-exit-390.png`, `baseline-lesson-exit-setup-390-after-close.png`.

Baseline: **26 PASS / 5 FAIL**.

## What changed

Exit ticket now follows the same classroom standard as Ordsky, Afstemning and Klassevæg.

- Lesson Exit ticket stays on the lesson room and does not open a separate exit room.
- Prompt and submitted answers persist in `workspace_snapshots.state.classExit`.
- Incomplete saved `classExit` is normalized without crashing.
- Teacher sees the actual submitted answer texts, not only a count.
- Reload and cookie-0 real login restore the saved answers from the workspace snapshot.
- Teacher B cannot see teacher A’s answers.
- 1366 lesson Exit ticket keeps the prompt beside the answers. 390 lesson first viewports paint the prompt and **Luk værktøj**. The 390 lesson exit bar sticks at top 0 so **Luk værktøj** stays clickable.
- Skriveræs was not started.
- No migration.

## Developer measurements

Final run3 teacher `w2exit-r3-teacher-a-20261230@example.test` created class `W2EXIT-R3-KLASSE-A` with six students through the UI and opened Exit ticket in lesson `W2EXIT-R3-LEKTION`, room `X29LHA`. Baseline room `89BT3X`, run1 room `FDT5XK` and run2 room `ZJ6RP6` were not reused.

| Actor | Method |
|---|---|
| Teacher A | Real Chromium UI: register/verify/login, class, lesson exit, close, reload |
| Elev 01–Elev 04 | Real Chromium `/deltag/X29LHA/` join and **Send svar** |
| Separate-profile reopen | New Chromium context, cookie count 0, real login |
| Teacher B | Real Chromium UI |

Built-in simulate buttons were not used. Database inserts were not used as the create/save flow. HTTP joins were not the finished journey.

Prompt: `W2EXIT-R3 Hvad tager du med fra timen?`

| Student | Submitted answer |
|---|---|
| Elev 01 | `W2EXIT-R3-SVAR-01 Jeg husker broekerne` |
| Elev 02 | `W2EXIT-R3-SVAR-02 Jeg husker faellesnaevner` |
| Elev 03 | `W2EXIT-R3-SVAR-03 Jeg husker tjek af evidens` |
| Elev 04 | `W2EXIT-R3-SVAR-04 Jeg husker at spoerge` |

### 390×844 lesson Exit ticket setup, before any scroll

Screenshot `run3-lesson-exit-setup-390.png` inspected with the Read tool: room `X29LHA`, overlay chrome **Exit ticket** and **Luk værktøj** painted, wrapped prompt `W2EXIT-R3 Hvad tager du med fra timen?`, empty answers, and **Luk værktøj** fully painted.

| Measurement | Value |
|---|---|
| viewport | 390×844 |
| `overlayScrollTop` | **0** |
| `windowScrollY` | **0** |
| prompt | `TEXTAREA`; top **371.11** bottom **424.61**; wrap; `overflowClippedX` false; hit `TEXTAREA`; `paintedUnclipped` true |
| **Luk værktøj** | top **296** bottom **332**; `fullyInViewport` true; `paintedUnclipped` true |
| close `elementFromPoint` | center **306.41, 314**; unclamped; hit `BUTTON` `Luk værktøj`; `hitsTarget` true |
| `isVisible()` used as proof | no |
| `intersectsViewport` used as proof | no |
| clamped hit-test used as proof | no |

Clicking **Luk værktøj** closed the overlay. Screenshot `run3-lesson-exit-setup-390-after-close.png` inspected: lesson room `X29LHA` remains, exit overlay is gone.

### Other first viewports and close path

| Check | Measured |
|---|---|
| 1366×768 setup | prompt painted; empty answers painted; **Luk værktøj** painted; center hit `BUTTON` `Luk værktøj` |
| 1366 results | prompt and all four answer cards painted; first card `paintedUnclipped` true; **Luk værktøj** painted |
| 1920×1080 results | prompt painted; four answers visible; **Luk værktøj** painted |
| 390 results | wrapped prompt, Elev 01 answer painted; **Luk værktøj** painted |
| Lesson room payload | activity `exit`, same prompt, kind `lesson`, code `X29LHA` |
| Snapshot after journey | 4 answers in `classExit` |
| Reload | standalone Exit ticket room `M5PSHS` showed the saved prompt and all four answers |
| Cookie-0 real login | same saved answers |
| Teacher B | empty Exit ticket; teacher A answers absent; B `classExit.answers` empty |

Reload recovery opened standalone Exit ticket with a new empty live room while the saved answers remained. That residual matches Ordsky, Afstemning and Klassevæg.

## FAIL artifacts and harness honesty

Baseline on the unfixed tip: **26 PASS / 5 FAIL**. Those screenshots and `evidence/journey-baseline.json` were preserved.

Developer journey run1: **38 PASS / 0 FAIL** on the first persistence/390 layout. Screenshot `run1-teacher-exit-results-1366.png` later showed the four answer cards below the 1366 first viewport because the lesson layout had been stacked. Run1 artifacts were preserved.

Developer journey run2: **38 PASS / 0 FAIL** after restoring the 1366 two-column layout. Screenshot `run2-teacher-exit-results-1366.png` still clipped the last line of the answer cards. Run2 artifacts were preserved.

Developer journey run3: **38 PASS / 0 FAIL** after shrinking the lesson illustration. Screenshot `run3-teacher-exit-results-1366.png` showed all four answer cards fully painted.

Regression run1: **11 PASS / 1 FAIL**. Failed: `reg-register-login`, because the harness login wait returned before the signed-in chrome appeared. The same run still created class `W2EXIT-REG-KLASSE-A`. Wheel after-draw measured 28 names at **14.08 px**, last row Elev 25–28 fully visible. Regression run1 artifacts were preserved.

Regression seating run2: **1 PASS / 1 FAIL**. Failed because **Gitter** created empty desks and names were not assigned. Artifact preserved.

Regression seating run3: **2 PASS / 0 FAIL**. After **Fordel efter regler**, 28 names measured visual **12.25 px**.

The 390 gates were not relaxed to `intersectsViewport`, `isVisible()`, bounding box alone, or a clamped hit-test.

## Wave 1 and earlier Wave 2 smoke

| Check | Measured |
|---|---|
| 390 wheel after draw | 28 names fully visible; min font **14.08 px**; Elev 25–28 top **745.59** bottom **773.59** |
| 390 seating names | 28 occupied names; visual **12.25 px** |
| Lesson Klassequiz / Klassevæg / Afstemning / Ordsky | overlay opened; **Luk værktøj** closed the overlay |
| Wave 1 wheel source test | no `overflow:hidden` after the after-draw marker |

## Automated checks

| Check | Result |
|---|---|
| `npm ci --include=dev` | PASS; EBADENGINE warnings for packages that want Node 22 |
| `npm run migrate` | PASS; `001`–`008` + auth tables |
| typecheck | PASS |
| npm test | 2 + 255 pass, 0 fail |
| `NODE_ENV=production npm run build` | PASS |
| build hash SHA-256 | `27d62a07fd42d91ea82d1ba6e327c2b18913a90747cef4932bcd7be3e3e89b56` |
| client entry | `/assets/index-DfraGhMb.js` |

## Residuals

- Reload recovery opens standalone Exit ticket with a new empty live room while the saved answers remain.
- Student join still shows the join chrome above the exit form.
- 390 seating first viewport is still a spatial slice and requires pan. Names measured 12.25 px visual.
- 390 lesson results still require overlay scroll to read Elev 03 and Elev 04.
- Skriveræs remains later Wave 2 work.
- Independent QA has not retested this branch. Product remains **NOT_RELEASE_READY**. No module at maturity 5. No `develop` or `main` merge.
