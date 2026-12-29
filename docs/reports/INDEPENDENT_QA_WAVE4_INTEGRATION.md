# Independent QA report — GrokBuild Wave 4 integration

**Date:** 29 December 2026  
**Role:** Independent QA (test and report only; no product fixes)  
**Tester:** Grok 4.7 on evo (`10.0.0.10`) as `grokbot`  
**Overall verdict:** **INDEPENDENT_QA_PASS / NOT_RELEASE_READY**

This review does **not** raise maturity and does **not** mark the branch release-ready. Developer PASS claims in `docs/reports/GROKBUILD_WAVE4_INTEGRATION.md` and `/mnt/ai-data2/eduars/reports/grokbuild-wave4-integration-2026-12-29/` were used only as a requirement source. Every automated check, Chromium journey, snapshot, reload, fresh-login recovery, teacher isolation, incomplete-payload, class-cap, SkoleABC claim, viewport, remaining-item, and regression-smoke result below was measured on this QA worktree’s own production build.

Failed required items: **none**.  
Unverified required items: **none**.  
Blocked required items: **Google/Microsoft login** (OIDC secrets absent; recorded BLOCKED, credentials not invented).

## 1. Freeze identity and isolation

| Item | Value |
|---|---|
| Claimed branch | `feature/grokbuild-wave4-integration` |
| Frozen commit tested | `7a12a1abd3a5f61ffe001bfd07bc63aa15805b17` |
| Implementation commit | `b9bdc51b111104c728d70c9ac508aed354b84fcb` |
| Base | `a5a50abacbe56e28a256c8f1d4a35b0c720895c5` |
| Developer worktree (untouched) | `/mnt/ai-data2/eduars/worktrees/grokbuild-wave4-integration` HEAD `7a12a1a…` |
| QA worktree | `/mnt/ai-data2/eduars/worktrees/qa-grokbuild-wave4-integration` |
| QA branch | `qa/grokbuild-wave4-integration` created from the frozen commit; product tree left unmodified |
| Main repo | `/mnt/ai-data2/eduars/repos/eduars-platform` remained on `main` (`eac36a8c69e26df6e2e73c0d6bcaa6884e92c153`) |
| `develop` | `04ff730833cd24611d1c8087bc0447796108a236` |
| RC2 | `a1ceee0d31fb08b98dadb92f76bb636db13397c0`, not mutated |
| Independent production build hash (`npm run build:hash`, 283 files) | `1a7fef2b43333890e99476d6b0ee42d16a0273c1faf625c6273784100612fb29` |
| Client entry | `/assets/index-Bbu-xJtq.js` `5e6ab79d03ef8759ff0f690c6cc98ff792f719dc87e2c6992c0e72a2d0750429` |
| Server entry | `server/index.mjs` `8055bb524d56c6ac8b5cad3d81f1a5ff86e10096e6517f41af68acffa95bf035` |
| QA database | `eduars_qa_wave4_integration` (fresh; migrations `001`–`008` + Better Auth) |
| QA port | `127.0.0.1:5321` (confirmed free before start) |
| Mail | `EDUARS_MAIL_TRANSPORT=local` |
| Staging env | `EDUARS_NO_STAGING_ENV=1`; QA env file outside the repo, mode 600 |
| Node | `v20.20.2` |
| Browser | `/usr/bin/chromium-browser`, headed on dedicated Xvfb `:121` |

The served client entry on `5321` was `/assets/index-Bbu-xJtq.js`, matching this worktree’s production build.

Observed, not changed by this QA:

