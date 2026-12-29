# Independent QA report — GrokBuild 35-student live teaching journey

**Date:** 29 December 2026  
**Role:** Independent QA (test and report only; no product fixes)  
**Tester:** Grok 4.7 on evo (`10.0.0.10`) as `grokbot`  
**Overall verdict:** **JOURNEY_VERIFIED_WITH_RESIDUAL / NOT_RELEASE_READY**

This review does **not** raise maturity and does **not** mark the branch release-ready. Developer PASS claims in `docs/reports/GROKBUILD_LIVE_35_JOURNEY.md` were not reused. Every automated check, live journey step, concurrent-class check, restart, reopen, residual, and smoke item below was run on this QA worktree’s own production build.

Failed product items:

- Passive student offline does **not** mark the student disconnected.
- Closing the student Chromium page does **not** mark the student disconnected.

Unverified items: **none** of the required journey, load, recovery, residual, automated, or smoke checks.

## 1. Freeze identity and isolation

| Item | Value |
|---|---|
| Claimed branch | `feature/grokbuild-live-35-journey` |
| Frozen commit tested | `a79cde871701d4d66c7a1a7583acd59e1bfeb535` |
| Base product commit claimed unchanged | `afc468bdc1f6396000886912ae9325b38c66e2a8` |
| Product code vs `afc468b` | **Identical.** Diff is only `docs/reports/GROKBUILD_LIVE_35_JOURNEY.md` (added) and `tests/p2-live-35-lesson.test.ts` (reconnect + incomplete-answer tests). No `src/`, `scripts/`, or package changes. |
| Developer worktree (untouched) | `/mnt/ai-data2/eduars/worktrees/grokbuild-live-35-journey` HEAD `a79cde8…`, clean |
| QA worktree | `/mnt/ai-data2/eduars/worktrees/qa-grokbuild-live-35-journey` |
| QA branch | `qa/grokbuild-live-35-journey` created from the frozen commit |
| Main repo | `/mnt/ai-data2/eduars/repos/eduars-platform` remained on `main` (`eac36a8c69e26df6e2e73c0d6bcaa6884e92c153`) |
| `develop` | `04ff730833cd24611d1c8087bc0447796108a236` |
| RC2 | `a1ceee0d31fb08b98dadb92f76bb636db13397c0`, not mutated |
| Independent production build hash (`npm run build:hash`, 281 files) | `28d85168743596d47a68c018c327d66c4dce7eee3ad846de8d9ac6be839f18d1` |
| Client entry | `/assets/index-Dpq8tuXZ.js` `15ae3385f43efcb0aa0c55bffa165551b3f5e1b3796aa4b335cc7629e77169fb` |
| Server entry | `server/index.mjs` `78e7cebcc9b6a21381fd43c40db54eb1a07af13f9ce61fb458beda44ce4e4f0d` |
| QA database | `eduars_qa_live35_journey` (fresh; migrations `001`–`007` + Better Auth) |
| QA port | `127.0.0.1:5313` (confirmed free before start) |
| Mail | `EDUARS_MAIL_TRANSPORT=local` |
| Staging env | `EDUARS_NO_STAGING_ENV=1`; QA env file outside the repo, mode 600 |
| Proxy trust | `EDUARS_TRUST_PROXY=false` |
| Node | `v20.20.2` |
| Browser | `/usr/bin/chromium-browser` |

The independent build hash differs from any developer hash because Nitro/Start emit timestamps and hashed server output. The served client entry on `5313` was `/assets/index-Dpq8tuXZ.js`, matching the earlier independent wave-1 close QA client hash for unchanged product UI.

Observed, not changed:

- Fetch was done first with `sudo -n git -c safe.directory='*'`. After fetch, `origin/feature/grokbuild-live-35-journey` was `a79cde871701d4d66c7a1a7583acd59e1bfeb535` and `origin/feature/grokbuild-wave1-close-wave2` was `afc468bdc1f6396000886912ae9325b38c66e2a8`.
- QA baseline `127.0.0.1:4391` remained listening (`/api/health` HTTP 200) and was not used.
- Developer database `eduars_dev_live35_journey` and developer port `5312` were not used. Port `5312` was not listening.
- Staging `eduars-platform-staging.service` remained `inactive`; port `4188` was not used.
- Numio ports `4390` / `5180` remained listening and were not touched.
- Production, DNS, Cloudflare, `orchestration.db`, and heartbeat files were not touched.

Synthetic teachers only: `qa-live35j-teacher-a-20261229@example.test`, `qa-live35j-teacher-b-20261229@example.test`, `qa-live35j-teacher-c-20261229@example.test`. Nicknames `Elev 01`–`Elev 35`, `B Elev NN`, `C Elev NN`.

## 2. Automated checks on the QA worktree

