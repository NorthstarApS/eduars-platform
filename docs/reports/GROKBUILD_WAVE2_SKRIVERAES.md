# GrokBuild Wave 2 Skriveræs — 2026-12-30

**Date:** 30 December 2026  
**Role:** Developer implementation and developer testing only  
**Branch:** `feature/grokbuild-wave2-skriveraes`  
**Base:** `feature/grokbuild-wave2-exit` @ `7cfe267136c6691a28d2558c44973508d84dd9c6`  
**Implementation:** `381171f15c7f8f2d3a8e2b6bdf73efdc7767131b`  
**Docs:** recorded after this report is committed  
**Worktree:** `/mnt/ai-data2/eduars/worktrees/grokbuild-wave2-skriveraes`  
**Status:** Developer-tested. **NOT_RELEASE_READY**. This work does not raise maturity, does not mark any module level 5, and does not recommend a `develop` or `main` merge. Independent QA has not retested this branch. Developer PASS is not independent QA.

Secrets, passwords, connection strings, and `.env` values are omitted.

## Isolation

| Item | Value |
|---|---|
| Database | `eduars_dev_wave2_skriveraes` |
| Port | `127.0.0.1:5353` (confirmed free before start) |
| Mail | `EDUARS_MAIL_TRANSPORT=local` + outbox |
| Staging env | `EDUARS_NO_STAGING_ENV=1` |
| Env file | `/home/grokbot/.eduars/wave2-skriveraes.env`, mode 600, outside the repo |
| Users | synthetic `@example.test` |
| Node | `v20.20.2` |
| Browser | `/usr/bin/chromium-browser` via Playwright on Xvfb `:153` |
| QA baseline | `127.0.0.1:4391` remained listening; PID `2152117`; not restarted or reused |
| Staging | inactive |
| Forbidden DBs unused | `eduars_qa_indep_20261229`, `eduars_qa_wave2_exit_20261230` |
| Numio ports 4390/5180/4295/4297/4298 | untouched |
| Heartbeat files | `eduars-status.json`, `eduars-qa-independent.json`, `eduars-orchestration.json` not written by this worker |
| Baseline FAIL artifacts | `/mnt/ai-data2/eduars/reports/grokbuild-wave2-skriveraes-2026-12-30/screenshots/baseline-*.png` left in place |
| Run1 artifacts | `journey-run1.json` and `run1-*.png` left in place |
| Regression FAIL artifacts | first regression login FAIL left in place |

Fetch was done first with `sudo -n git -c safe.directory='*'`. After fetch, `origin/feature/grokbuild-wave2-exit` was `7cfe267136c6691a28d2558c44973508d84dd9c6`. The main repo `/mnt/ai-data2/eduars/repos/eduars-platform` stayed on `main` and clean.

## Baseline on the unfixed tip

Unfixed production build on `127.0.0.1:5353`. Teacher `w2skriv-base-teacher-a-20261230@example.test` created class `W2SKRIV-BASE-KLASSE-A` and opened Skriveræs in lesson `W2SKRIV-BASE-LEKTION`, room `B4VXGE`.

The lesson room kept `activity: typing`, but the payload had no passage `text`. Students still joined in Chromium and typed. Live progress events on `B4VXGE` contained the four unique texts. 1366 **Luk værktøj** was painted. 390 **Luk værktøj** was painted, and clicking it closed the overlay.

Baseline FAIL, preserved:

- Lesson payload was `{ title, className, activity: "typing" }` with no passage text. Students saw the fallback passage `Ænderne sover under broen...`
- 390 **Start turen** sat at top **1280.24** and the passage select at top **1130.24**, both below the 844 first viewport
- Clicking **Klasseræs** opened a separate typing room `VYYGB6`. The teacher board then showed **Elever i rummet (0)**
- Teacher did not see the actual submitted texts
- 1366 writing cards were absent
- Reload opened standalone Skriveræs with no saved student writing
- `workspace_snapshots.state.classSprint` was absent
- Cookie-0 real login also showed no saved writing

