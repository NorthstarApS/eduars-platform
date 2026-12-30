# GrokBuild Wave 2 Klassevæg — 2026-12-30

**Date:** 30 December 2026  
**Role:** Developer implementation and developer testing only  
**Branch:** `feature/grokbuild-wave2-wall`  
**Base:** `fix/grokbuild-wave2-quiz-residuals` @ `ebd49a789313223429726ac358c5e8b78971f5f8`  
**Worktree:** `/mnt/ai-data2/eduars/worktrees/grokbuild-wave2-wall`  
**Status:** Developer-tested. **NOT_RELEASE_READY**. This work does not raise maturity, does not mark any module level 5, and does not recommend a `develop` or `main` merge. Independent QA has not retested this branch. Developer PASS is not independent QA.

Secrets, passwords, connection strings, and `.env` values are omitted.

## Isolation

| Item | Value |
|---|---|
| Database | `eduars_dev_wave2_wall` |
| Port | `127.0.0.1:5339` (confirmed free before start) |
| Mail | `EDUARS_MAIL_TRANSPORT=local` + outbox |
| Staging env | `EDUARS_NO_STAGING_ENV=1` |
| Env file | `/home/grokbot/.eduars/wave2-wall.env`, mode 600, outside the repo |
| Users | synthetic `@example.test` |
| Node | `v20.20.2` |
| Browser | `/usr/bin/chromium-browser` via Playwright on Xvfb `:139` |
| QA baseline | `127.0.0.1:4391` remained listening, `/api/health` 200; pid `2152117` started `2026-12-29T15:25:49Z`; not restarted or reused |
| Staging | inactive |
| develop | `04ff730833cd24611d1c8087bc0447796108a236` |
| main | `eac36a8c69e26df6e2e73c0d6bcaa6884e92c153` |
| Numio ports 4390/5180/4295/4297/4298 | untouched |
| Heartbeat files | `eduars-status.json`, `eduars-qa-independent.json`, `eduars-orchestration.json` not overwritten |

Fetch was done first with `sudo -n git -c safe.directory='*'`. After fetch, `origin/fix/grokbuild-wave2-quiz-residuals` was `ebd49a789313223429726ac358c5e8b78971f5f8`.

## What changed

Klassevæg now keeps pending, approved, and rejected/hidden notes in `workspace_snapshots.state`. Incoming live notes append by id against all three lists, so a later student note is not dropped when the teacher moderates another note. Reload no longer re-ingests approved or rejected notes as pending.

The teacher can approve, reject, or hide a note. The lesson room payload publishes only approved notes. Students see that moderated wall. Hidden and rejected notes stay off the student view. Student live poll/join/event responses omit pending note events.

The lesson overlay no longer keeps the 560px empty wall stage. Overlay scroll resets when the lesson wall opens or moderation changes. Pending notes sit above the compose form. Note text wraps instead of clipping. On a narrow viewport the wall sits above the setup panel, and classroom mode no longer clips moderation into a 140px strip.

Afstemning, Ordsky, Exit ticket, and Skriveræs were not changed.

## Developer measurements

Fresh run2 teacher `w2wall-r2-teacher-a-20261230@example.test` created class `W2WALL-KLASSE-A` with six students through the UI and opened Klassevæg in lesson `W2WALL-LEKTION-1366`, room `UY7XC4`.

| Actor | Method |
|---|---|
| Teacher A | Real Chromium UI: register/verify/login, class, lesson wall, moderation, reload |
| Elev 01–Elev 04 | Real Chromium `/deltag/<kode>/` join and **Send til læreren** |
| Elev 05–Elev 06 | HTTP join **and** HTTP note post |
| Separate-profile reopen | New Chromium context, cookie count 0, real login |
| Teacher B | Real Chromium UI |

Built-in simulate buttons were not used. Database inserts were not used as notes.

