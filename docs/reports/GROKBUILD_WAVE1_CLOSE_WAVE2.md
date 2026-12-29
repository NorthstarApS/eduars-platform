# GrokBuild wave 1 leftovers and wave 2 student interaction — 2026-12-29

**Date:** 29 December 2026  
**Role:** Developer implementation and developer testing only  
**Branch:** `feature/grokbuild-wave1-close-wave2`  
**Implementation commit:** `e6277534aeaae04ff8a102117c4a1e3d40451607`  
**Report tip:** `1bfe6749dcc6ab2931e28b4a464b48e05995c108`  
**Base:** `fix/grokbuild-dayplan-clock-overlap` @ `d1f0e393f0e4b97df1e527f10f42ae52fe40879b`  
**Worktree:** `/mnt/ai-data2/eduars/worktrees/grokbuild-wave1-close-wave2`  
**Status:** `NOT_RELEASE_READY`. This work does not raise independent maturity, does not mark any module level 5/6, and does not recommend a `develop` or `main` merge. Developer smoke on this branch is not independent QA.

Secrets, passwords, connection strings, and `.env` values are omitted.

Independent QA of wave 1 remains **INDEPENDENT_QA_HOLD / NOT_RELEASE_READY** on `2d3e788`, with timer sound and background catch-up **UNVERIFIED**. Report: `/mnt/ai-data2/eduars/reports/qa-grokbuild-wave1-dayplan-timer-2026-12-29/INDEPENDENT_QA_REPORT.md`. Independent QA of the clock-overlap fix remains **INDEPENDENT_QA_PASS / NOT_RELEASE_READY** on `d1f0e39`. Director verification: **VERIFIED_PASS**. Independent maturity baseline `/mnt/ai-data2/eduars/qa/independent-2026-12-29/EDUARS_MODULE_MATURITY.md` and bug register were not edited.

## Fetch and isolation

Fetch was done first with `sudo -n git -c safe.directory='*'`. After fetch, `origin/fix/grokbuild-dayplan-clock-overlap` was still `d1f0e393f0e4b97df1e527f10f42ae52fe40879b`. The new branch was created from that commit.

| Item | Value |
|---|---|
| Database | `eduars_dev_wave1_close_wave2` |
| Port | `127.0.0.1:5310` (confirmed free before start; stopped after smoke) |
| Mail | `EDUARS_MAIL_TRANSPORT=local` |
| Staging env | `EDUARS_NO_STAGING_ENV=1` |
| Env file | outside the repo, mode 600 |
| Users | synthetic `@example.test` |
| QA baseline | `127.0.0.1:4391` remained listening, `/api/health` 200; not restarted or reused |
| Staging | `eduars-platform-staging.service` inactive; 4188 not used |
| Main repo | stayed on `main` `eac36a8c69e26df6e2e73c0d6bcaa6884e92c153` |
| `develop` | `04ff730833cd24611d1c8087bc0447796108a236` |
| RC2 | `a1ceee0d31fb08b98dadb92f76bb636db13397c0`, clean |
| Clock-overlap developer worktree | `d1f0e39`, clean; read only |
| Numio ports 4390/5180/4295/4297/4298 | untouched |
| Heartbeat files | `eduars-status.json`, `eduars-qa-independent.json`, `eduars-orchestration.json` not overwritten by this work |

## Wave 1 leftovers

Independent QA of `2d3e788` left two items UNVERIFIED: timer completion sound, and background/visibility catch-up. Headless Chromium on this host still cannot hide a tab (`document.hidden` stayed `false`). This pass therefore made both leftovers independently testable and added timestamp catch-up plus regression tests. Independent QA must still retest them.

### Timer sound

User path:

1. Open `/da-dk/klasse/tidstager/`
2. Unlock audio with **Afspil testlyd** (`data-timer-sound-test`)
3. Start, pause, and let a short countdown finish
4. Read `data-timer-sound`, `data-timer-sound-peak`, and `data-timer-sound-beep` on the document element and on the SoundProbe line

