# GrokBuild Wave 2 Afstemning 390 close — 2026-12-30

**Date:** 30 December 2026  
**Role:** Developer implementation and developer testing only  
**Branch:** `fix/grokbuild-wave2-poll-390-close`  
**Base:** `fix/grokbuild-wave2-poll-390-setup` @ `c94d342859b8b83b46e6bb8b7ad30e726cc52844`  
**Implementation:** `0e3166a65fbc918628851d8e69bfa13f94d8faa5`  
**Docs:** `2652b2e46ba235cd07eab971b20de49c09a016d2`  
**Worktree:** `/mnt/ai-data2/eduars/worktrees/grokbuild-wave2-poll-390-close`  
**Status:** Developer-tested. **NOT_RELEASE_READY**. This work does not raise maturity, does not mark any module level 5, and does not recommend a `develop` or `main` merge. Independent QA has not retested this branch. Developer PASS is not independent QA.

Secrets, passwords, connection strings, and `.env` values are omitted.

## Isolation

| Item | Value |
|---|---|
| Database | `eduars_dev_wave2_poll_390_close` |
| Port | `127.0.0.1:5345` (confirmed free before start) |
| Mail | `EDUARS_MAIL_TRANSPORT=local` + outbox |
| Staging env | `EDUARS_NO_STAGING_ENV=1` |
| Env file | `/home/grokbot/.eduars/wave2-poll-390-close.env`, mode 600, outside the repo |
| Users | synthetic `@example.test` |
| Node | `v20.20.2` |
| Browser | `/usr/bin/chromium-browser` via Playwright on Xvfb `:146` |
| QA baseline | `127.0.0.1:4391` remained listening; PID `2152117`, started `Tue Dec 29 15:25:49 2026`; not restarted or reused |
| Staging | inactive |
| Forbidden DBs unused | `eduars_qa_indep_20261229`, `eduars_dev_wave2_poll_390_setup`, `eduars_qa_wave2_poll_390_setup_20261230`, `eduars_dev_wave2_poll`, `eduars_qa_wave2_poll_20261230` |
| Numio ports 4390/5180/4295/4297/4298 | untouched |
| Heartbeat files | `eduars-status.json`, `eduars-qa-independent.json`, `eduars-orchestration.json` not written by this worker |
| QA FAIL artifacts | `/mnt/ai-data2/eduars/reports/qa-wave2-poll-390-setup-2026-12-30/` and `/mnt/ai-data2/eduars/reports/qa-wave2-poll-2026-12-30/` left in place |
| Prior developer artifacts | `/mnt/ai-data2/eduars/reports/grokbuild-wave2-poll-390-setup-2026-12-30/` left in place |

Fetch was done first with `sudo -n git -c safe.directory='*'`. After fetch, `origin/fix/grokbuild-wave2-poll-390-setup` was `c94d342859b8b83b46e6bb8b7ad30e726cc52844`. The main repo `/mnt/ai-data2/eduars/repos/eduars-platform` stayed on `main` and clean.

## Confirmed FAIL that this fix addresses

Independent QA `WAVE2_POLL_390_SETUP_QA_FAIL` and Director `VERIFIED_QA_FAIL` recorded required item 10:

- On 390×844 lesson poll setup and results, wrapped question, three options, **Tilføj mulighed**, and **Åbn afstemning** were painted
- Overlay chrome **Afstemning** / **Luk værktøj** was not painted; overlay started at **Spørgsmål**
- **Luk værktøj** remained in the DOM, but sticky lesson bar `z-index: 40` covered overlay `z-index: 8`
- Unclamped `elementFromPoint` at the **Luk værktøj** center hit `edu-lesson-bar keep`
- Escape, center click, **Lærerværksted**, and overlay-bar click did not close the overlay
- Original item 9, 390 setup first viewport for question, three options, and **Åbn afstemning**, independently PASSED and had to stay intact

QA screenshots `run2-lesson-poll-setup-390.png`, `run2-teacher-poll-results-390.png`, `run3-lesson-poll-setup-390.png`, `run3-after-luk-click-390.png`, and `run2-lesson-poll-setup-1366.png` were inspected with the Read tool before the code change.

