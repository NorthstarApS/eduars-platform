# Independent QA report — fix/grokbuild-live-quiz-palette

**Date:** 29 December 2026  
**Role:** Independent QA (test and report only; no product fixes)  
**Tester:** Grok 4.7 on evo (`10.0.0.10`) as `grokbot`  
**Overall verdict:** **FIXES_VERIFIED_FOR_D1_D2 / NOT_RELEASE_READY**

This review does **not** raise any module to release-ready. `docs/maturity/*` was not edited. Developer PASS claims in `docs/reports/GROKBUILD_LIVE_QUIZ_PALETTE.md` were not reused.

## 1. Freeze and isolation

| Item | Value |
|---|---|
| Claimed branch | `fix/grokbuild-live-quiz-palette` |
| Commit tested | `e32b29097d97050fc5979edf2db40b601a305d0c` |
| Previous failed freeze | `5673d6ecfb406e2db775dcacb348088af9f5b5e7` |
| Previous independent report | `/mnt/ai-data2/eduars/reports/qa-grokbuild-phase2-claude-live-2026-12-29/INDEPENDENT_QA_REPORT.md` defects D1 and D2 |
| Developer worktree (untouched) | `/mnt/ai-data2/eduars/worktrees/fix-grokbuild-live-quiz-palette` HEAD `e32b290…` |
| QA worktree | `/mnt/ai-data2/eduars/worktrees/qa-grokbuild-live-quiz-palette` |
| QA branch | `qa/grokbuild-live-quiz-palette` created from the frozen commit |
| Main repo | `/mnt/ai-data2/eduars/repos/eduars-platform` remained on `main` (`eac36a8c69e26df6e2e73c0d6bcaa6884e92c153`) |
| Independent production build hash (SHA-256 of `.output`, 280 files) | `d8165fc9596643ef939a1e8285e5957ad454ac04058febcaa206d042c355cd17` |
| Client entry | `/assets/index-B7xulS1R.js` `8ded1573679e3f849c066b28c7f78f8055a857b089f3fa837fa057bae2026877` |
| Server entry | `server/index.mjs` `2c3f55305e0204b76ca60d060f9d7f12c8529625c594901e0c91c598ed9a3609` |
| QA database | `eduars_qa_quiz_palette` (migrations `001`–`007` + Better Auth) |
| QA port | `127.0.0.1:5296` |
| Mail | `EDUARS_MAIL_TRANSPORT=local` |
| Staging env | `EDUARS_NO_STAGING_ENV=1`; QA env file outside the repo, mode 600 |

Observed, not changed:

- QA baseline `127.0.0.1:4391` / `eduars_qa_indep_20261229` remained listening (`/api/health` HTTP 200).
- Developer port `5294` and worktree `fix-grokbuild-qa-20261229` were left alone.
- Staging `4188` and RC1 `4288` were not listening and were not started.
- Production, DNS, Cloudflare, SkoleABC checkout, and Numio ports `4390` / `5180` / `4295` were not touched.
- Developer database `eduars_grokbuild_quiz_palette` was not used.

The independent build hash is expected to differ from any developer hash because Nitro/Start emit timestamps and hashed manifest names. QA used its own production build from the frozen commit.

## 2. Automated checks on the QA worktree

| Check | Result | Count / note |
|---|---|---|
| `npm ci` | PASS | Node 20.20.2; EBADENGINE warnings for packages that want Node 22 |
| `npm run migrate` | PASS | `001`–`007` applied, auth tables created |
| `npm run typecheck` | PASS | `tsc --noEmit` exit 0 |
| `npm test` | PASS | **2 + 147** passed, **0** failed |
| `NODE_ENV=production npm run build` | PASS | exit 0 |

The four `tests/p2-live-quiz-palette.test.ts` cases passed. Those tests only inspect source strings. Browser evidence below is independent of that suite.

`npm test` wrote extra synthetic `@example.test` users into the isolated QA database. Staging/RC1/dev databases were not used.

## 3. Mandatory retest

Synthetic teacher only: `qa-palette-teacher-20261229@example.test`. Browser: Playwright with `executablePath=/usr/bin/chromium-browser`. Production server on `127.0.0.1:5296`.

### D1 — live quiz start and switch

**Original defect:** teacher started a quiz with a non-empty Q1; students saw an empty or previous payload until the teacher clicked **Næste**. Switching quiz without closing the room left students on the previous quiz.

**Independent result: PASS** for payload delivery and student-visible question text.

