# GrokBuild Wave 2 Afstemning — 2026-12-30

**Date:** 30 December 2026  
**Role:** Developer implementation and developer testing only  
**Branch:** `feature/grokbuild-wave2-poll`  
**Base:** `feature/grokbuild-wave2-wall` @ `f694cb1e2b0bc37b77a01fdd9ebed46c8fd25a7b`  
**Implementation:** `120d50905767b5f9b1db85bf1a4ab225b6be7df1`  
**Docs tip before CI note:** `a5233e1452a1ef2d66192e868f35d54cfb96ea1a`  
**Worktree:** `/mnt/ai-data2/eduars/worktrees/grokbuild-wave2-poll`  
**Status:** Developer-tested. **NOT_RELEASE_READY**. This work does not raise maturity, does not mark any module level 5, and does not recommend a `develop` or `main` merge. Independent QA has not retested this branch. Developer PASS is not independent QA.

Secrets, passwords, connection strings, and `.env` values are omitted.

## Isolation

| Item | Value |
|---|---|
| Database | `eduars_dev_wave2_poll` |
| Port | `127.0.0.1:5341` (confirmed free before start) |
| Mail | `EDUARS_MAIL_TRANSPORT=local` + outbox |
| Staging env | `EDUARS_NO_STAGING_ENV=1` |
| Env file | `/home/grokbot/.eduars/wave2-poll.env`, mode 600, outside the repo |
| Users | synthetic `@example.test` |
| Node | `v20.20.2` |
| Browser | `/usr/bin/chromium-browser` via Playwright on Xvfb `:141` |
| QA baseline | `127.0.0.1:4391` remained listening, `/api/health` 200; not restarted or reused |
| Staging | inactive |
| Wall residuals | pending notes hidden from students, approved-only student wall, wallRejected persistence, hide, wrap, overlay scroll reset were not undone |
| Numio ports 4390/5180/4295/4297/4298 | untouched |
| Heartbeat files | `eduars-status.json`, `eduars-qa-independent.json`, `eduars-orchestration.json` not overwritten |

Fetch was done first with `sudo -n git -c safe.directory='*'`. After fetch, `origin/feature/grokbuild-wave2-wall` was `f694cb1e2b0bc37b77a01fdd9ebed46c8fd25a7b`.

## What changed

Afstemning now stays on the lesson room. The lesson lobby no longer replaces a published poll payload with a title-only patch. The teacher’s question, options, open state, and one vote per student persist in `workspace_snapshots.state.classPoll`. Reload and a separate-profile login restore the saved poll and counts even when a new standalone poll room opens.

A student vote requires a joined `studentId`. A second vote from the same student is rejected as `already-voted` and does not change the stored option or the total. Teacher results count one vote per student.

Lesson poll layout keeps the question, three options or result bars, and the primary action in the first viewport at 1366×768 and 390×844. Overlay scroll is reset when the lesson poll opens.

Shared code required for the poll fix:

- `RoomLobby.tsx`: lesson rooms are no longer patched with the generic title/class/activity payload.
- `StudentJoin.tsx`: poll choice buttons and submitted state are marked for the classroom journey; a failed vote clears the local pick.
- `rooms.ts`: vote uniqueness and option-range checks.
- `storage.ts`: `classPoll` persistence.
- `classroom.css`: lesson poll first-viewport rules.

Ordsky, Exit ticket, and Skriveræs were not otherwise changed. Klassevæg residuals from the verified wall tip were left in place.

## Developer measurements

Final run4 teacher `w2poll-r4-teacher-a-20261230@example.test` created class `W2POLL-KLASSE-A` with six students through the UI and opened Afstemning in lesson `W2POLL-LEKTION`, room `M3DXJ8`.

| Actor | Method |
|---|---|
| Teacher A | Real Chromium UI: register/verify/login, class, lesson poll, reload |
| Elev 01–Elev 04 | Real Chromium `/deltag/<kode>/` join and vote |
| Elev 05–Elev 06 | HTTP join **and** HTTP vote |
| Separate-profile reopen | New Chromium context, cookie count 0, real login |
| Teacher B | Real Chromium UI |

