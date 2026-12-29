# GrokBuild: 35-student live teaching journey — 2026-12-29

**Date:** 29 December 2026  
**Role:** Developer implementation and developer testing only  
**Branch:** `feature/grokbuild-live-35-journey`  
**Base:** frozen independently QA-passed commit `afc468bdc1f6396000886912ae9325b38c66e2a8` on `feature/grokbuild-wave1-close-wave2`  
**Worktree:** `/mnt/ai-data2/eduars/worktrees/grokbuild-live-35-journey`  
**Status:** Developer-tested. **NOT_RELEASE_READY**. This work does not raise maturity, does not mark any module release-ready, and does not recommend a `develop` or `main` merge. Independent QA must retest later.

Secrets, passwords, connection strings, and `.env` values are omitted.

The frozen commit already contained the earlier 35-student lesson-room fixes from `feature/grokbuild-live-35-lesson`. Wave 2 on `afc468b` had only been smoked with 3 synthetic students. This pass ran the full teaching journey against that frozen code. No product defect blocked the journey, so no live-room feature work was added. Regression coverage was extended for reconnect identity and incomplete-answer rejection.

## Isolation

| Item | Value |
|---|---|
| Database | `eduars_dev_live35_journey` |
| Port | `127.0.0.1:5312` (confirmed free before start) |
| Mail | `EDUARS_MAIL_TRANSPORT=local` |
| Staging env | `EDUARS_NO_STAGING_ENV=1` |
| Env file | outside the repo, mode 600 |
| Users | synthetic `@example.test` teachers and nicknames `Elev 01`–`Elev 35` |
| Browser | `/usr/bin/chromium-browser` via Playwright |
| QA baseline | `127.0.0.1:4391` / `eduars_qa_indep_20261229` remained listening, `/api/health` 200; not restarted or reused |
| Staging | `eduars-platform-staging.service` inactive; 4188 not used |
| Main repo | stayed on `main` `eac36a8c69e26df6e2e73c0d6bcaa6884e92c153` |
| `develop` | `04ff730833cd24611d1c8087bc0447796108a236` |
| RC2 | `a1ceee0d31fb08b98dadb92f76bb636db13397c0`, not mutated |
| Numio ports 4390/5180/4295/4297/4298 | untouched |
| Heartbeat files | `eduars-status.json`, `eduars-qa-independent.json`, `eduars-orchestration.json` not overwritten |

Fetch was done first with `sudo -n git -c safe.directory='*'`. After fetch, `origin/feature/grokbuild-wave1-close-wave2` was still `afc468bdc1f6396000886912ae9325b38c66e2a8`.

## What was real UI vs HTTP simulation

All 35 students were not real browsers.

| Actor | Method |
|---|---|
| Teacher A | Real Chromium UI: login, class, quiz, lesson create/start, Videre, wall moderation, poll, word cloud, exit ticket, Afslut lektion |
| Teacher B and teacher C | Real Chromium UI for concurrent class start |
| Class A students Elev 01–Elev 04 | Real Chromium pages on `/deltag/<kode>/` |
| Reconnecting student Elev 01 | Real Chromium UI: leave, new page, nickname join, restored activity |
| Separate-profile reopen | New Chromium context, cookie count 0, real login, not a copied session |
| Class A students Elev 05–Elev 35 | HTTP `/api/live/join` and `/api/live/event` from the same address |
| Class B | 1 real browser student + 34 HTTP students |
| Class C | 1 real browser student + 11 HTTP students |

The built-in teacher buttons **Tilslut 35 elever** and **Lad 35 elever svare** were not used as journey evidence. 35 HTTP joins alone were not treated as a finished teaching scenario.

## First run against frozen code

Production build of `afc468b` on `127.0.0.1:5312`. Room `7D9MKE` is the measured second-pass lesson after harness waits were corrected. The first pass already completed teaching actions, but four checks were invalid:

- Browser student identity was read before `sessionStorage` was written, so leave and the incomplete-payload probe used a missing student id.
- Wall moderation started before all 35 pending notes were visible.
- Restart health was sampled before the new process accepted connections.
- The second-pass wall FAIL was leftover approved notes from the first pass on the same teacher account, not a failed reject of the current notes.