Student quiz UI shows the question prompt, options, and `n / total`. It does not render the quiz title. The teacher play stage also does not render the quiz title. Payload title was recorded from `GET /api/live/poll`. Student-visible evidence is the actual question text.

#### D1 start, first run

| Field | Value |
|---|---|
| Room code | `JR6ML3` |
| Teacher stage Q1 | `QA-PALETTE-Q1-Hvad er 2+2?` |
| Poll payload title | `QA-PALETTE-QUIZ-A` |
| Poll payload prompt | `QA-PALETTE-Q1-Hvad er 2+2?` |
| Poll `qIndex` | `0` |
| Student-visible question | `QA-PALETTE-Q1-Hvad er 2+2?` |
| Teacher clicked **Næste** | no |
| Student page contains quiz title | no |

Student options were `3`, `4`, `5`, `22`. This is the started quiz, not an empty `1 / 1`.

#### D1 start, follow-up run

The follow-up reused leftover room `86L3VV` from an earlier template start. Resume published the newly chosen quiz.

| Field | Value |
|---|---|
| Room code | `86L3VV` |
| Poll payload title | `QA-PALETTE-QUIZ-A` |
| Poll payload prompt | `QA-PALETTE-Q1-Hvad er 2+2?` |
| Student-visible question | `QA-PALETTE-Q1-Hvad er 2+2?` |
| Time until student showed that Q1 | 36 ms after join |

#### D1 switch without closing the room

| Field | First run | Follow-up |
|---|---|---|
| Room code before | `JR6ML3` | `86L3VV` |
| Room code after | `JR6ML3` (same room) | `86L3VV` (same room) |
| Teacher stage after switch | `QA-PALETTE-B-Q1-Hvilket tal er stoerst?` | same |
| Poll payload title | `QA-PALETTE-QUIZ-B` | `QA-PALETTE-QUIZ-B` |
| Poll payload prompt | `QA-PALETTE-B-Q1-Hvilket tal er stoerst?` | same |
| Already-joined student after wait | first script sampled immediately and still saw quiz A; **invalid sample** | `QA-PALETTE-B-Q1-Hvilket tal er stoerst?` after 217 ms |
| Late joiner after switch | not run | same quiz B Q1; quiz A Q1 absent |

The first switch-student FAIL is discarded. The follow-up waited up to 10 s for the new question. The already-joined student left the previous quiz and showed quiz B Q1. A second student who joined after the switch also saw quiz B, not quiz A.

#### D1 close then start another quiz

| Field | Value |
|---|---|
| New room code | `86L3VV` |
| Poll payload title | `Hvordan lærer vi bedst?` |
| Poll payload prompt | `Hvad hjælper ofte hukommelsen?` |
| Student-visible question | `Hvad hjælper ofte hukommelsen?` |
| Previous quiz Q1 leftover | no |

Screenshots:

- `screenshots/d1-teacher-start-quiz-a-1920.png`
- `screenshots/d1-student-q1-390.png`
- `screenshots/d1-teacher-switch-quiz-b-1920.png`
- `screenshots/d1-followup-student-q1-390.png`
- `screenshots/d1-followup-student-after-switch-390.png`
- `screenshots/d1-student-template-390.png`

### D2 — palette add button and favourite star

**Original defect:** at 1920×1080 the favourite star covered the centre of the **Overskrift** add button.

**Independent result: PASS** for the required add-button checks.

| Check | Status | Evidence |
|---|---|---|
| 1920×1080 centre click on **Overskrift** add button | **PASS** | `elementFromPoint` at add-button centre hit `edu-dock-btn` / “Overskrift”. Widget count `0 → 1`. Heading appeared on the board. |
| Star remains a separate hit target | **PASS** | Star box `36×36` at the corner. Centre of the star hit `button.edu-star.edu-palette-star` (“Gør til favorit”). Clicking the star did not add a widget (`widgets` stayed `0`). |
| Keyboard **Enter** on the add button | **PASS** | Widget count `1 → 2` after focusing the add button and pressing Enter. |
| 390 px add **Overskrift** | **PASS** | Palette opened; widget count `2 → 3`. Three heading widgets visible. |

Measured 1920 boxes: add button `115×84`, star `36×36`. The star still overlaps a corner of the add button (`overlapPx=1296`, the star’s own area). The centre of the add button is no longer the star.

Screenshots:

