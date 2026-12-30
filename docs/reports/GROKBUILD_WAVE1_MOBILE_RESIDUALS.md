# GrokBuild Wave 1 mobile residuals — 2026-12-30

**Date:** 30 December 2026  
**Role:** Developer implementation and developer testing only  
**Branch:** `fix/grokbuild-wave1-mobile-residuals`  
**Implementation commit:** `87abc57321e93acf1a77e4cab24f100dac7e44ee`  
**Base:** Wave 1 professional independently QA-passed tip `49a3278314e9cefc5917aaded2ace36d7ed2c82c`  
**Worktree:** `/mnt/ai-data2/eduars/worktrees/grokbuild-wave1-mobile-residuals`  
**Status:** Developer-tested. **NOT_RELEASE_READY**. This work does not raise maturity, does not mark any module level 5, and does not recommend a `develop` or `main` merge. Independent QA has not retested this branch. This worker did not self-approve independent QA.

Secrets, passwords, connection strings, and `.env` values are omitted.

## Isolation

| Item | Value |
|---|---|
| Database | `eduars_dev_wave1_mobile_residuals` |
| Port | `127.0.0.1:5331` (confirmed free before start) |
| Mail | `EDUARS_MAIL_TRANSPORT=local` |
| Staging env | `EDUARS_NO_STAGING_ENV=1` |
| Env file | `/home/grokbot/.eduars/wave1-mobile-residuals.env`, mode 600, outside the repo |
| Users | synthetic `@example.test` |
| Node | `v20.20.2` |
| Browser | `/usr/bin/chromium-browser` via Playwright on Xvfb `:132` |
| QA baseline | `127.0.0.1:4391` remained listening, `/api/health` 200; not restarted or reused |
| Staging | not used |
| Main repo | stayed on `main` `eac36a8c69e26df6e2e73c0d6bcaa6884e92c153` |
| Wave 1 professional worktree | `49a3278`, clean |
| Wave 1 professional QA worktree | `49a3278`, clean |
| RC3 freeze worktree | `d8ce85c`, clean |
| Numio ports 4390/5180/4295/4297/4298 | untouched |
| Heartbeat files | `eduars-status.json`, `eduars-qa-independent.json`, `eduars-orchestration.json` not overwritten |

Fetch was done first with `sudo -n git -c safe.directory='*'`. After fetch, `origin/feature/grokbuild-wave1-professional` was still `49a3278314e9cefc5917aaded2ace36d7ed2c82c`.

## What changed

### Navnehjul at 390

Independent QA recorded that the 390 first viewport showed the wheel and result, while **Navne på hjulet** required scroll.

At 390 the wheel and result now sit side by side. The labelled compact board **Navne på hjulet** stays on the first viewport with all 28 names. Developer smoke measured 28 fully visible names at 14.08 px before and after a draw. Draw **Elev 06** matched hub, pick, marker `6 · Elev 06`, and the highlighted name-board row. Repeated draws and reset still work. Absent **Elev 01** was not selected.

Desktop 1366 and 1920 keep the classroom name board with the wheel. 1920 name font remained 22.08 px; 1366 remained 17.28 px; all 28 names stayed visible.

### Pladsplan at 390

Independent QA recorded a 3-column reflow, **Lærerbord** overlapping **Tavle**, a hidden mode switch, and studio **Indstillinger** covering first-viewport desks.

390 now keeps the saved spatial floor (`data-seating-spatial=1`, reflow `0`, unique X=7, unique Y=4). Names stayed at least 12.25 px visual. The floor pans horizontally and vertically so every desk is reachable. **Tavle** and **Lærerbord** no longer overlap. **Klassetilstand** / **Lærerværksted** is visible and usable at 390. Studio **Indstillinger** no longer covers student names on the first viewport or after panning to Elev 28.

Desktop 1366 and 1920 remain board-first spatial 7×4 with 28 names, drag and drop, save/reopen, and fullscreen. Fit stayed `1.000`.

### Unchanged classroom paths

Developer smoke remixed 28 students, saved `W1MR-Hold-28`, reopened it, and opened Stationer with all 28 class names. Board favourite Overskrift saved on the server. Day plan `W1MR-DAGSPLAN` survived reload. Timer start/pause worked. Empty workspace payload returned HTTP 400 `invalid-workspace-payload`. Quiz **Næste** was not changed.

## Developer checks

| Check | Result |
|---|---|
| `npm run typecheck` | PASS |
| `npm test` | **2 + 230** passed, 0 failed |
| `NODE_ENV=production npm run build` | PASS |
| Browser smoke | **35/35 PASS** on `127.0.0.1:5331` |

Evidence: `/mnt/ai-data2/eduars/reports/grokbuild-wave1-mobile-residuals-2026-12-30/`

## Residuals

- Independent QA has not retested this branch.
- No module is maturity 5. Product remains **NOT_RELEASE_READY**.
- Quiz report **Næste** path is Wave 2.
- 390 seating shows a spatial slice of the 7×4 floor; the teacher pans to the remaining columns. Names stay on the desks.
- After a 1366 draw, the last name-board rows can still sit below the first viewport. That 1366 residual was outside this 390 close-out.
- Continuous develop `04ff730` still lists the original P1/P2 bugs.
- Staging remains inactive.

## GitHub CI

Public GitHub CI on `1350c71e10e36214ab401d694d623cc9db686784`: **PASS**  
https://github.com/NorthstarApS/eduars-platform/actions/runs/52660644347

This CI note is documentation only. It does not change product code and is not independent QA.