Cues are distinct Web Audio tones: start, pause, end, alert, test. Completion plays alert then end, and still speaks **Færdig** when voice is on. An `AnalyserNode` records the peak so a later QA run can measure that a tone was generated even when the host has no capture device.

Developer smoke on production `127.0.0.1:5310`, Chromium `/usr/bin/chromium-browser`:

| Cue | Peak | Beep |
|---|---|---|
| test | 0.1016 | true |
| start | 0.1016 | true |
| pause | 0.0859 | true |
| alert at 00:00 **Færdig** | 0.2500 | true |

This is generated-audio evidence. It is not a human listening test, and it is not independent QA.

### Background catch-up

Countdown remaining time is `endsAt - now`. Day-plan current block and remaining time come from `scheduleSnapshot` / `catchUpSchedule`. `useNow` ticks from `visibilitychange`, `pageshow`, `focus`, and `resume`, and a worker interval continues while the page is running. Returning to a visible page therefore recomputes remaining time and the current block from timestamps.

Developer smoke waited 3.5 s after bringing a second page to the front:

| Check | Result | Detail |
|---|---|---|
| Timer remaining drop | PASS_WITH_LIMIT | 11597 ms → 7788 ms, drop 3809 ms |
| Day-plan remaining drop, block still `WAVECLOSE-SAMLING` | PASS_WITH_LIMIT | 59597 ms → 55789 ms, drop 3808 ms |
| Headless hide | limit | `document.hidden=false`, `visibilityState=visible` |

Unit tests cover hidden-gap countdown completion and day-plan block advance. Independent QA still needs a real hidden tab or OS window.

### Clock overlap

The 1920×1080 Klassetilstand clock-overlap fix was remeasured, not reopened. Clock right edge 671.84; titles `WAVECLOSE-SAMLING` and `WAVECLOSE-VAERKSTED` overlap area 0.

## Wave 2 student interaction — developer smoke

This pass did **not** run a 35-student live teaching journey. RC2 already contains the independently verified 35-student lesson on `70b163d`. The checks below are isolated developer smoke with one teacher, one student profile, and synthetic names.

Highest-risk live defects fixed on this branch:

- Incomplete or invalid live payloads are rejected with `invalid-event` before any event is written.
- `RoomLobby` republishes the live payload when the handle or payload JSON changes, so typing-race text stays in sync.
- Student typing restores the last progress `text` after reload.

| Module | Teacher start from UI | Student join/submit | Teacher live result | Notes |
|---|---|---|---|---|
| Quiz | PASS, room `ARJ2AR`, `WAVECLOSE-QUIZ` | PASS, saw `WAVECLOSE-Q1` without **Næste** | PASS, live answer count | smoke, one student |
| Klassevæg | PASS, room `2LFPQE` | PASS, `WAVECLOSE-WALL note` via **Send til læreren** | PASS, teacher saw the note; one note approved | smoke |
| Afstemning | PASS, room `VX8PSJ` | PASS, voted **Ja** | PASS, `Stemmer:` ≥ 1 | smoke |
| Ordsky | PASS, room `KGUGE3` | PASS, sent `sammen` | PASS, teacher saw `sammen` | smoke |
| Exit ticket | PASS, room `S4QVFE` | PASS, sent `WAVECLOSE-EXIT svar` | PASS, teacher saw `WAVECLOSE-EXIT` | smoke |
| Skriveræs | PASS, room `4TF2KA` | PASS, typed 12 characters | PASS, teacher saw `Elev 03`; reload restored `Lyset falder` | smoke |

Persistence and isolation smoke:

| Check | Result |
|---|---|
| Teacher A reload snapshot keeps `WAVECLOSE-KLASSE-A`, quizzes, one approved wall note | PASS |
| Fresh browser profile, real login, recover class and `WAVECLOSE-QUIZ` | PASS |
| Teacher B does not see teacher A class | PASS |
| Unauthenticated `/api/workspace` | 401 |
| Joined student empty answer / bad option | 400 `invalid-event`; valid answer 200 |
| Quiz **Spil** visible at 1366×768, 1920×1080, 390×844 | PASS |