- `screenshots/d2-board-before-1920.png`
- `screenshots/d2-centre-click-1920.png`
- `screenshots/d2-keyboard-enter-1920.png`
- `screenshots/d2-heading-added-390.png`
- `screenshots/d2-followup-star-favourites-1920.png`

## 4. Regression

| Check | Status | Evidence |
|---|---|---|
| Poll open / join / vote | **PASS** | Room `3GRCWK`. Student saw `QA-PALETTE-POLL-FARVE`. After voting `Blaa`, poll events contained `1` vote. |
| Unsigned SkoleABC webhook | **PASS** | `POST /api/skoleabc/webhook` without signature returned **401**. Webhook route is in this build. |
| Student poll must not leak teacher token | **PASS** | `/api/live/poll`, `/deltag/<code>/` HTML, and student DOM contained no `teacherToken` / `teacher_token`. Quiz poll payloads likewise had no teacher token. |

## 5. Residual finding, not part of the original D1/D2 overlap defect

### R1 — FAIL — Favourite star click does not change favourite state in the UI

**Severity:** functional residual. Adding a widget from the palette works. Favouriting does not show as favourited.

**Reproduction:**

1. Open `/da-dk/klasse/tavle/` at 1920×1080 on a board with the palette visible.
2. Click the centre of the **Overskrift** star.

**Actual:**

- Hit target is the star.
- No heading is added.
- `aria-pressed` stays `false`.
- `aria-label` stays `Gør til favorit`.
- `localStorage.eduars.board.widgetFavs` stays empty.
- **Favoritter** tab does not list **Overskrift**.

This star/UI split is present on the previous freeze `5673d6e` as well: `toggleFav` writes `state.boardWidgetFavs`, while the star and **Favoritter** tab read a local `favs` list loaded from `localStorage`. This fix branch changed palette CSS, not that favourite-state path. R1 is recorded because the retest asked whether the star remains a separate action. The star is a separate hit target and does not add a widget. The favourite action itself does not update the visible favourite state.

## 6. Item summary

| ID | Status |
|---|---|
| Typecheck | **PASS** |
| `npm test` | **PASS** (2 + 147) |
| Production build | **PASS** |
| D1 start: payload title/prompt and student Q1 without **Næste** | **PASS** |
| D1 switch: same room updates payload and already-joined student | **PASS** |
| D1 close then start another quiz | **PASS** |
| D1 student page renders quiz title | **UNVERIFIED as a product requirement of this fix**; student and teacher play UIs show the question, not the title. Payload title was correct. |
| D2 centre click 1920 | **PASS** |
| D2 star separate hit target | **PASS** |
| D2 keyboard Enter | **PASS** |
| D2 390 px add heading | **PASS** |
| Poll open/join/vote | **PASS** |
| Unsigned webhook 401 | **PASS** |
| Student poll hides teacher token | **PASS** |
| R1 favourite toggle UI | **FAIL** (residual, pre-existing relative to this CSS/live-quiz fix) |
| OIDC / Brevo / live WooCommerce | **BLOCKED** / out of scope for this retest |

## 7. Evidence

Directory: `/mnt/ai-data2/eduars/reports/qa-grokbuild-live-quiz-palette-2026-12-29/`

- `evidence/independent-retest.mjs` and `evidence/independent-retest.json`
- `evidence/followup-retest.mjs` and `evidence/followup-retest.json`
- `evidence/d2-star-probe.json`
- `evidence/build-hash.json`
- `logs/npm-test.log`
- `screenshots/`

## 8. Environment notes

- `/api/mail/preview` is disabled in production mode; verification used the local outbox.
- Node 20 remains below the engine range of several dependencies. That is a maintenance risk, not the reason for this verdict.
- After QA, the process on `127.0.0.1:5296` is stopped with SIGTERM.

## 9. Verdict for Director

**FIXES_VERIFIED_FOR_D1_D2 / NOT_RELEASE_READY**

Independent QA reproduced the original D1 and D2 failures as fixed on commit `e32b29097d97050fc5979edf2db40b601a305d0c`:

1. Starting a quiz with a non-empty Q1 publishes that quiz title and Q1. The student sees that Q1 without **Næste**.
2. Switching quiz updates the same room. Students do not remain on the previous quiz.
3. At 1920×1080 a centre click on **Overskrift** adds the heading. Enter and 390 px add also work. The star is a separate hit target.

Do not mark this commit release-ready. Residual R1 remains: clicking the favourite star does not update the visible favourite state. This review does not raise maturity.