- Fetch was done with `sudo -n git -c safe.directory='*'`. After fetch, `origin/feature/grokbuild-wave4-integration` was `7a12a1abd3a5f61ffe001bfd07bc63aa15805b17`.
- QA baseline `127.0.0.1:4391` remained listening (`/api/health` HTTP 200) before, during, and after this QA. It was not restarted or reused.
- Developer database `eduars_dev_wave4_integration` and developer port `5320` were not used. Port `5320` was not listening.
- Staging `eduars-platform-staging.service` remained `inactive`.
- Production, DNS, Cloudflare, Numio production ports `4390`/`5180`/`4295`/`4297`/`4298`, `orchestration.db`, and the maturity file were not edited by this QA.
- Heartbeat files under `/mnt/ai-data2/eduars/reports/command-center/` were not written by this QA.
- Live SkoleABC shop was not opened.
- After QA, the process on `127.0.0.1:5321` was stopped. Baseline `4391` was left listening.

Synthetic teachers only: `qa-wave4-teacher-a-20261229@example.test`, `qa-wave4-teacher-b-20261229@example.test`, `qa-wave4-teacher-c-20261229@example.test`, and `qa-wave4-teacher-d-20261229@example.test`. Secrets are omitted.

Discarded harness results, not scored as product FAILs:

- The first Numio persist used a host `MT.open` object of type `text`. That JSON stored, but Numio does not draw `t: "text"`, so the canvas stayed empty. Later real UI pen strokes were used for persist/reload/fresh-login.
- The first wheel smoke captured a leftover remote pick (`Elev 12`) before a new spin finished (`selectedIndex` empty). A later completed-spin retest agreed.
- One claim screenshot captured a claim code and was deleted. Claim success was rechecked from the lesson UI and the isolated database.

## 2. Automated checks on the QA worktree

| Check | Result | Count / note |
|---|---|---|
| `npm ci --include=dev` | PASS | Node 20.20.2 |
| `npm run migrate` | PASS | `001`–`008` applied, auth tables created |
| `npm run typecheck` | PASS | `tsc --noEmit` exit 0 |
| `npm test` | PASS | **2 + 214** passed, **0** failed |
| `NODE_ENV=production npm run build` | PASS | exit 0 |

`npm test` wrote extra synthetic users into the isolated QA database. Staging/RC2/baseline databases were not used. Database inserts supported session-expiry and snapshot reads. They do not replace the UI create-and-save flows.

## 3. Teacher Remote

Required: teacher controls own-room timer, traffic, page, dice, and wheel at `/klasse/fjern/`; board hydrates newer revisions; reload keeps state; another teacher cannot control the room; incomplete commands return HTTP 400 without overwrite; unauthenticated remote returns 401.

| Check | Verdict | Independent evidence |
|---|---|---|
| Unauthenticated `/api/remote/state` and `/api/remote/command` | **PASS** | Both HTTP 401. UI: **Log ind for at styre tavlen.** Screenshot: `remote-unauth-1366.png`. |
| Email login, teacher A | **PASS** | Local outbox verification HTTP 200. Klasse was signed in, not **Kun lokalt**. |
| Remote timer start/pause | **PASS** | Remote UI showed **kører** after **Start**. Snapshot timer `endsAt` set, then cleared after **Pause**. |
| Remote traffic | **PASS** | **Hvisk** stored `traffic.level=whisper`. |
| Remote page | **PASS** | Board prepared with 2 pages. **Næste side** moved page 2 → 1. |
| Remote dice | **PASS** | Snapshot faces `[1, 3]`. Remote UI showed `1 · 3`. |
| Remote wheel | **PASS** | Snapshot pick **Elev 12**. Remote UI showed **Elev 12**. |
| Board hydrates newer revision | **PASS** | Board UI showed **Hvisk**, timer `04:59`, and dice after remote commands. Screenshot: `board-hydrated-whisper-1366.png`. |
| Remote reload keeps state | **PASS** | After reload, remote still showed `whisper`. Screenshot: `remote-reload-1366.png`. |
| Incomplete remote command | **PASS** | `{type:"traffic.set"}` returned HTTP 400 `invalid-remote-command`. Revision stayed 17. Whisper and class `QA-W4-KLASSE-A` kept. |
| Incomplete workspace payload | **PASS** | HTTP 400. Revision unchanged. Class kept. |
| Teacher B cannot control A | **PASS** | B remote **Tal** changed B’s room. A traffic stayed `whisper`. A snapshot had no B class. Screenshot: `remote-teacher-b-1366.png`. |

