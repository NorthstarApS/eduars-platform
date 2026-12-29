# Independent QA report — integrate/grokbuild-phase2-claude-live

**Date:** 29 December 2026  
**Role:** Independent QA (test and report only; no product fixes)  
**Tester:** Grok 4.7 on evo (`10.0.0.10`) as `grokbot`  
**Overall verdict:** **REJECTED_FOR_RELEASE / FIXES_REQUIRED**

This review does **not** raise any module to release-ready. `docs/maturity/*` was not edited. Developer 18/18 browser claims were not reused.

## 1. Freeze and isolation

| Item | Value |
|---|---|
| Claimed branch | `integrate/grokbuild-phase2-claude-live` |
| Commit tested | `5673d6ecfb406e2db775dcacb348088af9f5b5e7` |
| Developer worktree (untouched) | `/mnt/ai-data2/eduars/worktrees/integrate-grokbuild-phase2-claude-live` HEAD `5673d6ec…` |
| QA worktree | `/mnt/ai-data2/eduars/worktrees/qa-grokbuild-phase2-claude-live` |
| QA branch | `qa/grokbuild-phase2-claude-live` (created from the frozen commit; did not exist beforehand) |
| Main repo | `/mnt/ai-data2/eduars/repos/eduars-platform` remained on `main` |
| Independent production build hash (SHA-256 of `.output`, 280 files) | `ee9a690258035996f57e17d463bdc1c36a5290d34fd809c2b53322449c5b1ea2` |
| Client entry | `/assets/index-Ikrsa1C5.js` `d2cfd096667f0f0068c1329af7ace57366617ff4f7dee9720afd07224ff2e517` |
| Server entry | `server/index.mjs` `871f6a369abfa61e5e535aec59264409dda33fd1e5db2465545d433dac8083a4` |
| QA database | `eduars_qa_grokbuild_integrate` (migrations `001`–`007` + Better Auth) |
| QA port | `127.0.0.1:5292` |
| Mail | `EDUARS_MAIL_TRANSPORT=local` |
| Staging env | `EDUARS_NO_STAGING_ENV=1`; QA env file outside the repo, mode 600 |

Observed, not changed:

- Frozen staging service `eduars-platform-staging.service` was already `inactive`. Ports `4188` and `4288` were not listening. Neither was restarted.
- Production `eduars.com`, Numio production, SkoleABC checkout/live shop, DNS and Cloudflare were not touched.
- Other agents’ ports `4390`, `5180`, `4295` remained in use and were left alone.
- `feature/phase2-oidc-login` worktree was not touched.

The independent build hash is expected to differ from the developer hash because Nitro/Start emit timestamps and hashed manifest names. QA used its own production build from the frozen commit.

## 2. What this build actually contains

Verified from source and runtime, not from branch names:

1. **SkoleABC access** is present: webhook signature checks, stable claim codes, refunds, redeem page `/da-dk/konto/indloes/`, WooCommerce sender draft under `integrations/skoleabc-woocommerce/`. This is not a Claude model integration.
2. **Live delivery** changes are present: room-scoped poll/hydrate, join counted per IP+room with higher per-IP ceilings, higher `/api/live/open` ceiling.
3. **OIDC is not in this build.** Login UI has email/password, magic link and reset only.

## 3. Automated checks on the QA worktree

| Check | Result | Count / note |
|---|---|---|
| `npm ci` | PASS | Node 20.20.2; EBADENGINE warnings for packages that want Node 22 |
| `npm run migrate` | PASS | `001`–`007` applied, auth tables created |
| `npm run typecheck` | PASS | `tsc --noEmit` exit 0 |
| `npm test` | PASS | **2 + 143** passed, **0** failed |
| `NODE_ENV=production npm run build` | PASS | exit 0 |
| `php integrations/skoleabc-woocommerce/tests/run.php` | PASS | **51 / 51** |

A green unit/CI-style run is not sufficient for release. Browser and live-room defects below remain.

`npm test` wrote extra synthetic `@example.test` users and grants into the isolated QA database. That did not touch staging/RC1/dev databases.

## 4. Mandatory journey

Synthetic users only: `qa-indep-teacher-a-20261229@example.test` and `qa-indep-teacher-b-20261229@example.test`. No real student data.

