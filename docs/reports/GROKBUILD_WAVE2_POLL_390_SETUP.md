# GrokBuild Wave 2 Afstemning 390 setup — 2026-12-30

**Date:** 30 December 2026  
**Role:** Developer implementation and developer testing only  
**Branch:** `fix/grokbuild-wave2-poll-390-setup`  
**Base:** `feature/grokbuild-wave2-poll` @ `9da19f1148a5be887ba70b531ce2f0fa8e729dde`  
**Implementation:** `2e75000cfad0c9e81e40dd30a3eebbcfc1940b16`  
**Docs:** `b9e53b5000d4bc8165309f01944934b8abd48304`  
**Worktree:** `/mnt/ai-data2/eduars/worktrees/grokbuild-wave2-poll-390-setup`  
**Status:** Developer-tested. **NOT_RELEASE_READY**. This work does not raise maturity, does not mark any module level 5, and does not recommend a `develop` or `main` merge. Independent QA has not retested this branch. Developer PASS is not independent QA.

Secrets, passwords, connection strings, and `.env` values are omitted.

## Isolation

| Item | Value |
|---|---|
| Database | `eduars_dev_wave2_poll_390_setup` |
| Port | `127.0.0.1:5343` (confirmed free before start) |
| Mail | `EDUARS_MAIL_TRANSPORT=local` + outbox |
| Staging env | `EDUARS_NO_STAGING_ENV=1` |
| Env file | `/home/grokbot/.eduars/wave2-poll-390-setup.env`, mode 600, outside the repo |
| Users | synthetic `@example.test` |
| Node | `v20.20.2` |
| Browser | `/usr/bin/chromium-browser` via Playwright on Xvfb `:144` |
| QA baseline | `127.0.0.1:4391` remained listening; PID `2152117`, started `Tue Dec 29 15:25:49 2026`; not restarted or reused |
| Staging | inactive |
| Forbidden DBs unused | `eduars_qa_indep_20261229`, `eduars_dev_wave2_poll`, `eduars_qa_wave2_poll_20261230` |
| Numio ports 4390/5180/4295/4297/4298 | untouched |
| Heartbeat files | `eduars-status.json`, `eduars-qa-independent.json`, `eduars-orchestration.json` not written by this worker |
| QA FAIL artifacts | `/mnt/ai-data2/eduars/reports/qa-wave2-poll-2026-12-30/` left in place |
| Prior developer artifacts | `/mnt/ai-data2/eduars/reports/grokbuild-wave2-poll-2026-12-30/` left in place |

Fetch was done first with `sudo -n git -c safe.directory='*'`. After fetch, `origin/feature/grokbuild-wave2-poll` was `9da19f1148a5be887ba70b531ce2f0fa8e729dde`. The main repo `/mnt/ai-data2/eduars/repos/eduars-platform` stayed on `main` and clean.

## Confirmed FAIL that this fix addresses

Independent QA `WAVE2_POLL_QA_FAIL` and Director `VERIFIED_QA_FAIL` recorded required item 9 / `A-390-setup-first-viewport`:

- At 390×844, after filling a question and three options, `overlayScrollTop` 0 and `windowScrollY` 0
- Question input clipped `QA-W2POLL Hvilken vej skal klass…`
- Three option fields painted
- **Tilføj mulighed** cut at the bottom edge
- **Åbn afstemning** absent: top **848.75** bottom **892.75**, `fullyInViewport` false, `paintedUnclipped` false
- Sticky `bottom: 0` did not place the primary action in the 844 viewport
- 1366 setup PASS and 390 results PASS did not repair this

QA screenshots `run1-lesson-poll-setup-390.png` and `run2-lesson-poll-setup-390.png` were inspected with the Read tool before the code change.

## What changed

The 390 lesson poll setup now keeps the filled question, three option fields, and **Åbn afstemning** in the first viewport without scrolling.

- The poll question is a wrapping `textarea`, so a long filled question is readable instead of clipped in a single-line input.
- Lesson live chrome exposes `data-lesson-activity`. At max-width 700px, lesson poll chrome is compacted: room bar, lesson bar, overlay inset, and poll fields.
- The 390 lesson poll setup uses the remaining overlay height. **Åbn afstemning** sits at the bottom of that overlay with `position: static` and `margin-top: auto`. The previous sticky rule is gone, because sticky cannot pull a button that starts below the viewport into view.
- 1366×768 lesson poll setup still paints question, three options, and **Åbn afstemning**.
- 390 and 1366 results first viewports remain painted.
- Poll persistence, lesson-room payload, one vote per student, already-voted, reload, and teacher isolation were rechecked on a fresh teacher journey.
- Wall residuals were not undone. Ordsky, Exit ticket, and Skriveræs were not started.
- No migration.

## Developer measurements

Final run1 teacher `w2p390-teacher-a-20261230@example.test` created class `W2P390-KLASSE-A` with six students through the UI and opened Afstemning in lesson `W2P390-LEKTION`, room `8XECUK`. QA teachers and rooms `LFWGA7` / `JABW46` were not reused.

| Actor | Method |
|---|---|
| Teacher A | Real Chromium UI: register/verify/login, class, lesson poll, reload |
| Elev 01–Elev 04 | Real Chromium `/deltag/8XECUK/` join and vote |
| Teacher B | Real Chromium UI |