## 4. Isolated Numio host

Required: same-origin persist in `workspace_snapshots.state`; reload and fresh-login recovery if claimed. Numio production and ports 4390/5180/4295/4297/4298 were not used. The isolated Eduars `/numio/` iframe was used.

| Check | Verdict | Independent evidence |
|---|---|---|
| Same-origin host | **PASS** | Board overlay iframe `src` began `/numio/?eduarsInstance=…`. Frame origin matched `127.0.0.1:5321`. `window.MT.getState/open` present. `/numio/` HTTP 200. |
| Real UI pen persist | **PASS** | Teacher drew a freehand stroke with **Blyant**. Snapshot later stored two `free` objects (21 and 11 points) under `state.numio`. Screenshot: `numio-ui-pen-1366.png`. |
| Reload recovery | **PASS** | After wiping classroom localStorage and reloading, the overlay restored the stroke. Screenshot: `numio-ui-pen-reload-1366.png`. |
| Fresh login recovery | **PASS** | New context started with cookie count 0. After UI login, the overlay restored the same stroke. Screenshot: `numio-ui-pen-fresh-login-1366.png`. A copied session was not used. |

## 5. Class cap and synthetic SkoleABC

| Check | Verdict | Independent evidence |
|---|---|---|
| UI save of 20 classes | **PASS** | Teacher C created `QA-W4-CAP-01` … `QA-W4-CAP-20` in Chromium. Snapshot class count 20. |
| Class-cap rejection without overwrite | **PASS** | 21st class attempt showed **Klasseloftet er nået. Tidligere gemte data er bevaret.** Signed-in POST of 21 classes returned HTTP 403 `class-limit`. Revision stayed 24. Count stayed 20. `QA-W4-CAP-01` kept. `QA-W4-CAP-21` absent. Screenshot: `class-cap-1366.png`. |
| Isolated synthetic webhook | **PASS** | Bad signature HTTP 401. Signed `purchase.completed` HTTP 200 and issued a claim. Live shop not used. |
| Claim in UI | **PASS** | Teacher A redeemed the isolated code on `/da-dk/konto/indloes/`. Entitlement `skoleabc_access` active. Lesson **SkoleABC · Læseforståelse** imported. Class `QA-W4-KLASSE-A` kept. Screenshot: `skoleabc-lesson-ui-1366.png`. |
| `/api/entitlements/test` in production mode | **PASS** | HTTP 404. |

## 6. Account

| Check | Verdict | Independent evidence |
|---|---|---|
| Email login | **PASS** | Teachers A–D registered/verified/logged in through the real UI. |
| Logout 401 | **PASS** | After **Log ud på denne enhed**, `/api/workspace` and `/api/remote/state` returned 401. Re-login worked. |
| Session expiry 401 | **PASS** | Isolated DB sessions for teacher A were expired. Same cookies then returned 401 on workspace and remote. Re-login worked. |
| Guest migration | **PASS** | Teacher D had account class `QA-W4-KLASSE-D`, logged out, created guest class `QA-W4-GUEST`, logged in, chose **Gem alle**. Snapshot kept both classes. Screenshot: `guest-migration-1366.png`. |
| Access protection | **PASS** | Unauthenticated `/api/workspace` returned 401. |
| Google/Microsoft | **BLOCKED** | Account page: **Google, Microsoft, institutionelt SSO og UNI-Login er forberedt, men ikke konfigureret.** No Google/Microsoft buttons. Secrets were not invented. Screenshot: `account-sso-blocked-1366.png`. |

## 7. Viewports