Baseline screenshots inspected with the Read tool: `baseline-lesson-skriv-setup-390.png`, `baseline-lesson-skriv-setup-1366.png`, `baseline-lesson-skriv-race-1366.png`, `baseline-teacher-skriv-results-1366.png`, `baseline-teacher-skriv-results-390.png`, `baseline-skriv-reload-1366.png`, `baseline-skriv-cookie0-1366.png`, `baseline-student-skriv-390.png`, `baseline-lesson-skriv-setup-390-after-close.png`.

Baseline: **24 PASS / 8 FAIL**.

## What changed

Skriveræs now follows the same classroom standard as Exit ticket, Ordsky, Afstemning and Klassevæg.

- Lesson Skriveræs stays on the lesson room and does not open a separate typing room.
- LessonLive no longer overwrites the typing passage payload.
- Passage and submitted writing persist in `workspace_snapshots.state.classSprint`.
- Incomplete saved `classSprint` is normalized without crashing.
- Teacher sees the actual submitted texts, not only a count or percentage.
- Reload and cookie-0 real login restore the saved writing from the workspace snapshot.
- Teacher B cannot see teacher A’s writing.
- 1366 lesson Skriveræs keeps setup beside the writing cards. 390 lesson first viewports paint **Start turen** and **Luk værktøj**. The 390 lesson typing bar sticks at top 0 so **Luk værktøj** stays clickable.
- No migration.

## Developer measurements

Final run1 teacher `w2skriv-r1-teacher-a-20261230@example.test` created class `W2SKRIV-R1-KLASSE-A` with six students through the UI and opened Skriveræs in lesson `W2SKRIV-R1-LEKTION`, room `9XR4MM`. Baseline room `B4VXGE` and separate baseline race room `VYYGB6` were not reused.

| Actor | Method |
|---|---|
| Teacher A | Real Chromium UI: register/verify/login, class, lesson Skriveræs, close, reload |
| Elev 01–Elev 04 | Real Chromium `/deltag/9XR4MM/` join and typing |
| Separate-profile reopen | New Chromium context, cookie count 0, real login |
| Teacher B | Real Chromium UI |

Built-in simulate buttons were not used. Database inserts were not used as the create/save flow. HTTP joins were not the finished journey.

| Student | Submitted writing |
|---|---|
| Elev 01 | `W2SKRIV-R1-TEKST-01 Broen over aaen` |
| Elev 02 | `W2SKRIV-R1-TEKST-02 Roedgroed med floede` |
| Elev 03 | `W2SKRIV-R1-TEKST-03 Morgenskov og spaette` |
| Elev 04 | `W2SKRIV-R1-TEKST-04 Vaerkstedet og hoevlen` |

### 390×844 lesson Skriveræs setup, before any scroll

Screenshot `run1-lesson-skriv-setup-390.png` inspected with the Read tool: room `9XR4MM`, overlay chrome **Skriveræs** and **Luk værktøj** painted, passage **Morgenskov**, **Start turen**, and empty writings painted.

| Measurement | Value |
|---|---|
| viewport | 390×844 |
| `overlayScrollTop` | **0** |
| `windowScrollY` | **0** |
| **Start turen** | `BUTTON`; top **491.22** bottom **535.22**; `overflowClippedX` false; hit `BUTTON`; `paintedUnclipped` true |
| passage | `SELECT` **Morgenskov**; top **443.22** bottom **491.22**; `paintedUnclipped` true |
| **Luk værktøj** | top **296** bottom **332**; `fullyInViewport` true; `paintedUnclipped` true |
| close `elementFromPoint` | center **306.41, 314**; unclamped; hit `BUTTON` `Luk værktøj`; `hitsTarget` true |
| `isVisible()` used as proof | no |
| `intersectsViewport` used as proof | no |
| clamped hit-test used as proof | no |

