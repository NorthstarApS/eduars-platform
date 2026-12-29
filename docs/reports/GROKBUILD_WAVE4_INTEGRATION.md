# GrokBuild: Wave 4 cross-cutting integration — 2026-12-29

**Date:** 29 December 2026  
**Role:** Developer implementation and developer testing only  
**Branch:** `feature/grokbuild-wave4-integration`  
**Base:** frozen independently QA-verified commit `a5a50abacbe56e28a256c8f1d4a35b0c720895c5`  
**Implementation:** `b9bdc51b111104c728d70c9ac508aed354b84fcb`  
**Worktree:** `/mnt/ai-data2/eduars/worktrees/grokbuild-wave4-integration`  
**Status:** Developer-tested. **NOT_RELEASE_READY**. This work does not raise maturity, does not mark any module release-ready, and does not recommend a `develop` or `main` merge. Independent QA must retest later. This worker did not self-approve independent QA.

Secrets, passwords, connection strings, and `.env` values are omitted.

Independent QA of Wave 3 remaining gaps recorded **INDEPENDENT_QA_PASS / NOT_RELEASE_READY** on `a5a50ab`. `EDUARS_MODULE_MATURITY.md` still lists Teacher Remote as PLANLAGT, Numio in Eduars as level 1, SkoleABC/entitlements as UNVERIFIED, email login as level 2, and Google/Microsoft as PLANLAGT on develop. This pass does not edit that file.

## Isolation

| Item | Value |
|---|---|
| Database | `eduars_dev_wave4_integration` |
| Port | `127.0.0.1:5320` (confirmed free before start; stopped after developer smoke) |
| Mail | `EDUARS_MAIL_TRANSPORT=local` |
| Staging env | `EDUARS_NO_STAGING_ENV=1` |
| Env file | outside the repo, mode 600 |
| Users | synthetic `@example.test` teachers |
| Browser | `/usr/bin/chromium-browser` via Playwright, headless |
| QA baseline | `127.0.0.1:4391` / `eduars_qa_indep_20261229` remained listening, `/api/health` 200; not restarted or reused |
| Staging | `eduars-platform-staging.service` inactive |
| Main repo | stayed on `main` `eac36a8c69e26df6e2e73c0d6bcaa6884e92c153` |
| develop / RC2 | `04ff730` / `a1ceee0`, not mutated |
| Numio ports 4390/5180/4295/4297/4298 | untouched |
| Heartbeat files | `eduars-status.json`, `eduars-qa-independent.json`, `eduars-orchestration.json` not overwritten |
| Maturity file | not edited |
| Live SkoleABC shop | not opened, not checked out |

## Inspection on a5a50ab

| Area | What existed | Highest-risk gap |
|---|---|---|
| Teacher Remote | No `/klasse/fjern` route, no remote command API | Teachers could not control classroom tools from a second device |
| Numio in Eduars | Static `/numio/` iframe, no persist through `window.MT` | Overlay work disappeared; no Eduars host adapter on this lineage |
| SkoleABC / entitlements | Tables, webhook, claim, `entitlementsFor()`, unused `can()` | Class cap was not enforced on save |
| Shared accounts | Email/password, local mail, 14-day session, cookie cache off, guest migration | OIDC secrets absent; Google/Microsoft stay blocked |
| Unverified branches | `feature/phase2-oidc-login` `aadad7f`, `feature/numio-eduars-host-adapter` `b7bc3ba` | Not based on `a5a50ab`; not independently verified; not merged |

## What changed

| Area | Change |
|---|---|
| Teacher Remote | `/da-dk/klasse/fjern/` controls the signed-in teacher's own board: page, timer, traffic, dice, wheel. Commands write `workspace_snapshots.state`. The board polls `/api/remote/state` and hydrates a newer revision. Another teacher only controls their own room. Incomplete commands return HTTP 400. |
| Remote/board consistency | The remote page does not save workspace state. Board polling skips unsaved local edits. Save-timer is cleared after debounce so polling can resume. |
| Numio host | Same-origin iframe uses `window.MT.getState/open`. Overlay/widget JSON persists in `state.numio`. `public/numio` was not edited. Numio production ports were not used. |
| Entitlements | Save rejects a class-count increase above `classes.create` with `class-limit` and keeps the previous snapshot. Isolated postgres tests grant, expire, and revoke synthetic entitlements without deleting teaching data. Production runtime keeps `/api/entitlements/test` disabled. |
| Payload validation | Incomplete `numio` and `wheelPick` payloads fail controlled. |
| Isolation helpers | `scripts/migrate.mjs` and `vite.config.ts` skip `/etc/eduars-staging/app.env` when `EDUARS_NO_STAGING_ENV=1`. |
| Tests | `tests/wave4-integration.test.ts` covers remote commands, incomplete payloads, teacher isolation, synthetic entitlements, and class cap. |

