# Independent QA report — feature/grokbuild-live-35-lesson

**Date:** 29 December 2026  
**Role:** Independent QA (test and report only; no product fixes)  
**Tester:** Grok 4.7 on evo (`10.0.0.10`) as `grokbot`  
**Overall verdict:** **JOURNEY_VERIFIED / NOT_RELEASE_READY**

This review does **not** raise any module to release-ready. `docs/maturity/*` was not edited. Developer PASS claims in `docs/reports/GROKBUILD_LIVE_35_LESSON.md` were not reused. QA-P1-002 remains a live-scope gate until Director accepts this independent run; this report does not mark the branch release-ready.

## 1. Freeze and isolation

| Item | Value |
|---|---|
| Claimed branch | `feature/grokbuild-live-35-lesson` |
| Commit tested | `70b163d208473ff2d33a3c916497a65198741bab` |
| Base | `fix/grokbuild-live-quiz-palette` @ `e32b290` |
| Original requirement | `/mnt/ai-data2/eduars/qa/independent-2026-12-29/EDUARS_BUG_REGISTER.md` QA-P1-002 |
| Developer worktree (untouched) | `/mnt/ai-data2/eduars/worktrees/feature-grokbuild-live-35-lesson` HEAD `70b163d…` |
| QA worktree | `/mnt/ai-data2/eduars/worktrees/qa-grokbuild-live-35-lesson` |
| QA branch | `qa/grokbuild-live-35-lesson` created from the frozen commit |
| Main repo | `/mnt/ai-data2/eduars/repos/eduars-platform` remained on `main` (`eac36a8c69e26df6e2e73c0d6bcaa6884e92c153`) |
| Independent production build hash (SHA-256 of `.output`, 280 files) | `18b9175cb3815e83d1d099e72eebff99c95174e708f3e90ea2be87f47aab358b` |
| Client entry | `/assets/index-BCINPZ4g.js` `88e16d5a750fd7790c60ab51900d1dc2046cda3b4c4e18835fa841cd8de594dc` |
| Server entry | `server/index.mjs` `a1598aaa8e38686d38eec9385598ad7326c80264aa086f6894a9e5611a6d38c9` |
| QA database | `eduars_qa_live_35` (fresh; migrations `001`–`007` + Better Auth) |
| QA port | `127.0.0.1:5301` (confirmed free before start) |
| Mail | `EDUARS_MAIL_TRANSPORT=local` |
| Staging env | `EDUARS_NO_STAGING_ENV=1`; QA env file outside the repo, mode 600 |
| Proxy trust | `EDUARS_TRUST_PROXY=false` |

Observed, not changed:

- QA baseline `127.0.0.1:4391` / `eduars_qa_indep_20261229` remained listening (`/api/health` HTTP 200) and was not used.
- Developer database `eduars_grokbuild_live_35` and developer port `5300` were not used.
- Staging, RC1, production, DNS, Cloudflare, SkoleABC checkout, and Numio ports `4390` / `5180` / `4295` / `4297` / `4298` were not touched.
- `orchestration.db` was not rewritten.

The independent build hash differs from any developer hash because Nitro/Start emit timestamps and hashed manifest names. QA used its own production build from the frozen commit.

Synthetic teachers only: `qa-live35-teacher-a-20261229@example.test` and `qa-live35-teacher-b-20261229@example.test`. Browser: Playwright with `executablePath=/usr/bin/chromium-browser`.

## 2. Automated checks on the QA worktree

| Check | Result | Count / note |
|---|---|---|
| `npm ci` (with devDependencies) | PASS | Node 20.20.2; EBADENGINE warnings for packages that want Node 22 |
| `npm run migrate` | PASS | `001`–`007` applied, auth tables created |
| `npm run typecheck` | PASS | `tsc --noEmit` exit 0 |
| `npm test` | PASS | **2 + 153** passed, **0** failed |
| `NODE_ENV=production npm run build` | PASS | exit 0 |

`npm test` wrote extra synthetic `@example.test` users into the isolated QA database. Staging/RC1/dev/baseline databases were not used.

## 3. Regression smoke

**Requirement:** live quiz start still shows Q1 to the student without **Næste**.

**Independent result: PASS**