Built-in simulate buttons were not used. Database inserts were not used as votes.

Poll: `W2POLL Hvilken vej skal klassen gaa?`  
Options: `W2POLL-NORD`, `W2POLL-SYD`, `W2POLL-VEST`

| Option | Votes |
|---|---|
| W2POLL-NORD | **2** (Elev 01 UI, Elev 04 UI) |
| W2POLL-SYD | **2** (Elev 02 UI, Elev 05 HTTP) |
| W2POLL-VEST | **2** (Elev 03 UI, Elev 06 HTTP) |
| Total | **6** |

| Check | Measured |
|---|---|
| Lesson room payload | activity `poll`, same question, 3 options, kind `lesson`, code `M3DXJ8` |
| Second vote by Elev 01 | HTTP 400, `already-voted`; events stayed **6**; UI counts stayed **2/2/2**, total **6** |
| Reload | standalone Afstemning showed the saved question and **2/2/2**, total **6** |
| Separate profile, cookie count 0, real login | same saved poll and results |
| Teacher B | empty poll form; A question and option texts absent; B `classPoll` null |
| 1366 setup | question input top **367.64** bottom **415.64**; option 3 fully in viewport; **Åbn afstemning** top **681.64** bottom **725.64**; overlayScrollTop **0**; `elementFromPoint` hit INPUT/BUTTON |
| 1366 results | question painted unclipped; three result bars and total **Stemmer: 6** in the first viewport |
| 390 setup | question, three option fields, and **Åbn afstemning** fully in viewport; primary top **798.75** bottom **842.75**; screenshot shows the button painted |
| 390 results | question, three result bars, and total **6** in the first viewport |
| 390 student | question and three vote buttons fully in viewport |

Reload and separate-profile recovery opened standalone Afstemning with a new empty live room (`MXV82F` on run4) while the saved poll and counts remained.

## FAIL artifacts and harness honesty

Run1: **31 PASS / 1 FAIL**. Failed: `B-cannot-see-A-poll-results`, because the harness treated the shared `W2POLL` prefix as a leak. Teacher B’s screenshot showed an empty poll form. Run1 JSON, log, screenshots, and `evidence/journey-run1.mjs` were preserved.

Run2: **33 PASS / 0 FAIL** on the first implementation build, but `run2-lesson-poll-setup-390.png` showed **Åbn afstemning** cut off at the 844 edge. That harness pass is not first-viewport proof. Run2 artifacts were preserved.

Run3: **33 PASS / 0 FAIL** after the 390 setup layout fix. A later CSS `overflow: hidden` then failed the Wave 1 wheel source test. That test log was preserved as `logs/npm-test-run3.log`.

Run4 on the final build: **33 PASS / 0 FAIL**. Screenshot `run4-lesson-poll-setup-390.png` shows question, three options, and **Åbn afstemning** painted in the first viewport.

## Automated checks

| Check | Result |
|---|---|
| typecheck | PASS |
| npm test | 2 + 245 pass, 0 fail |
| production build | PASS |
| build hash SHA-256 | `6fb6513fb27d2b042eee9c83ee862da5b1665bbb103ed747cf62e66aebf8bdd2` |
| client entry | `/assets/index-BvhhoSuA.js` |
| GitHub CI on `a5233e1452a1ef2d66192e868f35d54cfb96ea1a` | success, run `52685896871` |

## Residuals

- Reload and separate-profile recovery open standalone Afstemning with a new empty live room while saved results remain.
- Elev 05 and Elev 06 votes were HTTP supplements after four Chromium UI votes.
- More than three options, or a wrap-length question, can push later setup fields below the 390 fold; run4 used three short options.
- Student join still shows the join chrome above the poll.
- Ordsky, Exit ticket, and Skriveræs remain later Wave 2 work.
- Product remains **NOT_RELEASE_READY**. No module is at maturity 5. No `develop` or `main` merge is recommended.
