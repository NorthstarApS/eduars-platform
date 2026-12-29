# GrokBuild: live student disconnect detection — 2026-12-29

**Date:** 29 December 2026  
**Role:** Developer implementation and developer testing only  
**Branch:** `fix/grokbuild-live-disconnect`  
**Base:** frozen independently QA-verified commit `a79cde871701d4d66c7a1a7583acd59e1bfeb535`  
**Worktree:** `/mnt/ai-data2/eduars/worktrees/grokbuild-live-disconnect`  
**Status:** Developer-tested. **NOT_RELEASE_READY**. This work does not raise maturity, does not mark any module release-ready, and does not recommend a `develop` or `main` merge. Independent QA must retest later.

Secrets, passwords, connection strings, and `.env` values are omitted.

Independent QA and Director verification of `a79cde8` recorded **JOURNEY_VERIFIED_WITH_RESIDUAL**. The residual was that a joined Chromium student could go offline or close the page while the teacher still saw 35 connected. Disconnect became visible only after a hidden `POST /api/live/leave`. The student UI had no leave control. `connected` flipped only in `leaveStudent`.

## Isolation

| Item | Value |
|---|---|
| Database | `eduars_dev_live_disconnect` |
| Port | `127.0.0.1:5314` (confirmed free before start) |
| Mail | `EDUARS_MAIL_TRANSPORT=local` |
| Staging env | `EDUARS_NO_STAGING_ENV=1` |
| Env file | outside the repo, mode 600 |
| Users | synthetic `@example.test` teachers and nicknames `Elev 01`–`Elev 35` |
| Browser | `/usr/bin/chromium-browser` via Playwright |
| QA baseline | `127.0.0.1:4391` / `eduars_qa_indep_20261229` remained listening, `/api/health` 200; not restarted or reused |
| Staging | `eduars-platform-staging.service` inactive; 4188 not used |
| Main repo | stayed on `main` `eac36a8c69e26df6e2e73c0d6bcaa6884e92c153` |
| Numio ports 4390/5180/4295/4297/4298 | untouched |
| Heartbeat files | `eduars-status.json`, `eduars-qa-independent.json`, `eduars-orchestration.json` not overwritten |

## What changed

Browser students now heartbeat while the join page is open. The teacher poll expires a heartbeating student after 10 seconds of silence. Page close sends leave with `sendBeacon`. A visible **Forlad rummet** control is on the student page. HTTP students that never heartbeat stay connected, so the verified 35-student mix of Chromium plus HTTP joins is unchanged.

| Area | Change |
|---|---|
| `src/lib/classroom/rooms.ts` | Presence heartbeat, 10 s timeout, leave/timeout marks `connected: false` without removing the student |
| `src/lib/classroom/room-api.ts` and HTTP poll | Optional `studentId` records a heartbeat |
| `src/components/classroom/StudentJoin.tsx` | Heartbeat poll, `pagehide`/`beforeunload` leave, offline/online restore, visible leave |
| `src/components/classroom/LessonLive.tsx` | Teacher bar shows connected count and disconnected names |
| `src/routes/api/live/leave.ts` | Incomplete leave payload returns HTTP 400 `bad-request` |
| `tests/p2-live-disconnect.test.ts` | Timeout, HTTP non-heartbeat, leave, reconnect identity, incomplete payload, UI source checks |

Reconnect still uses the same student id by stored id or nickname. Activity events stay on that id. Incomplete answer payloads still return `invalid-event` and do not overwrite a stored answer.

## What was real UI vs HTTP simulation

| Actor | Method |
|---|---|
| Teacher | Real Chromium UI: register/verify, login, class, quiz, lesson create/start, Videre |
| Student Elev 01 | Real Chromium UI on `/deltag/<kode>/`: join, answer, offline, page close, nickname rejoin |
| Students Elev 02–Elev 35 | HTTP `/api/live/join` from `127.0.0.1` |
| Disconnect observation | Teacher Chromium UI text in the lesson room bar |
| Incomplete payload | HTTP `POST /api/live/event` and `POST /api/live/leave` |