| ID | Step | Status | Evidence |
|---|---|---|---|
| J01 | Create teacher A via UI + local mail verification | **PASS** | Register status “Konto oprettet…”; outbox link HTTP 200; login showed verified teacher A |
| J02 | Create class with 28 synthetic students | **PASS** | UI “QA-KLASSE-A-28 · 28 elever”; `/api/workspace` `n=28` |
| J03 | Create board and save heading | **PASS** after label click; see defect D2 | Heading `QA-TAVLE-OVERSKRIFT-A` saved in workspace `widgetTypes=["heading"]` |
| J04 | Create lesson | **PASS** | Lesson `QA-LEKTION-A` with Afstemning step; visible after restart |
| J05 | Save groups | **PASS** | “Bland grupper”; `QA-Elev-01` present; groups survived restart |
| J06 | Save stations | **PASS** | Station renamed to `QA-Station-Nord`; restored after restart |
| J07 | Save quiz material | **PASS** | `QA-QUIZ-A` and later `QA-QUIZ-LIVE-2Q` stored on the account |
| J08 | Close browser completely and use a new profile | **PASS** | New Chromium context, empty storage |
| J09 | Restart QA server | **PASS** | SIGTERM, health OK on `5292` after restart |
| J10 | Log in from separate profile and find materials | **PASS** | Class 28, lesson, groups, station `QA-Station-Nord`, heading, quiz titles restored from server |
| J11 | Create teacher B | **PASS** | UI + local mail verification + login |
| J12 | Isolation: B must not read A’s classes/workspaces via UI or API | **PASS** | B dashboard empty; B `/api/workspace` `classNames=[]`; unauthenticated `/api/workspace` **401**; A’s class still intact afterwards |
| J13 | Open live poll room | **PASS** | Room opened; join code shown |
| J14 | Connect 35 simulated students | **PASS** | UI “35 simulerede elever er tilsluttet.”; poll API `students=35`. Separate HTTP room: **35/35** `/api/live/join` from the same IP, all HTTP 200 |
| J15 | Teaching activity: poll | **PASS** | “Lad 35 elever svare”; poll API `votes=35` |
| J16 | Disconnect and reconnect | **PASS** | First student marked disconnected, then 35 students and 35 votes still present |
| J17 | Live room + poll results persist across server restart | **PASS** | After SIGTERM restart, `ADG7F4` still `students=35`, `votes=35`, question intact |
| J18 | Teacher change visible to a student without 10s stale delay | **PASS** for the delay itself | After teacher **Næste**, student saw Q2 in **630 ms** and **654 ms** |
| J19 | Quiz as a real teaching activity | **FAIL** | See defect D1. Student first screen was empty `1/1` even though teacher UI showed the chosen quiz |
| J20 | Wall and typing live rooms open | **PASS** | Both produced a 6-character join code |
| J21 | Redeem page loads | **PASS** | `/da-dk/konto/indloes/` heading “Indløs din kode fra SkoleABC” |
| J22 | Signed purchase, redeem, refund | **PASS** | Redeem UI “Koden er indløst…”; later refund HTTP 200 |
| J23 | Stable claim code on redelivery | **PASS** | Second delivery of the same signed event returned the same claim code (`duplicate=true`). Codes are not printed here |
| J24 | Refund arriving before purchase closes access | **PASS** | With refund `occurredAt` after purchase `occurredAt`, later purchase returned `revoked=true` and no claim code |
| J25 | Webhook without valid signature rejected | **PASS** | Unsigned **401**; stale timestamp **401**; signed malformed JSON **400** |
| J26 | Student poll/page must not leak teacher token | **PASS** | `/api/live/poll`, `/deltag/<code>/` HTML and student DOM contained no `teacherToken` / `teacher_token` |
| J27 | Viewports 1920×1080 and 390 px | **PASS** | No horizontal overflow; class control visible at 390 px |
| J28 | OIDC Google/Microsoft login | **BLOCKED** | Not in this build; login page has no Google/Microsoft controls |
| J29 | Real Brevo mail | **BLOCKED** | Local transport only; no production mail |
| J30 | WooCommerce plugin on live SkoleABC shop | **UNVERIFIED** | Draft + 51 PHP checks only. Live shop was not touched, as required |
| J31 | Claimed “stale DB copy must not hide a newer in-memory teacher change” under concurrent reload | **UNVERIFIED** as a targeted race | Unit test exists; independent race injection was not required after D1 already showed students receiving the wrong quiz payload |

### Demonstrated vs not demonstrated

| Requirement | Demonstrated? |
|---|---|
| 28 students in a class | **Yes** |
| 35 live clients | **Yes** (UI simulate + independent HTTP joins from one IP) |
| Restart persistence of class materials and poll room | **Yes** |
| Teacher isolation | **Yes** |
| Teacher change visible to a student in under 10 s | **Yes**, after the teacher advanced the quiz |
| Student seeing the quiz the teacher started | **No** — defect D1 |

## 5. Defects

### D1 — FAIL — Live quiz room does not publish the quiz the teacher started

**Severity:** release-blocking for classroom use.

**Reproduction:**

1. Log in as a teacher on `http://127.0.0.1:5292`.
2. Open `/da-dk/klasse/klassequiz/`.
3. If a quiz room is already open, click **Luk rum**.
4. Create or choose a quiz with a non-empty first question, for example `QA-QUIZ-LIVE-2Q` / `QA-QUIZ-Q1-Hvad er 2+2?`.
5. Click **Spil**.
6. Observe the teacher stage: question text is correct.
7. Read `GET /api/live/poll?code=<new code>` immediately.
8. Join as a student at `/deltag/<code>/?lang=da`.

**Expected:** Live payload title and questions match the quiz on the teacher stage. The student sees question 1.

**Actual (independent run):**