Smoke summary: 29 recorded checks, 0 FAIL, 2 PASS_WITH_LIMIT. Evidence: `/mnt/ai-data2/eduars/reports/grokbuild-wave1-close-wave2-2026-12-29/`.

## Existing branches

Investigated, not duplicated. Only already-contained verified work remains in this lineage.

| Branch | Tip | Action |
|---|---|---|
| `fix/grokbuild-live-delivery` | `77f61c0` | already ancestor of `d1f0e39`; not remerged |
| `integrate/grokbuild-qa-verified-20261229` | `92d5372` | already ancestor of `d1f0e39`; not remerged |
| `integrate/grokbuild-phase2-claude-live` | `5673d6e` | already ancestor of `d1f0e39`; not remerged |
| `feature/grokbuild-live-35-lesson` | `70b163d` | already ancestor of `d1f0e39`; not remerged |
| `feature/phase2-oidc-login` | `aadad7f` | not in this lineage; OIDC client secrets absent from process env; blocked; no credentials invented |
| `feature/phase2-dnd-board-seating` | local `6a5558a` | not on `origin` after fetch; not in `d1f0e39`; not independently QA-approved; not merged |
| `feature/phase2-realtime-loadtest` | `20d7a55` | not in `d1f0e39`; load harness, not a verified product fix; not merged |

No newer verified product branch was merged.

## Automated checks

| Check | Result |
|---|---|
| `npm run typecheck` | PASS |
| `npm test` | PASS, **2 + 184** |
| `NODE_ENV=production npm run build` | PASS |
| Production build used for smoke (`.output`, 281 files) | `19e3dc6b4f9d1975b1c8ed1e752e25632d62ed70a47e50650b35add4529a2594` |
| Later rebuild hash after report logging | `c854dd32a3d5010212714233959fe8a713d4f69dc931f152de5ec29ca13c52ec` |
| Secret scan of the product diff | no live secrets |
| GitHub CI on `e627753` | PASS, [Eduars CI #46 / 52600821574](https://github.com/NorthstarApS/eduars-platform/actions/runs/52600821574) |
| GitHub CI on report tip `1bfe674` | PASS, [Eduars CI #47 / 52601517134](https://github.com/NorthstarApS/eduars-platform/actions/runs/52601517134) |

Focused regression tests: `tests/wave1-close-wave2.test.ts` (countdown catch-up, day-plan catch-up, sound/catch-up hooks, incomplete live payloads, lobby/typing restore). `tests/p0-5-live-rooms.test.ts` now expects distinct answers after `q`/`qIndex` normalisation.

Browser: Playwright, Chromium `/usr/bin/chromium-browser`, production server on `127.0.0.1:5310`. After smoke the server was stopped. Port 5310 is not listening.

## Remaining work

- Independent QA of this branch, including a real hidden-tab catch-up and a listening or capture check of timer sound.
- Full 35-student live journey was not re-run on this branch.
- Wave 2 smoke did not separately measure 1366/1920/mobile for Klassevæg, Afstemning, Ordsky, Exit ticket, or Skriveræs.
- Fresh-login recovery was smoked for class and quiz material; wall/poll/cloud/exit/typing materials were not each recovered after a fresh login.
- Teacher reload of each live room after the activities was not a separate smoke step.
- OIDC remains blocked while client secrets are absent.
- DnD/board seating `6a5558a` remains unmerged and not independently QA-approved.
- Independent maturity, RC2 freeze, `develop`, and `main` are unchanged.
- This branch is **NOT_RELEASE_READY**.

## Evidence index

Copied to `/mnt/ai-data2/eduars/reports/grokbuild-wave1-close-wave2-2026-12-29/`:

- `evidence/smoke.json`, `evidence/smoke.mjs`, `evidence/joined-invalid-payload.json`
- `logs/typecheck.log`, `logs/npm-test.log`, `logs/build.log`, `logs/build-hash.log`, `logs/server-5310.log`
- `screenshots/` timer, day-plan, quiz, wall, typing, fresh login, viewports