| Field | Value |
|---|---|
| Room code | `WFXVXC` |
| Teacher clicked **Næste** | no |
| Payload prompt | `QA-IND-Q1 Hvad er 2+2?` |
| Student-visible question | `QA-IND-Q1 Hvad er 2+2?` |
| Student options | `3`, `4`, `5`, `22` |
| Browser join | 634 ms |

Screenshots: `screenshots/smoke-teacher-quiz-start-1440.png`, `screenshots/smoke-student-q1-390.png`.

## 4. Full 35-student teaching journey

35 HTTP joins alone were not used as proof. The measured lesson required quiz answers, wall notes and moderation, poll votes, word-cloud words, exit answers, disconnect, reconnect, save, and reopen.

Primary lesson room: `SSDQEC`. Title: `QA-IND-LIVE35-LEKTION`. Steps: Klassequiz, Klassevæg, Afstemning, Ordsky, Exit ticket. The teacher started the lesson without first creating a board.

Four students used real browser pages on `/deltag/<kode>/`. The other 31 joined and answered over HTTP from the same address.

A first pass completed teaching actions, but disconnect/reconnect and wall-reject sampling were invalid (student identity captured before join finished; wall moderation started before all 35 notes were visible). Those steps were independently retested on fresh rooms `6J2RE4` and `QA6D3X`. The table below uses the valid independent evidence.

| Step | Result | Evidence |
|---|---|---|
| 1. Teacher creates a lesson | **PASS** | Lesson `QA-IND-LIVE35-LEKTION` created and started. Start 101 ms. Room `SSDQEC`. No board required. |
| 2. 35 students join, including real browser pages | **PASS** | 35/35 in room. 4 Chromium joins p50 680 ms, p95 685 ms, max 685 ms. 31 HTTP joins p50 8 ms, p95 13 ms, max 14 ms, 0 errors. All 4 browser students saw Q1 without **Næste**. |
| 3. Quiz with actual answers | **PASS** | Teacher and students saw `QA-IND-Q1 Hvad er 2+2?`. Stored answers: option 1 (`4`) × **32**, option 0 (`3`) × **3**. Teacher UI: `Svar: 32` on `4`, `Svar: 3` on `3`. HTTP answers p50 10 ms, p95 12 ms. Browser answers p50 20 ms. |
| 4. Class wall with notes and moderation | **PASS** | First lesson: 35 notes stored. Follow-up room `6J2RE4`: teacher UI showed 35 pending `QA-IND-RETEST-WALL-*` notes. QA rejected `RElev 34` and `RElev 35`, approved the other 33. Snapshot kept 33 approved retest notes and 0 pending retest notes. |
| 5. Poll with votes | **PASS** | Question `QA-IND-POLL Hvordan arbejdede vi?` and options `Sammen` / `Alene` reached students. 35 votes: 29 / 6. Teacher UI showed **Stemmer**. HTTP votes p50 15 ms, p95 21 ms, max 38 ms. |
| 6. Word cloud with words | **PASS** | Prompt `QA-IND-CLOUD Skriv ét ord om timen`. 35 words. Teacher cloud showed the submitted words. HTTP words p50 19 ms, p95 23 ms. |
| 7. Exit ticket with answers | **PASS** | First lesson stored 34 exit events because the disconnected browser student had not yet been validly reconnected. Retest room `QA6D3X`: 35 exit answers after reconnect. Teacher UI showed incoming answers. DB: 35 exit events. |
| 8. One student loses connection | **PASS** | Follow-up: `POST /api/live/leave` for `RElev 01` returned 200 in 29 ms. Room stayed at 35 students, 34 connected. Teacher UI: `Elever i rummet (35 · 34 forbundet)`. |
| 9. That student reconnects | **PASS** | Same-page reload restored student `el_Z24JVNHS` in 573 ms; room 35/35 connected. New tab required the nickname again; same nickname restored the same student id in 701 ms, still 35 students. Teacher UI later showed `Elever i rummet (35)`. |
| 10. Teacher continues teaching | **PASS** | After reconnect, the lesson advanced to exit ticket and collected answers. |
| 11. Lesson ends | **PASS** | **Afslut lektion** returned the teacher to lesson flow. Save pill **Gemt**. |
| 12. Results saved | **PASS** | `teaching_runs` for `les_4QMK7VTK` = `ended`. Teacher A snapshot revision 19: lesson `QA-IND-LIVE35-LEKTION`, quiz report `QA-IND-LIVE35-QUIZ: 1 spørgsmål · 35 svar`, 35 approved first-lesson notes. Live events for `SSDQEC`: 35 join, 35 answer, 35 note, 35 vote, 35 word, 34 exit. Retest rooms stored the missing exit/reconnect evidence. |
| 13. Lesson reopened in a separate browser profile after a real login | **PASS** | New Chromium context, new login, not a copied session. Login 1765 ms. Lesson and quiz report visible. Follow-up login 1692 ms confirmed both saved lessons in studio. |