Those items were retested. Product code was not changed.

## The 13-step journey

Measured lesson: `GB-JOURNEY-LEKTION`, room `7D9MKE`. Concurrent rooms: B `7CK856`, C `65TH7G`.

| Step | Result | Evidence |
|---|---|---|
| 1. Teacher creates a lesson | **PASS** | Teacher UI created class `GB-JOURNEY-KLASSE-A`, quiz `GB-JOURNEY-QUIZ`, and lesson `GB-JOURNEY-LEKTION` with quiz, wall, poll, word cloud and exit ticket. Start 143 ms. No board required. |
| 2. 35 students join | **PASS** | 35/35 in room. 4 Chromium joins p50 915 ms, p95 923 ms. 31 HTTP joins p50 9 ms, p95 12 ms, max 14 ms, 0 errors. All 4 browser students saw `GB-JOURNEY-Q1 Hvad er 2+2?` without **Næste**. |
| 3. Quiz with actual answers | **PASS** | Teacher UI: **Svar: 32** on `4`, **Svar: 3** on `3`. DB latest answers: **32 correct**, **3 incorrect**. HTTP answers p50 5 ms, p95 6 ms. Browser answers p50 18 ms. |
| 4. Class wall with notes and moderation | **PASS** after retest | Full journey stored 35 notes. Retest room `S4FB5C`: teacher UI showed 35 pending `GB-JOURNEY-RETEST-WALL-*` notes, rejected Elev 34 and Elev 35, approved the other 33. Snapshot revision 38 kept 33 approved retest notes and 0 pending retest notes. |
| 5. Poll | **PASS** | Full journey stored 35 votes, 29 / 6. Teacher UI retest room `G7BVRV` showed **Stemmer: 29** and **Stemmer: 6**. HTTP votes p50 14 ms, p95 26 ms. |
| 6. Word cloud | **PASS** | 35 words. Teacher UI showed `sammen`, `lytte`, `forklare`, `pause`, `oeve`. HTTP words p50 21 ms, p95 27 ms. |
| 7. Exit ticket | **PASS** | 35 exit answers after reconnect. Teacher UI showed incoming answers. HTTP exit p50 21 ms, p95 34 ms. |
| 8. One student loses connection | **PASS** | `POST /api/live/leave` for Elev 01 returned 200 in 23 ms. Room stayed at 35 students, 34 connected. Teacher UI: `Elever i rummet (35 · 34 forbundet)`. |
| 9. That student reconnects | **PASS** | Full journey restored the same student id in 772 ms, still 35 students. Dedicated real-UI retest: new page showed the join form, nickname `Elev 01` restored student `el_GU5HB6U3`, activity **Send ord** visible, 866 ms. |
| 10. Teacher continues teaching | **PASS** | After reconnect the lesson advanced to exit ticket with prompt `GB-JOURNEY-EXIT Hvad tager du med?`. |
| 11. Lesson ends | **PASS** | **Afslut lektion** returned the teacher to lesson flow. Save pill **Gemt**. |
| 12. Results are saved | **PASS** | `teaching_runs` for the measured lesson = `ended`. Snapshot contained `GB-JOURNEY-LEKTION` and quiz reports with `answerCount` 35. Live events for `7D9MKE`: 35 join, 35 answer, 35 note, 35 vote, 35 word, 35 exit, 1 leave, 2 reconnect. |
| 13. Lesson reopened in a separate browser profile with fresh login | **PASS** | New Chromium context, cookie count 0, real login 1789 ms, not a copied session. Lesson and reports `GB-JOURNEY-QUIZ: 1 spørgsmål · 35 svar` were visible. |

## Extra load and recovery

| Control | Result | Measurement |
|---|---|---|
| Several concurrent classes | **PASS** | A `7D9MKE` 35 students, B `7CK856` 35 students, C `65TH7G` 12 students at the same time. Rooms distinct. B HTTP joins p50 7 ms, p95 9 ms. C HTTP joins p50 3 ms, p95 11 ms. Browser students in B and C saw their own Q1. |
| Shared school IP | **PASS** | All joins and answers from `127.0.0.1` with `EDUARS_TRUST_PROXY=false`. **0 × 429**. |
| Interrupted connection | **PASS** with residual | Teacher Chromium offline 1.5 s, then online. Class A still had 35 students. Student Chromium offline did **not** change the connected count until leave was recorded. |
| Server restart | **PASS** | SIGTERM and new process on **this** server only. Restart script health 306 ms. Room B still had 35 students and 35 answers. Room C still had 12 students. |