Live baseline measurement on the unfixed tip reproduced the same geometry: lesson bar top **235** bottom **348**, wrap top **288**, close center hit `DIV.edu-lesson-bar keep`. `.edu-lesson-live` is `overflow: hidden` and already starts below the header, so sticky `top: var(--edu-header)` pushed the lesson bar down over the overlay chrome.

## What changed

The 390 lesson poll overlay chrome is painted below the lesson bar, and **Luk værktøj** is clickable.

- At max-width 700px, the lesson poll bar uses sticky `top: 0` instead of the header offset. The bar stays in its layout slot, and the overlay wrap starts below it.
- The 390 lesson poll overlay wrap uses the remaining space below the lesson bar (`min-height: 0`).
- The 390 setup first-viewport repair is unchanged: wrapped filled question, three options, and **Åbn afstemning** remain fully painted without scrolling.
- 1366 setup/results and **Luk værktøj** remain painted.
- 390 results first viewport remains painted, and **Luk værktøj** is painted and usable there too.
- Poll persistence, lesson-room payload, one vote per student, already-voted, reload, and teacher isolation were rechecked on a fresh teacher journey.
- Wall residuals were not undone. Ordsky, Exit ticket, and Skriveræs were not started.
- No migration.

## Developer measurements

Final run1 teacher `w2p390c-teacher-a-20261230@example.test` created class `W2P390C-KLASSE-A` with six students through the UI and opened Afstemning in lesson `W2P390C-LEKTION`, room `F2WASA`. QA teachers `qa-w2p390-*`, developer teachers `w2p390-*`, and rooms `YUXSE9` / `SKX2SE` / `8XECUK` were not reused.

| Actor | Method |
|---|---|
| Teacher A | Real Chromium UI: register/verify/login, class, lesson poll, close, reload |
| Elev 01–Elev 04 | Real Chromium `/deltag/F2WASA/` join and vote |
| Teacher B | Real Chromium UI |

Built-in simulate buttons were not used. Database inserts were not used as the create/save flow. HTTP votes were not the finished journey. HTTP was used only as a second-vote supplement after four Chromium UI votes.

Poll: `W2P390C Hvilken vej skal klassen gaa i dag?`  
Options: `W2P390C-NORD`, `W2P390C-SYD`, `W2P390C-VEST`

| Option | Votes |
|---|---|
| W2P390C-NORD | **2** (Elev 01 UI, Elev 04 UI) |
| W2P390C-SYD | **1** (Elev 02 UI) |
| W2P390C-VEST | **1** (Elev 03 UI) |
| Total | **4** |

### 390×844 lesson poll setup, before any scroll

Screenshot `run1-lesson-poll-setup-390.png` inspected with the Read tool: room `F2WASA`, overlay chrome **Afstemning** and **Luk værktøj** painted, wrapped question `W2P390C Hvilken vej skal klassen gaa i dag?`, three option fields, **Tilføj mulighed**, and **Åbn afstemning** fully painted.

| Measurement | Value |
|---|---|
| viewport | 390×844 |
| screenshot size | 390×844 |
| `overlayScrollTop` | **0** |
| `windowScrollY` | **0** |
| question | `TEXTAREA`; top **368.11** bottom **421.61**; wrap; `overflowClippedX` false; hit `TEXTAREA`; `paintedUnclipped` true |
| option 3 | top **579.53** bottom **616.33**; `paintedUnclipped` true |
| **Åbn afstemning** | top **775** bottom **819**; `fullyInViewport` true; `paintedUnclipped` true |
| primary `elementFromPoint` | center **195, 797**; unclamped; hit `BUTTON` `Åbn afstemning`; `hitsTarget` true |
| **Luk værktøj** | top **296** bottom **332**; `fullyInViewport` true; `paintedUnclipped` true |
| close `elementFromPoint` | center **306.41, 314**; unclamped; hit `BUTTON` `Luk værktøj`; `hitsTarget` true |
| `isVisible()` used as proof | no |
| `intersectsViewport` used as proof | no |
| clamped hit-test used as proof | no |