Screenshots include `step1-*`, `step2-*`, `step3-*`, `step4-*`, `step5-*`, `step6-*`, `step7-*`, `step11-*`, `step13-*`, `followup-*`, and `reconnect-*`.

### Correct-answer count

Quiz `QA-IND-LIVE35-QUIZ`, correct option index 1 (`4`):

| Source | Correct | Incorrect | Total |
|---|---|---|---|
| Teacher UI | 32 | 3 | 35 |
| `live_session_events` | 32 | 3 | 35 |
| Poll payload latest answers | 32 | 3 | 35 |

## 5. Extra load and recovery

| Control | Result | Measurement |
|---|---|---|
| Two concurrent classes | **PASS** | A `SSDQEC` 35 students and B `UCRJDZ` 35 students at the same time. B HTTP joins p50 8 ms, p95 12 ms, 261 ms for 34 HTTP joins. Rooms distinct. B browser student saw B Q1. |
| Shared school IP | **PASS** | All joins and answers from `127.0.0.1` with proxy trust off. **0 × 429**. |
| Interrupted connection | **PASS** with residual | Teacher Chromium offline 1.5 s, then online. Class A still had 35 students. Student Chromium offline did **not** change the connected count (still 35). |
| QA server restart | **PASS** | SIGTERM and new process on **this** QA server only. Health after 284 ms, later 295 ms. Room B still had 35 students. After a later B disconnect, restart kept 34 connected and the left student `connected: false`. |

## 6. Response times and error rates

First full journey HTTP sample: 399 requests, 397 × 200, 1 × 400, 1 × 404.

- The 400 was the invalid first-pass leave call with a missing student id (QA harness).
- The 404 was a poll of closed room `SSDQEC` after lesson end and restart.

Follow-up HTTP sample: **217 / 217 = 200**, error rate **0**. Reconnect retest leave/join/exit calls succeeded.

| Bucket | n | p50 ms | p95 ms | max ms |
|---|---|---|---|---|
| HTTP join A | 31 | 8 | 13 | 14 |
| HTTP join B | 34 | 8 | 12 | 13 |
| HTTP answer A | 31 | 10 | 12 | 13 |
| HTTP note A | 31 | 13 | 17 | 17 |
| HTTP vote A | 31 | 15 | 21 | 38 |
| HTTP word A | 31 | 19 | 23 | 32 |
| HTTP exit A | 31 | 12 | 21 | 26 |
| Poll | 143 | 4 | 5 | 13 |
| Browser join | 4 | 680 | 685 | 685 |
| Lesson start | 1 | 101 | 101 | 101 |
| Reopen login | 1 | 1765 | 1765 | 1765 |
| Same-page reconnect | 1 | 573 | 573 | 573 |
| New-tab nickname reconnect | 1 | 701 | 701 | 701 |
| QA restart health | 1 | 284 | 284 | 284 |

During the measured teaching calls, 0 × 429 and 0 teaching-path 5xx.

## 7. Developer residuals

### Save pill `Synkroniseringsfejl` at lesson end

**Independent result: not reproduced. Data were saved.**

On the first lesson end, the pill was **Gemt** before end, after end, and after settle. Follow-up sampled the pill every 100 ms around **Afslut lektion** (25 samples): every sample was `saved` / **Gemt**. Snapshot and reopen still contained the lesson, quiz report, and wall notes. This run found no evidence of data loss. The developer’s earlier **Synkroniseringsfejl** was not observed here.

### Classroom mode hides the lesson library

**Independent result: confirmed as UI mode behaviour; materials remain on the account.**