The built-in teacher buttons **Tilslut 35 elever** and **Lad 35 elever svare** were not used. No smoke step called `POST /api/live/leave` to fake a disconnect.

## Developer smoke

Measured room: `EPJHDN`. Student id: `el_2K78K2GW`. Presence timeout: 10 seconds.

| Probe | Result | Evidence |
|---|---|---|
| Student join and visible leave | **PASS** | Real Chromium. Leave control **Forlad rummet** visible. |
| Quiz answer | **PASS** | Real Chromium answered `4`. Teacher UI **Svar: 1**. |
| Passive Chromium offline, no leave API | **PASS** | `context.setOffline(true)`. After 10805 ms teacher UI: `Elever i rummet (1 · 0 forbundet · Elev 01 afbrudt)`. Room stayed at 1 student. |
| Offline reconnect | **PASS** | Same Chromium context back online. Same student id. Teacher UI returned to `Elever i rummet (1)`. Stored answer **Svar sendt** still visible. |
| Page close, no leave API from the harness | **PASS** | `page.close()`. After 948 ms teacher UI: `Elever i rummet (1 · 0 forbundet · Elev 01 afbrudt)`. |
| Page-close reconnect | **PASS** | New Chromium page, nickname `Elev 01`, same id `el_2K78K2GW` in 1672 ms. Quiz answer restored. Still 1 student. |
| Short 35-student smoke | **PASS** | 1 Chromium student + 34 HTTP joins. 35/35 connected. Shared IP, 0 join errors. |
| Incomplete answer | **PASS** | HTTP 400 `invalid-event`. Stored answers remained 1. |
| Incomplete leave | **PASS** | HTTP 400 `bad-request`. |
| 35-student Chromium offline | **PASS** | Teacher UI: `Elever i rummet (35 · 34 forbundet · Elev 01 afbrudt)`. HTTP students stayed connected. |
| 35-student reconnect | **PASS** | Same id. Teacher UI: `Elever i rummet (35)`. |
| Teacher continues | **PASS** | **Videre** moved the lesson to Ordsky. Student UI showed **Send ord**. |

First smoke pass detected the server disconnect, but the harness read the teacher bar before the next teacher poll. Later passes reused leftover room `FHJFEN` with 35 students. The passing measurement is the fresh-room rerun on `EPJHDN`.

## Automated checks

| Check | Result |
|---|---|
| `npm run typecheck` | Passed |
| `npm test` | 2 + 192 passed, 0 failed |
| `NODE_ENV=production npm run build` | Passed |
| Public GitHub Actions | Eduars CI run `52613548795` on `88ebbcb` completed successfully |

## Residuals for independent QA

- HTTP students that never heartbeat stay connected until an explicit leave. That keeps the verified 35-student HTTP fill from timing out.
- Presence timeout is 10 seconds after the last browser heartbeat. Teacher UI updates on the next teacher poll, about 1 second later.
- Student identity is still stored in `sessionStorage`, which is per tab. A new tab shows the join form. Re-entering the same nickname reconnects the same student id.
- Quiz overlay still shows a simple student total. The lesson room bar is the connected-count surface.
- This developer run is not independent QA. Concurrent classes, restart recovery, and the full 13-step journey were not re-run as a complete independent journey in this pass.

## Evidence

Directory: `/mnt/ai-data2/eduars/reports/grokbuild-live-disconnect-2026-12-29/`

- `evidence/developer-smoke.mjs`, `evidence/developer-smoke.json`
- earlier harness logs: `logs/developer-smoke-first-pass.log`, `logs/developer-smoke-second-pass.log`, `logs/developer-smoke-third-pass.log`
- `logs/typecheck.log`, `logs/npm-test.log`, `logs/build.log`, `logs/migrate.log`, `logs/server-5314.log`
- `screenshots/`

## Verdict

Developer fix for the confirmed disconnect residual: **PASS / NOT_RELEASE_READY**.

Do not merge to `develop` or `main`. Do not raise maturity. Independent QA must retest passive offline, page close, reconnect identity, the 35-student journey, quiz scoring, wall/poll/cloud/exit, concurrent classes, shared school IP, incomplete payloads, and restart recovery.
