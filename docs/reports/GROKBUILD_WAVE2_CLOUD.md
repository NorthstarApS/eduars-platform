# GrokBuild Wave 2 Ordsky — 2026-12-30

**Date:** 30 December 2026  
**Role:** Developer implementation and developer testing only  
**Branch:** `feature/grokbuild-wave2-cloud`  
**Base:** `fix/grokbuild-wave2-poll-390-close` @ `fbd99a4255b1d2453d11961eb73dcef3ef59173a`  
**Implementation:** `52944882c0315529f37525822c1f43bacb2d14bd`  
**Docs:** `3e83d529aafa12d72123b397fa536fce078a67ae`  
**Worktree:** `/mnt/ai-data2/eduars/worktrees/grokbuild-wave2-cloud`  
**Status:** Developer-tested. **NOT_RELEASE_READY**. This work does not raise maturity, does not mark any module level 5, and does not recommend a `develop` or `main` merge. Independent QA has not retested this branch. Developer PASS is not independent QA.

Secrets, passwords, connection strings, and `.env` values are omitted.

## Isolation

| Item | Value |
|---|---|
| Database | `eduars_dev_wave2_cloud` |
| Port | `127.0.0.1:5347` (confirmed free before start) |
| Mail | `EDUARS_MAIL_TRANSPORT=local` + outbox |
| Staging env | `EDUARS_NO_STAGING_ENV=1` |
| Env file | `/home/grokbot/.eduars/wave2-cloud.env`, mode 600, outside the repo |
| Users | synthetic `@example.test` |
| Node | `v20.20.2` |
| Browser | `/usr/bin/chromium-browser` via Playwright on Xvfb `:147` |
| QA baseline | `127.0.0.1:4391` remained listening; PID `2152117`, started `Tue Dec 29 15:25:49 2026`; not restarted or reused |
| Staging | inactive |
| Forbidden DBs unused | `eduars_qa_indep_20261229` |
| Numio ports 4390/5180/4295/4297/4298 | untouched |
| Heartbeat files | `eduars-status.json`, `eduars-qa-independent.json`, `eduars-orchestration.json` not written by this worker |
| Baseline FAIL artifacts | `/mnt/ai-data2/eduars/reports/grokbuild-wave2-cloud-2026-12-30/screenshots/baseline-*.png` left in place |
| Run1 FAIL artifacts | `journey-run1.json`, `logs/journey-run1.log`, `screenshots/run1-*.png` left in place |

Fetch was done first with `sudo -n git -c safe.directory='*'`. After fetch, `origin/fix/grokbuild-wave2-poll-390-close` was `fbd99a4255b1d2453d11961eb73dcef3ef59173a`. The main repo `/mnt/ai-data2/eduars/repos/eduars-platform` stayed on `main` and clean.

## Baseline on the unfixed tip

Unfixed production build on `127.0.0.1:5347`. Teacher `w2cloud-base-teacher-a-20261230@example.test` created class `W2CLOUD-BASE-KLASSE-A` and opened Ordsky in lesson `W2CLOUD-BASE-LEKTION`, room `XUZN55`.

The lesson room already kept `activity: cloud` and the prompt. Four Chromium student words appeared on the teacher cloud. Duplicate `W2CLOUD-BASE-LYTTE` increased size rather than duplicating the label. Words were lowercased.

Baseline FAIL, preserved:

- 1366 prompt was clipped in the narrow aside (`overflowClippedX`)
- 390 prompt sat below the first viewport (top **1052**)
- No hide/remove action
- 390 results cloud overflowed the first viewport
- Reload opened standalone Ordsky room `MK6H28` with an empty cloud
- `workspace_snapshots.state.classCloud` was absent

Baseline screenshots inspected with the Read tool: `baseline-lesson-cloud-setup-390.png`, `baseline-lesson-cloud-setup-1366.png`, `baseline-teacher-cloud-results-1366.png`, `baseline-teacher-cloud-results-390.png`, `baseline-cloud-reload-1366.png`.

## What changed

Ordsky now follows the same classroom standard as Klassevæg and Afstemning.

- Lesson Ordsky stays on the lesson room and does not open a separate cloud room.
- Prompt, submissions, hidden labels, and removed labels persist in `workspace_snapshots.state.classCloud`.
- Duplicate words increase weight. Labels are normalized to lowercase, so `LYTTE` and `Lytte` share one label.
- Teacher can **Skjul**, **Vis**, or **Fjern** a word. Hidden and removed words are not re-ingested after reload.
- Reload and cookie-0 real login restore the saved cloud from the workspace snapshot.
- Teacher B cannot see teacher A’s cloud.
- 1366 and 390 lesson first viewports paint the prompt, cloud, and **Luk værktøj**. The 390 lesson cloud bar sticks at top 0 so **Luk værktøj** stays clickable.
- Exit ticket and Skriveræs were not started.
- No migration.

## Developer measurements

Final run2 teacher `w2cloud-r2-teacher-a-20261230@example.test` created class `W2CLOUD-R2-KLASSE-A` with six students through the UI and opened Ordsky in lesson `W2CLOUD-R2-LEKTION`, room `W997SE`. Baseline rooms `XUZN55` / `MK6H28` and run1 rooms `5BJNF5` / `RZUEZN` / `ZB9ZNQ` were not reused.

| Actor | Method |
|---|---|
| Teacher A | Real Chromium UI: register/verify/login, class, lesson cloud, hide/remove, close, reload |
| Elev 01–Elev 04 | Real Chromium `/deltag/W997SE/` join and **Send ord** |
| Separate-profile reopen | New Chromium context, cookie count 0, real login |
| Teacher B | Real Chromium UI |