After a real login in a new profile, classroom mode (`data-mode=classroom`) hid **Gemte lektioner**. The lesson title and steps stayed visible on the stage. Switching to **Lærerværksted** restored the library, both saved lessons, and the quiz report `1 spørgsmål · 35 svar`.

### Leftover `wallPending` notes

**Independent result: fresh QA database; no leftover pending notes.**

Teacher A snapshot after the journeys: `wallPending` length **0**. First lesson approved 35 notes. Follow-up rejected 2 retest notes and approved 33. First-lesson notes remained distinguishable by the `QA-IND-WALL-` prefix. Developer leftover 71 pending notes were from their reused database, not from this QA database.

### Other observations

- Closing a student tab, or putting the student browser offline, did not mark the student disconnected. Teacher connected count changed only after `POST /api/live/leave`.
- Student identity is stored in `sessionStorage`, which is per tab. A new tab shows the join form. Re-entering the same nickname reconnects the same student id and does not create a 36th student.
- Developer residual that `live_session_students` loses `connected` across restart was **not** reproduced: after QA restart, room B kept 34 connected and the left student remained disconnected.
- Word-cloud prompt field is usable; published prompt was correct.

## 8. Item summary

| ID | Status |
|---|---|
| Typecheck | **PASS** |
| `npm test` | **PASS** (2 + 153) |
| Production build | **PASS** |
| Regression: live quiz Q1 without **Næste** | **PASS** |
| 1 Teacher creates lesson | **PASS** |
| 2 35 joins including browser students | **PASS** |
| 3 Quiz answers, 32 correct / 3 incorrect | **PASS** |
| 4 Wall notes and moderation | **PASS** |
| 5 Poll votes | **PASS** |
| 6 Word cloud | **PASS** |
| 7 Exit ticket | **PASS** |
| 8 Student disconnect | **PASS** |
| 9 Student reconnect | **PASS** |
| 10 Teacher continues | **PASS** |
| 11 Lesson ends | **PASS** |
| 12 Results saved | **PASS** |
| 13 Reopen in new profile after real login | **PASS** |
| Two concurrent classes | **PASS** |
| Shared school IP | **PASS** |
| Interrupted connection | **PASS** with residual: passive offline does not mark disconnected |
| QA server restart | **PASS** |
| Residual: save pill / data loss | **PASS** (pill **Gemt**; data present) |
| Residual: classroom hides library | **CONFIRMED**; studio shows materials |
| Residual: leftover `wallPending` | **PASS** on fresh DB (`wallPending` = 0) |

Failed journey steps after independent retest: **none**.

## 9. Evidence

Directory: `/mnt/ai-data2/eduars/reports/qa-grokbuild-live-35-lesson-2026-12-29/`

- `evidence/independent-journey.mjs` and `evidence/independent-journey.json`
- `evidence/followup-retest.mjs` and `evidence/followup-retest.json`
- `evidence/reconnect-retest.mjs` and `evidence/reconnect-retest.json`
- `evidence/build-hash.json`
- `logs/typecheck.log`, `logs/npm-test.log`, `logs/build.log`, `logs/journey.log`, `logs/followup.log`, `logs/reconnect.log`
- `screenshots/`

## 10. Environment notes

- Node 20 remains below the engine range of several dependencies. That is a maintenance risk, not the reason for this verdict.
- After QA, the process on `127.0.0.1:5301` is stopped with SIGTERM. Baseline `4391` is left running.

## 11. Verdict for Director

**JOURNEY_VERIFIED / NOT_RELEASE_READY**

Independent QA executed the QA-P1-002 teaching journey on commit `70b163d208473ff2d33a3c916497a65198741bab`:

1. A teacher created and started a lesson without a board.
2. 35 students joined, including real browser student pages.
3. The class answered a quiz (**32 correct**, **3 incorrect**), posted and moderated wall notes, voted, submitted cloud words, and sent exit answers.
4. One student was disconnected and reconnected; the teacher continued.
5. The lesson ended, results were saved, this QA server was restarted, and the lesson was reopened in a new browser profile after a real login.

Do not mark this commit release-ready. This review does not raise maturity. Residual classroom-mode hiding of the lesson library remains. Passive student disconnect is not detected until leave is recorded.