Built-in simulate buttons were not used. Database inserts were not used as the create/save flow. HTTP votes were not the finished journey. HTTP was used only as a second-vote supplement after four Chromium UI votes.

Poll: `W2P390 Hvilken vej skal klassen gaa i dag?`  
Options: `W2P390-NORD`, `W2P390-SYD`, `W2P390-VEST`

| Option | Votes |
|---|---|
| W2P390-NORD | **2** (Elev 01 UI, Elev 04 UI) |
| W2P390-SYD | **1** (Elev 02 UI) |
| W2P390-VEST | **1** (Elev 03 UI) |
| Total | **4** |

### 390×844 lesson poll setup, before any scroll

Screenshot `run1-lesson-poll-setup-390.png` inspected with the Read tool: room `8XECUK`, wrapped question `W2P390 Hvilken vej skal klassen gaa i dag?`, three option fields, **Tilføj mulighed**, and **Åbn afstemning** fully painted.

| Measurement | Value |
|---|---|
| viewport | 390×844 |
| screenshot size | 390×844 |
| `overlayScrollTop` | **0** |
| `windowScrollY` | **0** |
| question | `TEXTAREA`; top **368.11** bottom **421.61**; wrap; `overflowClippedX` false; hit `TEXTAREA`; `paintedUnclipped` true |
| option 1 | top **449.72** bottom **486.52**; `paintedUnclipped` true |
| option 2 | top **514.63** bottom **551.42**; `paintedUnclipped` true |
| option 3 | top **579.53** bottom **616.33**; `paintedUnclipped` true |
| Tilføj mulighed | top **620.33** bottom **656.33**; fully in viewport |
| **Åbn afstemning** | top **775** bottom **819**; `fullyInViewport` true; `paintedUnclipped` true |
| primary `elementFromPoint` | center **195, 797**; unclamped; hit `BUTTON` `Åbn afstemning`; `hitsTarget` true |
| `isVisible()` used as proof | no |
| `intersectsViewport` used as proof | no |
| clamped hit-test used as proof | no |

### Other first viewports

| Check | Measured |
|---|---|
| 1366×768 setup | question top **367.64** bottom **411.64**; three options painted; **Åbn afstemning** top **677.64** bottom **721.64**; screenshot shows the button painted |
| 1366 results | question, bars **2 / 1 / 1**, total **Stemmer: 4** painted |
| 390 results | wrapped question, bars **2 / 1 / 1**, total **Stemmer: 4** painted |
| Lesson room payload | activity `poll`, same question, 3 options, kind `lesson`, code `8XECUK` |
| Chromium second click | choices disabled; total stayed **4** |
| HTTP second vote | **400** `already-voted`; vote events stayed **4** |
| Reload | standalone Afstemning room `D22LZ2` showed the saved question and **2/1/1**, total **4** |
| Teacher B | empty poll form; teacher A question and option texts absent; B `classPoll` null |

Reload recovery opened standalone Afstemning with a new empty live room while the saved poll and counts remained. That residual is unchanged.

## FAIL artifacts and harness honesty

The first `npm test` on this worktree failed `Wave 1 wheel after-draw: 390 name chips stay at least 14px and untruncated` because a new `font-size: 0.84rem` landed after the wheel CSS slice. That log was preserved as `logs/npm-test-run1-fail.log`. Font sizes were then kept at `0.88rem` or larger in the new rules. The later `npm test` passed **2 + 246**.

Developer journey run1: **29 PASS / 0 FAIL**. The 390 setup gate required fully painted question, options, and primary action, plus an unclamped `elementFromPoint` at the button center. The gate was not relaxed to `intersectsViewport`.

QA FAIL artifacts under `/mnt/ai-data2/eduars/reports/qa-wave2-poll-2026-12-30/` were not overwritten. Prior developer artifacts under `/mnt/ai-data2/eduars/reports/grokbuild-wave2-poll-2026-12-30/` were not overwritten.

## Automated checks

| Check | Result |
|---|---|
| `npm ci --include=dev` | PASS; EBADENGINE warnings for packages that want Node 22 |
| `npm run migrate` | PASS; `001`–`008` + auth tables |
| typecheck | PASS |
| npm test | 2 + 246 pass, 0 fail |
| `NODE_ENV=production npm run build` | PASS |
| build hash SHA-256 | `e83480286d7c377e91446ffda2f3f29aca6436e7d44bdbb3a95712b25fde5f08` |
| client entry | `/assets/index-CMzU4h6M.js` |
| GitHub CI on implementation `2e75000cfad0c9e81e40dd30a3eebbcfc1940b16` | success, run `52689674219` https://github.com/NorthstarApS/eduars-platform/actions/runs/52689674219 |
| GitHub CI on docs `b9e53b5000d4bc8165309f01944934b8abd48304` | success, run `52690203619` https://github.com/NorthstarApS/eduars-platform/actions/runs/52690203619 |

## Residuals

- Reload recovery opens standalone Afstemning with a new empty live room while saved results remain.
- More than three options can still sit below the 390 fold.
- Student join still shows the join chrome above the poll.
- Ordsky, Exit ticket, and Skriveræs remain later Wave 2 work.
- Product remains **NOT_RELEASE_READY**. No module is at maturity 5. No `develop` or `main` merge is recommended.
- This report is developer-tested only. Independent QA has **NOT_RUN**.
