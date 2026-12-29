# GrokBuild wave 1 — Dagsplan, Timer, Stationer

**Date:** 29 December 2026  
**Role:** Developer implementation and developer testing only  
**Branch:** `feature/grokbuild-wave1-dayplan-timer`  
**Base:** frozen RC2 `release/2026-12-29-rc2` @ `a1ceee0d31fb08b98dadb92f76bb636db13397c0`  
**Worktree:** `/mnt/ai-data2/eduars/worktrees/feature-grokbuild-wave1-dayplan-timer`  
**Status:** `NOT_RELEASE_READY`. This work does not raise independent maturity, does not mark any module level 5/6, and does not recommend a `develop` or `main` merge.

Secrets, passwords, connection strings, and `.env` values are omitted.

Independent QA of RC2 remains **TEST_CANDIDATE_HOLD / NOT_RELEASE_READY**. Report: `/mnt/ai-data2/eduars/reports/qa-rc2-2026-12-29/INDEPENDENT_QA_REPORT.md`. Independent maturity baseline `/mnt/ai-data2/eduars/qa/independent-2026-12-29/EDUARS_MODULE_MATURITY.md` was not edited.

## Fetch and isolation

Fetch was done first with `sudo -n git -c safe.directory='*'`. After fetch, `origin/release/2026-12-29-rc2` was still `a1ceee0d31fb08b98dadb92f76bb636db13397c0`. The RC2 worktree was left at that tip. Main repo stayed on `main`. `develop` stayed `04ff730833cd24611d1c8087bc0447796108a236`.

| Item | Value |
|---|---|
| Database | `eduars_grokbuild_wave1` |
| Port | `127.0.0.1:5306` (confirmed free before start) |
| Mail | `EDUARS_MAIL_TRANSPORT=local` |
| Staging env | `EDUARS_NO_STAGING_ENV=1` |
| Env file | outside the repo, mode 600 |
| Users | synthetic `@example.test` |
| QA baseline | `127.0.0.1:4391` remained listening, `/api/health` 200 |
| Staging | `eduars-platform-staging.service` inactive; 4188 not used |
| Numio / `orchestration.db` | untouched |

## Did Dagsplan exist?

**Yes.** There is no separate `/klasse/dagsplan/` route (HTTP 404). The real teaching surface is the Tidstager tab **Dagsplan**:

- Route: `/da-dk/klasse/tidstager/` then tab `Dagsplan`
- Deep link added on this branch: `/da-dk/klasse/tidstager/#dagsplan`
- Engine: `Schedule` in `TimerStudio.tsx`, `scheduleSnapshot` in `timer.ts`
- Board widget `schedule` also exists on Klassetavle and already persisted with the board

On RC2 the Tidstager Dagsplan could edit blocks and run a clock, but blocks lived only in React state. Reload, tab change, and server restart lost the day. That is not a teaching day plan.

## What was implemented

1. **Persisted day plans** in workspace snapshot field `dayPlans`, keyed by class id. Teachers can name the day, edit/add/remove blocks, save, reopen, and keep the plan after server restart and a fresh login.
2. **Countdown reset and +1 min** now write `teaching.timer`, so reset no longer restored a previous running clock after reload.
3. **Timer clock** ticks from timestamps, uses a worker plus `visibilitychange`/`focus`, and fires a Web Audio beep plus optional speech when the countdown finishes.
4. Station cards expose `data-station-name` / `data-station-team` for assignment checks. Existing station-plan persistence was kept.

Already verified RC2 behaviours were smoke-checked on this branch: board favourite, groups save, seating 28 names at 390 px (12.00 px), wheel marker match, live lesson start with a join code.

## Developer checks