`workspace_snapshots.state` remains the authoritative store. Unverified OIDC and Numio host-adapter branches were not merged.

## Developer journey

Measured on production build `127.0.0.1:5320`. Teacher actions used the real Chromium UI.

| Check | Result | Evidence |
|---|---|---|
| Email login, teacher A | **PASS** | Local outbox verification |
| Google/Microsoft buttons absent | **PASS** | Account page states SSO is prepared but not configured |
| Remote timer start and traffic whisper | **PASS** | Remote UI showed running timer; snapshot had whisper |
| Board saw remote traffic | **PASS** | Three traffic dots after poll |
| Remote reload | **PASS** | Whisper remained after reload |
| Incomplete remote command | **PASS** | HTTP 400; revision 132 unchanged; whisper kept |
| Incomplete workspace payload | **PASS** | HTTP 400; revision unchanged; class kept |
| Teacher B cannot control A | **PASS** | A's traffic stayed whisper |
| Numio overlay iframe and `window.MT` | **PASS** | Same-origin host API present; `/numio/` 200 |
| Guest migration | **PASS** | Dialog **Gem alle**; guest class kept with account class |
| Logout | **PASS** | `/api/workspace` and `/api/remote/state` returned 401 |
| Session expiry | **PASS** | Expired DB session returned 401; re-login worked |
| Wave 3 Fagrum material reload | **PASS** | `W4-DANSK` returned after wiping localStorage |
| Synthetic SkoleABC webhook | **PASS** | Isolated signed purchase+claim; class kept; bad signature 401 |
| Test grants in production mode | **PASS** | `/api/entitlements/test` returned 404 |
| Viewports 1366×768, 1920×1080, 390×844 | **PASS** | Remote UI usable, no horizontal overflow |
| Unauthenticated remote | **PASS** | HTTP 401 |

Journey total: 33/33 PASS.

## Regression smoke

| Check | Result | Evidence |
|---|---|---|
| Timer **Afspil testlyd** | **PASS** | Peak 0.1406, 880 Hz band 211 |
| Board favourite reload | **PASS** | Overskrift star `aria-pressed=true` after reload |
| Seating 390 | **PASS** | 28 unique occupied desks, min visual name size 12.00 px |
| Wheel marker | **PASS** | Selected `Elev 23`; slice 22, hub, and marker `23 · Elev 23` agreed |
| Live disconnect residual | **PASS** | Offline: `Elev 01 afbrudt`; reconnect: `Elever i rummet (1)` |
| Wave 3 Fagrum material reload | **PASS** | `W4-SMOKE-DANSK` returned after localStorage wipe |

Smoke total: 9/9 PASS.

## Automated checks

| Check | Result |
|---|---|
| `npm run typecheck` | Passed |
| `npm test` | 2 + 214 passed, 0 failed |
| `NODE_ENV=production npm run build` | Passed |
| Production build hash (283 files) | `2739f7f11657489c42f0bb5b18bb0890557f32d556c5528641a49c323a9aaf46` |

| Public GitHub Actions | Eduars CI run `52634956576` on `b9bdc51` completed successfully. Tip CI is recorded in the director note after the docs commit |

## Remaining work

- Independent QA has not retested this branch.
- Google/Microsoft login remains blocked without OIDC secrets. `feature/phase2-oidc-login` was not merged.
- Numio persist covers same-origin `window.MT` on this isolated Eduars build. Deep lesson-open/save/return and the unverified host-adapter branch remain open. Numio production was not changed.
- `live.sessions` is still not hard-capped, because one lesson can open several room kinds.
- Teacher Remote is same-account and session-scoped. It is not a paired second-device PIN remote.
- de/sv/nb remote strings inherit Danish on this pass.
- Materialeværksted, Aktivitetsløb, and Projektværksted were left untouched.
- Wave 2 quality is still not level 5. This pass does not raise any module to professional or release-ready.

## Evidence

Directory: `/mnt/ai-data2/eduars/reports/grokbuild-wave4-integration-2026-12-29/`

- `evidence/developer-journey.mjs`, `evidence/developer-smoke.mjs`
- `evidence/developer-journey.json`, `evidence/developer-smoke.json`
- `logs/typecheck.log`, `logs/npm-test.log`, `logs/build.log`, `logs/build-hash.log`, `logs/migrate.log`, `logs/server-5320.log`
- `screenshots/`

## Verdict

Developer Wave 4 integration pass: **PASS / NOT_RELEASE_READY**.

Do not merge to `develop` or `main`. Do not raise maturity. Independent QA must retest Teacher Remote, Numio host persist, synthetic entitlements, account session/logout/guest migration, incomplete payloads, viewports, and the listed regression smoke.