| Check | Verdict | Evidence |
|---|---|---|
| 1366×768, 1920×1080, 390×844 on Teacher Remote, board, account, and Dansk | **PASS** | 12 measurements: overflowX ≤ 0, main visible, usable controls. Mobile remote remained usable. Screenshots: `viewport-*-{1366x768,1920x1080,390x844}.png`. |

## 8. Regression smoke

| Check | Verdict | Evidence |
|---|---|---|
| Board favourite reload | **PASS** | Overskrift star `aria-pressed=true` after reload. |
| Seating 390 | **PASS** | 28 unique occupied desks, min visual name size 12.00 px. Screenshot: `smoke-seating-390.png`. |
| Wheel marker | **PASS** | First smoke read a leftover remote pick before the new spin finished and was discarded. Retest: restored remote pick **Elev 12** agreed (`12 · Elev 12`). Completed spin selected **Elev 17**; marked slice, hub, pick, and marker `16 · Elev 17` agreed. Screenshot: `smoke-wheel-spin-retest-1920.png`. |
| Timer **Afspil testlyd** | **PASS** | Independent AnalyserNode peak 0.1406, 880 Hz band 210. |
| Live disconnect residual | **PASS** | Real Chromium student offline, harness leave calls 0. Teacher text: `Elever i rummet (1 · 0 forbundet · Elev 01 afbrudt)`. Reconnect restored `Elever i rummet (1)`. The leftover Numio lesson overlay covered the chrome in the screenshot; the disconnect string was still present in the teacher page text. |
| Fagrum material reload | **PASS** | `QA-W4-DANSK` returned after wiping classroom localStorage. Screenshot: `fagrum-dansk-reload-1366.png`. |

## 9. Disclosed remaining items, verified honestly

| Remaining item | Verdict | Independent finding |
|---|---|---|
| OIDC without secrets | **BLOCKED** | Confirmed. Google/Microsoft stay unavailable. |
| Deep Numio lesson integration | **UNVERIFIED** as a complete lesson product path; remaining confirmed | Teacher can add a Numio lesson step, start it, and draw. Overlay persist survived. **Luk værktøj** then **Afslut lektion** returned to the saved lesson. While the Numio overlay is open, the iframe covers **Afslut lektion** / **Videre**. That is still short of a finished lesson-open/save/return path. |
| `live.sessions` hard cap | Remaining confirmed | Five signed-in `/api/live/open` calls all succeeded. Free cap 4 is not enforced. |
| Paired PIN remote | Remaining confirmed | `/klasse/fjern/` is same-account and session-scoped. No PIN/pair UI. |
| de/sv/nb remote strings inherit Danish | Remaining confirmed | `/de-de/`, `/sv-se/`, and `/nb-no/` remote pages all showed **Fjernbetjening**. |

## 10. Remaining notes (not scored as required FAIL)

- Wave 4 does not raise any module to professional or release-ready.
- Materialeværksted, Aktivitetsløb, and Projektværksted were not in this wave’s required journeys.
- Numio persist on this isolated host covers same-origin overlay JSON. Deep lesson integration remains open, as disclosed.

## 11. Evidence

Directory: `/mnt/ai-data2/eduars/reports/qa-grokbuild-wave4-integration-2026-12-29/`

- `evidence/independent-journey.mjs`, `independent-followup.mjs`, `independent-lesson-return.mjs`, `independent-smoke.mjs`, `independent-wheel-retest.mjs`
- `evidence/independent-journey.json`, `independent-followup.json`, `independent-lesson-return.json`, `independent-smoke.json`, `independent-wheel-retest.json`
- `logs/typecheck.log`, `logs/npm-test.log`, `logs/build.log`, `logs/build-hash.log`, `logs/migrate.log`, `logs/server-5321.log`
- `screenshots/`

## Verdict

Independent Wave 4 QA: **INDEPENDENT_QA_PASS / NOT_RELEASE_READY**.

Do not merge to `develop` or `main`. Do not raise maturity. Do not mark release-ready.
