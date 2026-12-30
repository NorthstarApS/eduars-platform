# GrokBuild Wave 1 professional classroom quality — 2026-12-30

**Date:** 30 December 2026  
**Role:** Developer implementation and developer testing only  
**Branch:** `feature/grokbuild-wave1-professional`  
**Implementation commit:** `3bd5de9`  
**Report tip before CI note:** `c0e368238ea8b2fea1969862a878fb10fc73d2cc`  
**Base:** RC3 tip `d8ce85cb9f500bb5f473b32692d76f25596357ef`  
**Worktree:** `/mnt/ai-data2/eduars/worktrees/grokbuild-wave1-professional`  
**Status:** Developer-tested. **NOT_RELEASE_READY**. This work does not raise maturity, does not mark any module level 5, and does not recommend a `develop` or `main` merge. Independent QA must retest later. This worker did not self-approve independent QA.

Secrets, passwords, connection strings, and `.env` values are omitted.

RC3 remains the frozen TEST_CANDIDATE. Independent RC3 QA recorded **VERIFIED_QA_PASS / NOT_RELEASE_READY** on original P1/P2 classroom bugs, with residuals: wheel rim unreadable for 28 students, seating mobile horizontal slice, quiz **Næste** report path, and registry still marking most tools `tested`. This branch starts from that RC3 tip. Quiz **Næste** is Wave 2 and was not changed.

## Isolation

| Item | Value |
|---|---|
| Database | `eduars_dev_wave1_professional` |
| Port | `127.0.0.1:5329` (confirmed free before start; stopped after developer smoke) |
| Mail | `EDUARS_MAIL_TRANSPORT=local` |
| Staging env | `EDUARS_NO_STAGING_ENV=1` |
| Env file | `/home/grokbot/.eduars/wave1-professional.env`, mode 600, outside the repo |
| Users | synthetic `@example.test` |
| Node | `v20.20.2` |
| Browser | `/usr/bin/chromium-browser` via Playwright on Xvfb |
| QA baseline | `127.0.0.1:4391` remained listening, `/api/health` 200; not restarted or reused |
| Staging | `eduars-platform-staging.service` inactive; 4188 not used |
| Main repo | stayed on `main` `eac36a8c69e26df6e2e73c0d6bcaa6884e92c153` |
| `develop` | `04ff730833cd24611d1c8087bc0447796108a236` |
| RC3 freeze worktree | `d8ce85c`, clean |
| RC3 QA worktree | `d8ce85c`, clean |
| Numio ports 4390/5180/4295/4297/4298 | untouched |
| Heartbeat files | `eduars-status.json`, `eduars-qa-independent.json`, `eduars-orchestration.json` not overwritten |

Fetch was done first with `sudo -n git -c safe.directory='*'`. After fetch, `origin/release/2026-12-30-rc3` was still `d8ce85cb9f500bb5f473b32692d76f25596357ef`.

## What changed

### Navnehjul

RC3 QA recorded that the 28-student wheel rim still printed slice numbers, while names lived on the list and in the result field. On this tip the rim actually painted names into 34 px circular badges, so the names were not classroom-readable.

For 13 or more names the wheel now uses a labelled classroom name board, **Navne på hjulet**. The rim keeps colour slices and a selected-slice marker. It does not print rim numbers as the classroom presentation. The result, hub, marker, and highlighted name-board row still match. Repeated draws, reset, and absent students remain in the same control path.

Developer smoke at 1920×1080: 28 unique names on the board, name font 22.08 px, all 28 visible, result **Elev 09** matched hub, pick, marker `9 · Elev 09`, and the name-board row. At 1366×768 all 28 names were visible on the first viewport.

### Pladsplan

Desktop 1366 and 1920 keep the board-first floor, 28 readable names, drag and drop, save/reopen, and fullscreen.

At 390 px the previous readable-fit still left a horizontal slice of the 7-column grid. The floor now reflows to a 3-column desk grid on viewports up to 900 px. Stored desk coordinates stay authoritative for desktop. Names stayed 15.2 px. Horizontal overflow measured 0. Vertical movement reached Elev 28. Tap-to-move remains the mobile move path.

### Grupper, Stationer, Klassetavle, Dagsplan, Timer

Incomplete group settings were not reopened. Developer smoke mixed 28 students into 4 groups, saved `WAVE1-Hold-28`, reopened it, and opened Stationer with all 28 class names. Board favourites stayed server-synced after a wiped classroom cache and reload. Day plan `WAVE1-DAGSPLAN` survived reload. Timer start/pause and reopen kept a remaining countdown. Day-plan clock and titles did not overlap at 1920×1080.

Classroom-mode station chips and group chips keep the existing larger classroom type. This branch does not claim those modules professional or maturity 5.

## Developer checks

| Check | Result |
|---|---|
| `npm run typecheck` | PASS |
| `npm test` | **2 + 227** passed, 0 failed |
| `NODE_ENV=production npm run build` | PASS |
| Browser smoke | **26/26 PASS** on `127.0.0.1:5329` |

Evidence: `/mnt/ai-data2/eduars/reports/grokbuild-wave1-professional-2026-12-30/`

## Residuals

- Independent QA has not retested this branch.
- No module is maturity 5. Product remains **NOT_RELEASE_READY**.
- Quiz report **Næste** path is Wave 2.
- Registry still marks most tools `tested`.
- Continuous develop `04ff730` still lists the original P1/P2 bugs.
- OIDC remains blocked. Staging remains inactive.
- On a 390 px phone the wheel name board is reached by scrolling; desktop 1366 and 1920 show the 28-name board with the wheel.
- Mobile seating uses a reflowed desk grid. Desktop keeps the saved spatial layout.

## GitHub CI

Public GitHub CI on `c0e368238ea8b2fea1969862a878fb10fc73d2cc`: **PASS**  
https://github.com/NorthstarApS/eduars-platform/actions/runs/52654920344

This CI note is documentation only. It does not change product code.