| Check | Result | Count / note |
|---|---|---|
| `npm ci --include=dev` | PASS | Node 20.20.2; EBADENGINE warnings for packages that want Node 22 |
| `npm run migrate` | PASS | `001`–`007` applied, auth tables created |
| `npm run typecheck` | PASS | `tsc --noEmit` exit 0 |
| `npm test` | PASS | **2 + 186** passed, **0** failed |
| `NODE_ENV=production npm run build` | PASS | exit 0 |

`npm test` wrote extra synthetic rooms into the isolated QA database. Staging/RC2/baseline databases were not used.

## 3. Real UI vs HTTP / client simulation

35 HTTP joins alone were not treated as a finished teaching scenario. Built-in teacher buttons **Tilslut 35 elever** and **Lad 35 elever svare** were not used.

| Actor | Method |
|---|---|
| Teacher A | Real Chromium UI: register/verify, login, class, quiz, lesson create/start, Videre, wall moderation, poll, word cloud, exit ticket, Afslut lektion |
| Teacher B and teacher C | Real Chromium UI for concurrent class start |
| Class A students Elev 01–Elev 04 | Real Chromium pages on `/deltag/<kode>/` |
| Reconnecting student Elev 01 | Real Chromium UI: new page, join form, nickname `Elev 01`, restored activity **Send ord** |
| Separate-profile reopen | New Chromium context, cookie count 0, real login, not a copied session |
| Class A students Elev 05–Elev 35 | HTTP `/api/live/join` and `/api/live/event` from `127.0.0.1` |
| Class A disconnect of Elev 01 | HTTP `POST /api/live/leave`. Student UI has no leave control and does not send leave on offline or page close. Teacher observation of `34 forbundet` was real Chromium UI. |
| Class B | Teacher B real UI; `B Elev 01` real Chromium; `B Elev 02`–`B Elev 35` HTTP |
| Class C | Teacher C real UI; `C Elev 01` real Chromium; `C Elev 02`–`C Elev 12` HTTP |

## 4. The 13-step journey

Measured lesson: `QA-J35-LEKTION`, room `3XBYNY`. Concurrent rooms: B `HR9NTQ`, C `L2ECKQ`. Poll UI retest room: `MVY38Z`.

| Step | Result | Evidence |
|---|---|---|
| 1. Teacher creates a lesson | **PASS** | Real UI created class `QA-J35-KLASSE-A`, quiz `QA-J35-QUIZ`, and lesson `QA-J35-LEKTION` with quiz, wall, poll, word cloud and exit ticket. Start 131 ms. No board required. |
| 2. 35 students join | **PASS** | 35/35 in room. 4 Chromium joins p50 710 ms, p95 711 ms, max 711 ms. 31 HTTP joins p50 8 ms, p95 14 ms, max 14 ms, 0 errors. All 4 browser students saw `QA-J35-Q1 Hvad er 2+2?` without **Næste**. |
| 3. Quiz with actual answers | **PASS** | Independent count: **32 correct**, **3 incorrect**. Teacher UI: **Svar: 32** on `4`, **Svar: 3** on `3`. DB latest answers: 32 / 3. HTTP answers p50 13 ms, p95 17 ms. Browser answers p50 31 ms. Incomplete payload HTTP 400 `invalid-event`; stored answers remained 35. |
| 4. Class wall with notes and moderation | **PASS** | 35 notes stored. Teacher UI pending locator counted 35 `QA-J35-WALL-*` notes. QA rejected Elev 34 and Elev 35 and approved the rest. Snapshot revision 15 kept 33 approved notes and 0 pending notes. Moderated wall screenshot shows approved notes; Elev 34/35 are absent. |
| 5. Poll | **PASS** after UI wait/retest | Full journey stored 35 votes, independently counted **29 / 6**. First teacher screenshot was taken before the teacher poll view refreshed and showed **Stemmer: 0**. Dedicated real-UI retest room `MVY38Z`: 35 votes; teacher UI settled on **Stemmer: 30** and **Stemmer: 5**, matching that retest’s vote split. HTTP votes p50 16 ms, p95 25 ms. |
| 6. Word cloud | **PASS** | 35 words. Teacher UI showed `sammen`, `lytte`, `forklare`, `pause`, `oeve`. HTTP words p50 21 ms, p95 31 ms. |
| 7. Exit ticket | **PASS** | 35 exit answers after reconnect. Teacher UI showed incoming answers including `QA-J35-EXIT-Elev 01`. HTTP exit p50 19 ms, p95 31 ms. |
| 8. One student loses connection | **PASS** with residual | HTTP leave for Elev 01 returned 200 in 35 ms. Room stayed at 35 students, 34 connected. Teacher UI: `Elever i rummet (35 · 34 forbundet)`. Real Chromium offline and page close did **not** change the connected count; see residual. |
| 9. That student reconnects | **PASS** | Real Chromium UI: new page showed the join form, nickname `Elev 01` restored student `el_3G2X489K` in 987 ms, activity **Send ord** visible, still 35 students. |
| 10. Teacher continues teaching | **PASS** | After reconnect the lesson advanced to exit ticket with prompt `QA-J35-EXIT Hvad tager du med?`. |
| 11. Lesson ends | **PASS** | **Afslut lektion** returned the teacher to lesson flow. Save pill **Gemt**. |
| 12. Results are saved | **PASS** | `teaching_runs` for the measured lesson = `ended`. Snapshot contained `QA-J35-LEKTION` and quiz report `QA-J35-QUIZ` with `answerCount` 35. Live events for `3XBYNY`: 35 join, 35 answer, 35 note, 35 vote, 35 word, 35 exit, 1 leave, 2 reconnect. |
| 13. Lesson reopened in a separate browser profile with fresh login | **PASS** | New Chromium context, cookie count 0, real login 1767 ms, not a copied session. Studio showed `QA-J35-LEKTION`. Quiz page showed **Rapporter** `QA-J35-QUIZ: 1 spørgsmål · 35 svar`. |