Clicking **Luk værktøj** closed the overlay. Screenshot `run1-lesson-skriv-setup-390-after-close.png` inspected: lesson room `9XR4MM` remains, Skriveræs overlay is gone.

### Other first viewports and close path

| Check | Measured |
|---|---|
| 1366×768 setup | **Start turen** painted; passage painted; empty writings painted; **Luk værktøj** painted; center hit `BUTTON` `Luk værktøj` |
| 1366 results | four writing cards painted; last lines `aaen` / `floede` / `spaette` / `hoevlen` readable; **Luk værktøj** painted |
| 1920×1080 results | four writings visible; **Luk værktøj** painted |
| 390 results | **Start turen** and **Luk værktøj** painted; Elev 01 writing painted; Elev 02 starts in the first viewport |
| Lesson room payload | activity `typing`, passage `Morgenskov`, kind `lesson`, code `9XR4MM` |
| Snapshot after journey | 4 writings in `classSprint` |
| Reload | standalone Skriveræs showed the four saved writings |
| Cookie-0 real login | same saved writings |
| Teacher B | **Ingen tekster endnu.**; teacher A writings absent; B `classSprint.writings` empty |
| Incomplete `classSprint` | teacher B snapshot written as `{ writings: "bad", text: 12 }`; Skriveræs still rendered with **Ingen tekster endnu.** |

Reload recovery opened standalone Skriveræs while the saved writings remained. That residual matches Exit ticket, Ordsky, Afstemning and Klassevæg.

## FAIL artifacts and harness honesty

Baseline on the unfixed tip: **24 PASS / 8 FAIL**. Those screenshots and `evidence/journey-baseline.json` were preserved.

Developer journey run1: **32 PASS / 0 FAIL**. Screenshot `run1-teacher-skriv-results-1366.png` was inspected with the Read tool and showed all four writing cards fully painted.

Regression run1: **13 PASS / 1 FAIL**. Failed: `reg-register-login`, because the harness login wait returned before the signed-in chrome appeared. The same run still created class `W2SKRIV-REG-KLASSE-A`. Wheel after-draw measured 28 names at **14.08 px**, last row Elev 25–28 fully visible. Seating after **Fordel efter regler** measured 28 named desks at visual **12.25 px**. Regression run1 artifacts were preserved.

The 390 gates were not relaxed to `intersectsViewport`, `isVisible()`, bounding box alone, or a clamped hit-test.

## Wave 1 and earlier Wave 2 smoke

| Check | Measured |
|---|---|
| 390 wheel after draw | 28 names fully visible; min font **14.08 px**; Elev 25–28 top **745.59** bottom **773.59** |
| 390 seating names | 28 occupied names; visual **12.25 px** |
| Lesson Klassequiz / Klassevæg / Afstemning / Ordsky / Exit ticket | overlay opened; **Luk værktøj** closed the overlay |
| Wave 1 wheel source test | no `overflow:hidden` after the after-draw marker |

## Automated checks

| Check | Result |
|---|---|
| `npm ci` | PASS; EBADENGINE warnings for packages that want Node 22 |
| `npm run migrate` | PASS; `001`–`008` + auth tables |
| typecheck | PASS |
| npm test | 259 pass, 0 fail |
| production build | PASS |
| build hash SHA-256 | `113bbd83b870ee7768de3a4bca36aa58696433000f0a9eab7d542cb169228772` |
| client entry | `/assets/index-CyqDuiSO.js` |
| GitHub CI on tip | recorded after the docs tip is pushed |

## Residuals

- Reload recovery opens standalone Skriveræs while the saved writings remain. The live lesson room is not restored on that standalone page.
- Student join still shows the join chrome above the typing form.
- 390 seating first viewport is still a spatial slice and requires pan. Names measured 12.25 px visual.
- 390 lesson results still require overlay scroll to read Elev 03 and Elev 04.
- Independent QA has not retested this branch. Product remains **NOT_RELEASE_READY**. No module at maturity 5. No `develop` or `main` merge.
