# GrokBuild day-plan clock overlap — 2026-12-29

**Branch:** `fix/grokbuild-dayplan-clock-overlap`  
**Fix commit:** `1ab2ccb`  
**Base:** `feature/grokbuild-wave1-dayplan-timer` @ `2d3e788a2f09561f4cbad286f6c0e6fc586093d4`  
**Worktree:** `/mnt/ai-data2/eduars/worktrees/fix-grokbuild-dayplan-clock-overlap`  
**Isolated verification:** `127.0.0.1:5308`, database `eduars_grokbuild_dayplan_overlap`  
**Status:** `NOT_RELEASE_READY`. This work does not raise independent maturity, does not mark any module level 5/6, and does not recommend a `develop` or `main` merge.

Secrets, passwords, connection strings and `.env` values are omitted.

Independent QA of wave 1 remains **INDEPENDENT_QA_HOLD / NOT_RELEASE_READY**. Report: `/mnt/ai-data2/eduars/reports/qa-grokbuild-wave1-dayplan-timer-2026-12-29/INDEPENDENT_QA_REPORT.md`. Frozen RC2 `a1ceee0d31fb08b98dadb92f76bb636db13397c0` was not modified.

## Fetch and isolation

Fetch was done first with `sudo -n git -c safe.directory='*'`. After fetch, `origin/feature/grokbuild-wave1-dayplan-timer` was still `2d3e788a2f09561f4cbad286f6c0e6fc586093d4`. The new branch was created from that commit.

| Item | Value |
|---|---|
| Database | `eduars_grokbuild_dayplan_overlap` |
| Port | `127.0.0.1:5308` (confirmed free before start) |
| Mail | `EDUARS_MAIL_TRANSPORT=local` |
| Staging env | `EDUARS_NO_STAGING_ENV=1` |
| Env file | outside the repo, mode 600 |
| Users | synthetic `@example.test` |
| QA baseline | `127.0.0.1:4391` remained listening, `/api/health` 200 |
| Staging | `eduars-platform-staging.service` inactive; 4188 not used |
| Main repo | stayed on `main` `eac36a8c69e26df6e2e73c0d6bcaa6884e92c153` |
| RC2 | `a1ceee0d31fb08b98dadb92f76bb636db13397c0`, clean |
| Numio / `orchestration.db` | untouched |

## Defect

Independent QA of wave 1 recorded two classroom usability observations:

1. At 1920×1080 Klassetilstand the day-plan track overlapped the clock, so later block names (`VAERKSTED`, `OPRYDNING`) were clipped. The current-block heading and clock remained readable, so the required check was not failed.
2. At 1440 the station clock overlapped the lower part of the station cards.

## Reproduction on this worktree before the fix

Production build of `2d3e788`, synthetic class with `Elev 01`…`Elev 28`, day plan `QA-WAVE1-SAMLING` / `QA-WAVE1-VAERKSTED` / `QA-WAVE1-OPRYDNING`, Chromium `/usr/bin/chromium-browser`.

| Viewport | Result |
|---|---|
| 1920×1080 Klassetilstand | Clock **420 px**. Layout columns **280 px + 320 px**. Track titles started at x=395 while the clock ended at x=489. All three block names overlapped the clock. Current block **48 px**, clock digits **89.6 px**. |
| 1920×1080 presentation | Same overlap. Fullscreen entered. |
| 1440 stations, studio | Clock **414 px** in a **330 px** column. Cards `OVERLAP-Station-Nord` and `Matematik` overlapped the clock. 28 names still present. |
| 1920 stations, studio | Clock **420 px** in a **400 px** column. Cards overlapped the clock. |
| 390×844 | Stacked layout; names readable; no clock/track overlap. |

## Root cause

Two layout rules combined:

1. Klassetilstand hides the settings panel (`display: none`). The earlier classroom rule set `.edu-split` to one column, but later adaptive grids won the cascade:

   `@media (min-width: 1920px) { .edu-timer-page .edu-adaptive { grid-template-columns: minmax(320px, 400px) minmax(0, 1fr); } }`

   With the panel gone, the day-plan stage became the first grid item and sat in the **400 px** sidebar column. Measured classroom split at 1920: `400px 1404px`. The stage width was **400 px**.

2. Inside that narrow stage, `.edu-timer-page .edu-stage.edu-clay-stage { align-items: center; }` shrink-wrapped `.edu-schedule-layout` to its minimum columns (**280 px + 320 px**). The day-plan clock stayed **420 px**, overflowed the first column, and covered the track. `.edu-timer-page { overflow-x: clip; }` then clipped the covered names.

The 1440 station overlap was the same clock-versus-column problem in studio mode: the station clock was wider than its grid column, so it painted over the lower station cards.

## Fix

In `src/styles/classroom.css`:

- Klassetilstand and presentation now force the timer adaptive/split grid to `minmax(0, 1fr)`, after the later 1440/1920 adaptive rules.
- Day-plan and station stages stretch their children instead of shrink-wrapping the two-column layout.
- Day-plan and station clocks use `max-width: 100%` and stay inside their column, including the clock progress ring.
- Station layout columns can share the available width so the clock no longer covers the cards.

Countdown clock size is unchanged.

## Measurements after the fix

| Check | Result |
|---|---|
| 1920×1080 Klassetilstand day plan | Stage/layout **1782 px**. Columns **786 px + 960 px**. Clock **420 px**. Titles start at x=909; clock ends at x=672. No overlap. Names `QA-WAVE1-SAMLING`, `QA-WAVE1-VAERKSTED`, `QA-WAVE1-OPRYDNING` fully readable. Current block **48 px**. Clock digits **89.6 px**. |
| 1920×1080 presentation | Fullscreen entered. Same readable names, current block and clock. No overlap. |
| 1440 Klassetilstand day plan | Split **1352 px**. Clock **414 px**. No title overlap. All three names readable. |
| 1440 stations, studio | Clock **354 px** in a **354 px** column. No card or chip overlap. 28 names readable. |
| 1920 stations, studio | Clock **420 px**. No card overlap. 28 names readable. |
| 1920 stations, Klassetilstand | Clock above the cards. No card overlap. 28 names present. |
| 390×844 Klassetilstand | Current block, clock, and all three block names readable. Start / Nulstil / Fuld skærm usable. |
| Day-plan reload | Title and three blocks restored. |
| Timer start / pause / reset | Start reduced remaining time; pause held `9780` ms; reset returned `00:12` idle; reload kept `00:12` idle. |
| Stations save / reload | Custom station name and 28 names restored. |

## Automated checks

| Check | Result |
|---|---|
| `npm run typecheck` | PASS |
| `npm test` | PASS, **2 + 179** |
| `NODE_ENV=production npm run build` | PASS |
| Production build hash (`.output`, 281 files) | `b829e29d2a84c0ddaaea04afef992b392fca331e228379816f4940986118953c` |
| Secret scan of the diff | no live secrets |
| GitHub CI on `ba5642d` | PASS, [Eduars CI #52590638726](https://github.com/NorthstarApS/eduars-platform/actions/runs/52590638726) |
| GitHub CI on report tip `af105e3` | PASS, [Eduars CI #52591897190](https://github.com/NorthstarApS/eduars-platform/actions/runs/52591897190) |

Browser: Playwright, Chromium `/usr/bin/chromium-browser`, production server on `127.0.0.1:5308`. Viewports 1920×1080, 1440×900 and 390×844.

## Limits

- Independent maturity was not edited.
- This branch is not release-ready.
- Frozen RC2 was not modified.
- `/klasse/dagsplan/` is still not a separate route; Dagsplan remains a Tidstager tab.