Screenshots: `step1-*`, `step2-*`, `step3-*`, `step4-*`, `step5-*`, `step6-*`, `step7-*`, `step8-*`, `step9-*`, `step11-*`, `step13-*`, `retest-poll-*`.

### Correct-answer count

Quiz `QA-J35-QUIZ`, correct option index 1 (`4`):

| Source | Correct | Incorrect | Total |
|---|---|---|---|
| Independent count of latest poll answers | 32 | 3 | 35 |
| Teacher UI | 32 | 3 | 35 |
| `live_session_events` latest answers | 32 | 3 | 35 |

Intended split: Chromium Elev 01–03 answered `4`, Elev 04 answered `3`; HTTP Elev 05–33 answered option 1, Elev 34–35 answered option 0.

## 5. Extra load and recovery

| Control | Result | Measurement |
|---|---|---|
| Several concurrent classes | **PASS** | A `3XBYNY` 35 students, B `HR9NTQ` 35 students, C `L2ECKQ` 12 students at the same time. Rooms distinct. B HTTP joins p50 9 ms, p95 12 ms. C HTTP joins p50 4 ms, p95 8 ms. Browser students in B and C saw their own Q1. |
| Shared school IP | **PASS** | All joins and answers from `127.0.0.1` with `EDUARS_TRUST_PROXY=false`. **0 × 429**. |
| Interrupted connection | **PASS** with residual | Teacher Chromium offline 1.5 s, then online. Class A still had 35 students. Student Chromium offline did **not** change the connected count. |
| Server restart | **PASS** after retest | First journey sample: restart script health 329 ms; rooms B/C still 35/12 with 35/12 answers; immediate follow-up health fetch raced and returned status 0. Dedicated retest: SIGTERM and new process on **this** server only. Restart script health 204 ms. First post-restart health sample failed at 3 ms; second sample HTTP 200 at 108 ms. Room B still 35 students and 35 answers. Room C still 12 students and 12 answers. Ended room A `3XBYNY` returned 404 `missing` after the lesson had ended. |

## 6. Residual: passive offline

Developer noted: passive offline does not mark disconnected until leave. Independent result: **FAIL** of that product behaviour; residual **confirmed**.

| Probe | Method | Students | Connected | Teacher text | Verdict |
|---|---|---|---|---|---|
| Baseline before offline | Room poll | 35 | 35 | `Elever i rummet (35)` | — |
| Real Chromium `setOffline(true)` for Elev 01, no leave | Real UI student | 35 | **35** | still `Elever i rummet (35)` | **FAIL** |
| Close Elev 01 Chromium page, no leave | Real UI student | 35 | **35** | connected count unchanged | **FAIL** |
| `POST /api/live/leave` | HTTP leave API | 35 | **34** | `Elever i rummet (35 · 34 forbundet)` | disconnect visible only after leave |

Student identity is stored in `sessionStorage`, which is per tab. A new tab showed the join form. Re-entering `Elev 01` reconnected the same student id.

## 7. Response times, error rates, correct answers

First full journey HTTP sample: **313** requests, **310 × 200**, **1 × 400**, **1 × 404**, **1 × 0**.

| Non-200 sample | Meaning |
|---|---|
| 1 × 400 | Intentional incomplete answer probe (`invalid-event`); answer count unchanged |
| 1 × 0 | Immediate health fetch after the first restart; later samples HTTP 200 |
| 1 × 404 | Poll of ended room `3XBYNY` after restart |

Shared-IP 429 count: **0**. Teaching-path join/answer/note/vote/word/exit calls in the measured journey returned 200.