| Check | Measured |
|---|---|
| Student notes posted | **6** (`W2WALL-NOTE-01` … `W2WALL-NOTE-06`) |
| Last note after moderating note 01 | `W2WALL-NOTE-06` remained pending with notes 02–05 |
| Approved and kept visible | `01`, `03`, `04`, `06` |
| Hidden | `W2WALL-NOTE-02` |
| Rejected | `W2WALL-NOTE-05` |
| Student view | saw `01/03/04/06`; did not see `02` or `05` |
| Student poll note events | **0**; teacher poll note events **6** |
| Snapshot after journey | approved 5 including later `W2WALL-390-NOTE`; rejected 2; pending 0 |
| Reload | same approved notes; rejected `02` and `05` stayed rejected |
| Separate profile, cookie count 0, real login | same wall notes |
| Teacher B | wall approved/rejected/pending empty; A note texts absent |
| 1366 wall `getBoundingClientRect` | stage top **325.64**, bottom **716.91**, overlayScrollTop **0**, windowScrollY **0**; `elementFromPoint` hit the wall `SECTION` |
| 1366 approved note text | all four fully in viewport; first-line hit true; not clipped |
| 1366 **Skjul** | top **613.91**, bottom **659.74**, height **45.83**; hit `BUTTON` |
| 390 wall | overlayScrollTop **0**; stage top **426** intersects viewport; `W2WALL-NOTE-01` top **449** bottom **545**; **Skjul** top **601** bottom **645** hit `BUTTON` |

390 lesson `W2WALL-LEKTION-390` resumed room `UY7XC4` instead of opening a new code. Elev 01 posted `W2WALL-390-NOTE` through the student UI. That later note sat below the 390 first viewport and remained reachable by scroll.

## FAIL artifacts and harness honesty

Run1 on the first implementation build: **41 PASS / 1 FAIL**. Failed: `A-1366-wall-first-viewport`, because overlayScrollTop was **139** and the approved note tops were clipped under the overlay. Run1 JSON, log, screenshots, and `evidence/journey-run1.mjs` were preserved.

The 1366 pending screenshot from run1 also showed the empty wall and compose form, with pending notes below the first viewport. After run1 the product lowered the lesson wall stage, moved pending notes above compose, and reset overlay scroll. Run2 used that rebuilt product. The harness then required overlay scroll 0 and a first-line hit-test on 1366 note text. Run1 FAIL artifacts were not overwritten.

## Developer checks

| Check | Result |
|---|---|
| `npm run typecheck` | PASS |
| `npm test` | PASS, **2 + 241** |
| `NODE_ENV=production npm run build` | PASS |
| Production build used for run2 | `0c9dc53ecbcce07718256ee8dad0c1dd31ccfcac35f7cf6ec5fa622c609e3af3` |
| Client entry | `/assets/index-BRMQw05H.js` |
| Browser journey run2 | **42/42** developer checks |

The first `npm test` before migrate failed because the isolated database had no schema. That log is kept as `logs/npm-test-before-migrate.log`. After migrate, tests passed.

Evidence: `/mnt/ai-data2/eduars/reports/grokbuild-wave2-wall-2026-12-30/`

## Residuals

- Independent QA has not retested this branch.
- No module is maturity 5. Product remains **NOT_RELEASE_READY**.
- At 1366, five pending notes do not all fit in the first viewport; the first pending note and **Godkend** were visible, later pending notes need aside scroll.
- At 390, later approved notes sit below the first viewport and remain reachable by scroll. Pending **Godkend**/**Afvis** sit below the wall on 390.
- Restarting a 390 lesson after the 1366 lesson resumed room `UY7XC4`.
- Reload and separate-profile recovery opened standalone Klassevæg, which starts a new empty live room while the saved notes remain.
- Student join still shows **Venter på læreren…** above the wall compose form.
- Poll, word cloud, exit ticket, and skriveræs remain later Wave 2 work.
- Staging remains inactive.

## GitHub CI

Public GitHub CI on `0276f1803f2f63c62ce8370e283e40cc56626a95`: **PASS**  
https://github.com/NorthstarApS/eduars-platform/actions/runs/52681649736

This CI note is documentation only. It does not change product code and is not independent QA.