Built-in simulate buttons were not used. Database inserts were not used as the create/save flow. HTTP joins were not the finished journey.

Prompt: `W2CLOUD-R2 Hvilket ord beskriver timen?`

| Word | Submissions | Displayed weight |
|---|---|---|
| W2CLOUD-R2-LYTTE | **2** (Elev 01 UI, Elev 03 UI) | **2**, one label `w2cloud-r2-lytte` |
| W2CLOUD-R2-SAMMEN | **1** (Elev 02 UI) | **1**, later removed |
| W2CLOUD-R2-PAUSE | **1** (Elev 04 UI) | **1**, later hidden |
| Total submissions | **4** | |

### 390×844 lesson Ordsky setup, before any scroll

Screenshot `run2-lesson-cloud-setup-390.png` inspected with the Read tool: room `W997SE`, overlay chrome **Ordsky** and **Luk værktøj** painted, wrapped prompt `W2CLOUD-R2 Hvilket ord beskriver timen?`, empty cloud, and **Luk værktøj** fully painted.

| Measurement | Value |
|---|---|
| viewport | 390×844 |
| `overlayScrollTop` | **0** |
| `windowScrollY` | **0** |
| prompt | `TEXTAREA`; top **371.11** bottom **424.61**; wrap; `overflowClippedX` false; hit `TEXTAREA`; `paintedUnclipped` true |
| cloud | top **443.61** bottom **657.61**; `paintedUnclipped` true |
| **Luk værktøj** | top **296** bottom **332**; `fullyInViewport` true; `paintedUnclipped` true |
| close `elementFromPoint` | center **306.41, 314**; unclamped; hit `BUTTON` `Luk værktøj`; `hitsTarget` true |
| `isVisible()` used as proof | no |
| `intersectsViewport` used as proof | no |
| clamped hit-test used as proof | no |

Clicking **Luk værktøj** closed the overlay. Screenshot `run2-lesson-cloud-setup-390-after-close.png` inspected: lesson room `W997SE` remains, cloud overlay is gone.

### Other first viewports and close path

| Check | Measured |
|---|---|
| 1366×768 setup | prompt painted; empty cloud painted; **Luk værktøj** painted; center hit `BUTTON` `Luk værktøj` |
| 1366 results | prompt, `w2cloud-r2-lytte` weight 2, pause, sammen, **Skjul**/**Fjern** painted; **Luk værktøj** painted |
| 390 results after hide/remove | wrapped prompt, hidden `w2cloud-r2-pause`, remaining `w2cloud-r2-lytte` with **Skjul**/**Fjern** painted; **Luk værktøj** painted; click closed the overlay |
| Lesson room payload | activity `cloud`, same prompt, kind `lesson`, code `W997SE` |
| Snapshot after journey | 4 words; hidden `w2cloud-r2-pause`; removed `w2cloud-r2-sammen` |
| Reload | standalone Ordsky room `ZRQETY` showed the saved prompt and remaining `w2cloud-r2-lytte` |
| Cookie-0 real login | same saved cloud |
| Teacher B | empty Ordsky; teacher A prompt and words absent; B `classCloud` null |

Reload recovery opened standalone Ordsky with a new empty live room while the saved cloud remained. That residual matches Afstemning and Klassevæg.

## FAIL artifacts and harness honesty

Baseline on the unfixed tip: **21 PASS / 6 FAIL**. Those screenshots and `evidence/journey-baseline.json` were preserved.

Developer journey run1: **37 PASS / 1 FAIL**. Failed: `A-390-setup-first-viewport`, because the harness read `cloud.intersectsViewport`, which is not a field on the inspect object. The same run1 measurement already recorded prompt and cloud `paintedUnclipped` true, overlayScrollTop 0, and windowScrollY 0. Screenshot `run1-lesson-cloud-setup-390.png` showed the prompt, empty cloud, and **Luk værktøj** painted. Run1 JSON, log, and screenshots were preserved. Run2 used a fresh teacher and required `paintedUnclipped` for the cloud. The gate was not relaxed to `intersectsViewport`, `isVisible()`, bounding box alone, or a clamped hit-test.

## Automated checks

| Check | Result |
|---|---|
| `npm ci --include=dev` | PASS; EBADENGINE warnings for packages that want Node 22 |
| `npm run migrate` | PASS; `001`–`008` + auth tables |
| typecheck | PASS |
| npm test | 2 + 251 pass, 0 fail |
| `NODE_ENV=production npm run build` | PASS |
| build hash SHA-256 | `19d556db0a7770b264f4e7ba99fea018d12ba5028fe832dfe6fa44a01ddf159a` |
| client entry | `/assets/index-qBqcn-bp.js` |
| GitHub CI on docs `3e83d529aafa12d72123b397fa536fce078a67ae` | success, run `52700406038` https://github.com/NorthstarApS/eduars-platform/actions/runs/52700406038 |

The implementation commit `52944882c0315529f37525822c1f43bacb2d14bd` was pushed together with the docs commit, so GitHub CI ran on the docs tip that contains the implementation.

## Residuals

- Reload recovery opens standalone Ordsky with a new empty live room while the saved cloud remains.
- Hidden-word restore sits above the cloud; on a standalone 1366 reload the hidden list can sit below the first viewport.
- Student join still shows the join chrome above the cloud form.
- Class names can wrap in the 390 lesson header.
- Exit ticket and Skriveræs remain later Wave 2 work.
- Independent QA has not retested this branch. Product remains **NOT_RELEASE_READY**. No module at maturity 5. No `develop` or `main` merge.