| Check | Result |
|---|---|
| `npm run typecheck` | PASS |
| `npm test` | PASS, **2 + 178** |
| `NODE_ENV=production npm run build` | PASS |
| Production build hash (`.output`, 281 files) | `b08ec77e99bf4ee6dce4d617b1e8a796cf34b0e553baafc0405fb3319c413630` |
| GitHub CI on `d390c22` | PASS, [Eduars CI #52585776509](https://github.com/NorthstarApS/eduars-platform/actions/runs/52585776509) |
| GitHub CI on report tip `24ac734` | PASS, [Eduars CI #52586256663](https://github.com/NorthstarApS/eduars-platform/actions/runs/52586256663) |
| Secret scan of the diff | no live secrets |

Browser: Playwright, Chromium `/usr/bin/chromium-browser`, production server on `127.0.0.1:5306`. Viewports 1920×1080 and 390×844.

## Per-module developer results

These are developer results only. Independent maturity is unchanged.

### Dagsplan

| Check | Result | Evidence |
|---|---|---|
| Actual route found | PASS | Tidstager tab Dagsplan; `#dagsplan`; `/klasse/dagsplan/` 404 |
| Create named day and blocks | PASS | `WAVE1-DAGSPLAN-TIRSDAG`, `WAVE1-SAMLING` 2 min, `WAVE1-VAERKSTED` 3 min |
| Save | PASS | Save pill Gemt; snapshot `dayPlans` stored the title and blocks |
| Reopen after reload | PASS | Title and current block restored |
| Survive server restart and fresh login | PASS | Same title and `WAVE1-SAMLING` after restart |
| Classroom 1920 | PASS | Current block 48 px; day-plan clock 89.6 px |

### Timer / Tidstager

| Check | Result | Evidence |
|---|---|---|
| Start | PASS | 00:12 → 00:09 after about 2 s |
| Pause | PASS | Remaining stayed 9787 ms across 1.6 s |
| Reset | PASS | Returned to 00:12 |
| Classroom 1920×1080 | PASS | Clock digits **176 px** |
| Presentation / fullscreen 1920 | PASS | Clock digits **176 px** |
| 390 px | PASS | Clock digits **62.4 px** |
| Completion sound on a visible page | PASS | Web Audio beep started; speech synthesis spoke `Færdig` |
| Background / frozen page | PASS with limit | Headless Chromium never set `document.hidden` (no X display). CDP `Page.setWebLifecycleState frozen` was used. After 8 s and resume, remaining was 00:00. Beep and `Færdig` were observed after resume. A real second OS window was not available. |

Sound is claimed only because the browser probe recorded both oscillator start and `speechSynthesis.speak("Færdig")`.

### Stationer

Teaching journey: saved groups → stations → student assignment visible → save → reload → restart.

| Check | Result | Evidence |
|---|---|---|
| Saved groups used | PASS | Composition `WAVE1-Hold-28` |
| 28 student names on station cards | PASS | Four stations, 28 unique `Elev NN` |
| Custom station name | PASS | `WAVE1-Station-Nord` |
| Reload | PASS | Name and teams restored |
| Server restart + fresh login | PASS | Same station name and 28 assigned students |
| 390 px chips | PASS | 56 chips (current + next), min 16.32 px |

### Smoke of already verified RC2 behaviours

| Check | Result |
|---|---|
| Board favourite Overskrift persists reload | PASS |
| Groups mix and save | PASS |
| Seating 28 names at 390 px, visual 12.00 px | PASS |
| Name wheel selected `Elev 11` matches marker | PASS |
| Live lesson start shows a join code | PASS (short smoke, not a new 35-student independent run) |

## Commits

- `d390c2298a547eef35d041c5874ca67f0aba7f9b` — persist day plans and harden classroom timer alerts
- `24ac734593feb1cd4ae8c0f33db4fe9bbd233fca` plus this CI note — developer report

RC2, `develop`, and `main` were not updated.

## Limits

- Independent QA has not retested this branch.
- `/klasse/dagsplan/` is still not a separate route; Dagsplan remains a Tidstager tab.
- Background-tab behaviour was measured with Chromium frozen lifecycle because this host has no display for a second real window.
- OIDC remains blocked on RC2.
- This branch is not release-ready.