| Bucket | n | p50 ms | p95 ms | max ms |
|---|---|---|---|---|
| HTTP join A | 31 | 8 | 14 | 14 |
| HTTP join B | 34 | 9 | 12 | 14 |
| HTTP join C | 11 | 4 | 8 | 8 |
| HTTP answer A | 31 | 13 | 17 | 17 |
| HTTP note A | 31 | 15 | 21 | 23 |
| HTTP vote A | 31 | 16 | 25 | 27 |
| HTTP word A | 31 | 21 | 31 | 32 |
| HTTP exit A | 31 | 19 | 31 | 39 |
| Poll | 33 | 4 | 6 | 8 |
| Browser join | 4 | 710 | 711 | 711 |
| Browser answer | 4 | 31 | 35 | 35 |
| Lesson start | 1 | 131 | 131 | 131 |
| Leave | 1 | 35 | 35 | 35 |
| Reconnect real UI | 1 | 987 | 987 | 987 |
| Reopen login | 1 | 1767 | 1767 | 1767 |
| Restart health, first script | 1 | 329 | 329 | 329 |
| Restart health, retest script | 1 | 204 | 204 | 204 |

Correct answers on the measured quiz: **32**. Incorrect: **3**. Total: **35**.

## 8. Smoke

| Check | Verdict | Evidence |
|---|---|---|
| Timer sound | **PASS** | Independent `AnalyserNode`. **Afspil testlyd** peak 0.1406, 880 Hz band 209. Start peak 0.1016 / 523 Hz band 186. Pause 392 Hz band 182. Completion peak 0.2500, 880 band 218, 659 band 203, UI **Færdig**. Generated-audio evidence, not a human listening test. |
| Hidden-tab catch-up | **PASS** | Raw Chromium, not Playwright focus emulation. `Ctrl+T` set `document.hidden=true`, title `New Tab - Chromium`. Remain dropped 5210 ms over 4811 ms wall time; on return remain matched wall clock within **399 ms**. Clock `04:22`. |
| Clock overlap at 1920 Klassetilstand | **PASS** | Mode `classroom`. Clock `02:00`, 89.6 px. Blocks `QA-J35-SAMLING`, `QA-J35-VAERKSTED`, `QA-J35-OPRYDNING` font 33.6 px, overlap 0, clock hits 0. |
| Board favourite | **PASS** | Overskrift star `aria-pressed=true` after reload. |
| Seating 390 | **PASS** | 35 unique occupied desks. Min visual name size **12.00 px**. CSS font 15.2 px; fit `0.789`. At 390 the floor shows a subset of desks; on-screen names were readable. |
| Wheel marker | **PASS** | Selected `Elev 18`, index `17`, marked slice title `Elev 18`, hub `Elev 18`, pick `Elev 18`, marker `18 · Elev 18`. |

## 9. Limits

- Independent maturity was not edited.
- This branch is not release-ready.
- Class A used 4 real Chromium students and 31 HTTP students. That mix is labelled above. 35 HTTP joins alone were not used as proof.
- Disconnect of Elev 01 used the HTTP leave API because the student UI does not send leave on offline or close.
- Timer sound was measured with an independent Web Audio analyser, not by human listening.
- Hidden-tab catch-up used a real Chromium tab hide. Playwright CDP attach kept `document.hidden=false` even after `Ctrl+T`; the passing measurement used raw CDP without Playwright.
- First poll screenshot was premature; the passing teacher-visible poll counts come from the dedicated retest.
- First restart health follow-up raced; the passing restart measurement is the dedicated retest plus surviving rooms B and C.

## 10. Evidence index

Directory: `/mnt/ai-data2/eduars/reports/qa-grokbuild-live-35-journey-2026-12-29/`

- Automated logs: `logs/typecheck.log`, `logs/npm-test.log`, `logs/build.log`, `logs/build-hash.log`, `logs/migrate.log`
- Journey: `evidence/independent-journey.mjs`, `evidence/independent-journey.json`, `logs/journey.log`
- Retests: `evidence/poll-ui-retest.mjs`, `evidence/poll-ui-retest.json`, `evidence/restart-retest.mjs`, `evidence/restart-retest.json`
- Smoke: `evidence/independent-smoke.mjs`, `evidence/independent-smoke.json`, `evidence/catchup-hidden.mjs`, `evidence/catchup-hidden.json`
- Server: `logs/server-5313.log`
- Screenshots: `screenshots/`

## Verdict

Independent QA of frozen `a79cde8` (product code unchanged from `afc468b`): **JOURNEY_VERIFIED_WITH_RESIDUAL / NOT_RELEASE_READY**.

Do not merge to `develop` or `main`. Do not raise maturity. Do not mark release-ready.