- Teacher stage: `QA-QUIZ-Q1-Hvad er 2+2?`
- New room `FZ4FDE` poll payload: title `QA-QUIZ-A`, `qIndex=0`, first prompt empty.
- Student page: `1 / 1` with blank question and four blank option buttons.
- After the teacher clicked **Næste**, the same student saw `QA-QUIZ-Q2-Hovedstad?` in 630 ms, and the stored payload then matched `QA-QUIZ-LIVE-2Q`.

**Related reproduction — switching quiz without closing the room:**

1. Keep quiz room `QFAGF8` open.
2. Return to the quiz list and click **Spil** on a different quiz, e.g. the template “Hvad hjælper ofte hukommelsen?”.
3. Teacher stage shows the template question and `1 / 1`.
4. Room code stays `QFAGF8`.
5. Poll payload remains the previous quiz `QA-QUIZ-LIVE-2Q`.

Students stay on the old room content while the teacher looks at a different quiz.

This is in the live-delivery area this integration claims to fix. Poll with 35 clients worked; quiz start/switch did not.

Screenshots:

- `screenshots/quiz-2q-live-1920.png` (teacher sees Q1)
- `screenshots/student-quiz-fresh-q1-390.png` (student does not see that Q1)
- `screenshots/student-quiz-after-change-390.png` (student sees Q2 after Næste)
- `screenshots/quiz-switch-without-close-1920.png` (teacher switched quiz, same room code)

### D2 — FAIL — Widget palette star covers the add-widget button

**Severity:** functional/UX. A teacher can still add a widget by clicking the label, but the centre of the control is not the add action.

**Reproduction:**

1. Open `/da-dk/klasse/tavle/` at 1920×1080 with an existing board.
2. Click the centre of the **Overskrift** palette button.

**Actual:** Playwright’s centre click is intercepted by `button.edu-palette-star` (“Gør til favorit”). Measured overlap on the Overskrift control: star `88×52` over a `115×84` button. Clicking the visible label text added the heading.

This blocked the first automated board-save attempt until the label was used. Favouriting and adding a widget are different actions and should not share the same hit target.

Screenshot: `screenshots/board-heading-1920.png`, `screenshots/board-before-heading-1920.png`.

## 6. Integration-specific checks

| Claim | Independent result |
|---|---|
| Webhook rejects missing/invalid signature | **PASS** 401 |
| Webhook rejects stale signature | **PASS** 401 |
| Malformed JSON with valid signature | **PASS** 400 |
| Same purchase redelivery returns the same claim code | **PASS** |
| Refund after purchase | **PASS** |
| Refund before purchase closes that purchase | **PASS** when event times match the product rule |
| Redeem page | **PASS** |
| WooCommerce sender draft | PHP **51/51**; live install **UNVERIFIED** / out of scope |
| 35 joins from one school IP | **PASS** |
| Poll/student page hides teacher token | **PASS** |
| Room survives restart with 35 students and votes | **PASS** |
| Newer teacher quiz payload kept for students at start | **FAIL** (D1) |

## 7. Screenshots (synthetic data only)

Directory: `/mnt/ai-data2/eduars/reports/qa-grokbuild-phase2-claude-live-2026-12-29/screenshots/`

- `oidc-login-1920.png`
- `teacher-a-logged-in-1920.png`
- `class-28-dashboard-1920.png`
- `groups-1920.png`
- `lesson-1920.png`
- `stations-1920.png`
- `stations-restore-check-1920.png`
- `board-before-heading-1920.png`
- `board-heading-1920.png`
- `after-restart-dashboard-1920.png`
- `after-restart-board-1920.png`
- `after-restart-stations-1920.png`
- `teacher-b-dashboard-1920.png`
- `poll-room-open-1920.png`
- `live-35-teacher-1920.png`
- `quiz-switch-without-close-1920.png`
- `student-quiz-fresh-q1-390.png`
- `student-quiz-after-change-390.png`
- `redeem-page-1920.png`
- `redeem-success-1920.png`
- `viewport-1920.png`
- `viewport-390.png`

Evidence scripts and JSON: `/mnt/ai-data2/eduars/reports/qa-grokbuild-phase2-claude-live-2026-12-29/evidence/`

## 8. Environment notes

- Browser: Playwright with `executablePath=/usr/bin/chromium-browser`.
- `/api/mail/preview` is disabled in production mode; verification used the local outbox, which is the intended local-mail path.
- Node 20 remains below the engine range of several dependencies. That is a maintenance risk, not by itself the reason for this verdict.
- After QA, the process on `127.0.0.1:5292` is stopped with SIGTERM.

## 9. Verdict for Director

**REJECTED_FOR_RELEASE / FIXES_REQUIRED**

Do not merge this commit to `develop` on the strength of the developer 18/18 claim. Independent QA reproduced a live quiz delivery failure: students can join the room the teacher opened and not see the quiz the teacher is presenting. Poll/35-client/restart/isolation/SkoleABC signature and redeem paths did work on this isolated build.

Failed items:

1. **D1** live quiz start/switch publishes the wrong or empty payload to students.
2. **D2** board palette favourite star intercepts the add-widget button.

Blocked / unverified: OIDC, Brevo, live WooCommerce install, targeted stale-hydrate race injection.