Clicking **Luk værktøj** closed the overlay. Screenshot `run1-lesson-poll-setup-390-after-close.png` inspected: lesson room `F2WASA` remains, poll overlay is gone.

### Other first viewports and close path

| Check | Measured |
|---|---|
| 1366×768 setup | question top **367.64** bottom **411.64**; three options painted; **Åbn afstemning** top **677.64** bottom **721.64**; **Luk værktøj** painted; center hit `BUTTON` `Luk værktøj` |
| 1366 results | question, bars **2 / 1 / 1**, total **Stemmer: 4** painted; **Luk værktøj** painted |
| 390 results | wrapped question, bars **2 / 1 / 1**, total **Stemmer: 4** painted; **Luk værktøj** painted; center hit `BUTTON` `Luk værktøj`; click closed the overlay |
| Lesson room payload | activity `poll`, same question, 3 options, kind `lesson`, code `F2WASA` |
| Chromium second click | choices disabled; total stayed **4** |
| HTTP second vote | **400** `already-voted`; vote events stayed **4** |
| Reload | standalone Afstemning room `Z54KSJ` showed the saved question and **2/1/1**, total **4** |
| Teacher B | empty poll form; teacher A question and option texts absent; B `classPoll` null |

Reload recovery opened standalone Afstemning with a new empty live room while the saved poll and counts remained. That residual is unchanged.

## FAIL artifacts and harness honesty

The first `npm test` on this worktree failed `Wave 1 wheel after-draw: 390 name chips stay at least 14px and untruncated` because a new CSS comment contained `overflow:hidden`, which that test scans after the wheel slice. That log was preserved as `logs/npm-test-run1-fail.log`. The comment was reworded. The later `npm test` passed **2 + 247**.

Developer journey run1: **35 PASS / 0 FAIL**. The 390 close gate required **Luk værktøj** `paintedUnclipped`, unclamped `elementFromPoint` at the button center hitting the close button, and a real click that removed the overlay. The gate was not relaxed to `intersectsViewport`, `isVisible()`, bounding box alone, or a clamped hit-test.

QA FAIL artifacts under `/mnt/ai-data2/eduars/reports/qa-wave2-poll-390-setup-2026-12-30/` and `/mnt/ai-data2/eduars/reports/qa-wave2-poll-2026-12-30/` were not overwritten. Prior developer artifacts under `/mnt/ai-data2/eduars/reports/grokbuild-wave2-poll-390-setup-2026-12-30/` were not overwritten.

## Automated checks

| Check | Result |
|---|---|
| `npm ci --include=dev` | PASS; EBADENGINE warnings for packages that want Node 22 |
| `npm run migrate` | PASS; `001`–`008` + auth tables |
| typecheck | PASS |
| npm test | 2 + 247 pass, 0 fail |
| `NODE_ENV=production npm run build` | PASS |
| build hash SHA-256 | `b46c7365a80f8f798b1f80bf83f9deba340f5753e520e6cab05a49606f79884c` |
| client entry | `/assets/index-BIgntIkg.js` |
| GitHub CI on implementation `0e3166a65fbc918628851d8e69bfa13f94d8faa5` | success, run `52695053258` https://github.com/NorthstarApS/eduars-platform/actions/runs/52695053258 |
| GitHub CI on docs `2652b2e46ba235cd07eab971b20de49c09a016d2` | success, run `52695442171` https://github.com/NorthstarApS/eduars-platform/actions/runs/52695442171 |

## Residuals

- Reload recovery opens standalone Afstemning with a new empty live room while saved results remain.
- More than three options can still sit below the 390 fold.
- Student join still shows the join chrome above the poll.
- Class names can wrap in the 390 lesson header.
- Ordsky, Exit ticket, and Skriveræs remain later Wave 2 work.
- Independent QA has not retested this branch. Product remains **NOT_RELEASE_READY**. No module at maturity 5. No `develop` or `main` merge.