## Response times, error rates, correct answers

Teaching-path HTTP on the measured second pass: **300 / 300 = 200**.

The journey harness also recorded:

- 1 × 400 for the intentional incomplete answer probe (`invalid-event`; event count unchanged)
- 1 × 0 for one health sample during restart, followed by HTTP 200

Those two samples are not teaching-path failures. Shared-IP 429 count: **0**.

| Bucket | n | p50 ms | p95 ms | max ms |
|---|---|---|---|---|
| HTTP join A | 31 | 9 | 12 | 14 |
| HTTP join B | 34 | 7 | 9 | 11 |
| HTTP join C | 11 | 3 | 11 | 11 |
| HTTP answer A | 31 | 5 | 6 | 9 |
| HTTP note A | 31 | 14 | 19 | 20 |
| HTTP vote A | 31 | 14 | 26 | 34 |
| HTTP word A | 31 | 21 | 27 | 44 |
| HTTP exit A | 31 | 21 | 34 | 39 |
| Poll | 32 | 3 | 6 | 13 |
| Browser join | 4 | 915 | 923 | 923 |
| Lesson start | 1 | 143 | 143 | 143 |
| Leave | 1 | 23 | 23 | 23 |
| Reconnect real UI | 1 | 866 | 866 | 866 |
| Reopen login | 1 | 1789 | 1789 | 1789 |
| Restart health | 1 | 306 | 306 | 306 |

Quiz `GB-JOURNEY-QUIZ`, correct option index 1 (`4`):

| Source | Correct | Incorrect | Total |
|---|---|---|---|
| Teacher UI | 32 | 3 | 35 |
| `live_session_events` latest answers | 32 | 3 | 35 |

Incomplete payload during the live lesson: HTTP 400 `invalid-event`, events 35 → 35.

## Automated checks

| Check | Result |
|---|---|
| `npm run typecheck` | Passed |
| `npm test` | 2 + 186 passed, 0 failed |
| `NODE_ENV=production npm run build` | Passed |
| Public GitHub Actions | Eduars CI run `52607983108` on `bfc4123` completed successfully |

Regression added in `tests/p2-live-35-lesson.test.ts`:

- a disconnected student reconnects with the same id and the class stays at 35
- an incomplete answer is rejected and does not overwrite a stored valid answer

## Residuals for independent QA

- Passive student or teacher offline does not mark a student disconnected until leave is recorded.
- Student identity is stored in `sessionStorage`, which is per tab. A new tab shows the join form. Re-entering the same nickname reconnects the same student id.
- Classroom/studio mode after fresh login can hide or show **Gemte lektioner**; this run landed in studio and saw the saved lesson.
- Word-cloud prompt field is narrow in the lesson overlay. The published prompt was still correct.
- Concurrent class B reused room code `7CK856` from the first pass when teacher B started again; rooms remained isolated from class A.
- This developer run is not independent QA.

## Evidence

Directory: `/mnt/ai-data2/eduars/reports/grokbuild-live-35-journey-2026-12-29/`

- `evidence/journey.mjs`, `evidence/journey.json`, `evidence/journey-first-pass.json`
- `evidence/wall-retest.mjs`, `evidence/wall-retest.json`
- `evidence/reconnect-retest.mjs`, `evidence/reconnect-retest.json`
- `evidence/poll-retest.mjs`, `evidence/poll-retest.json`
- `logs/`
- `screenshots/`

## Verdict

Developer journey on frozen `afc468b` plus regression tests: **PASS / NOT_RELEASE_READY**.

Do not merge to `develop` or `main`. Do not raise maturity. Independent QA must repeat the 13-step 35-student teaching journey, concurrent classes, shared IP, interrupted connection, restart, save, and separate-profile reopen.
