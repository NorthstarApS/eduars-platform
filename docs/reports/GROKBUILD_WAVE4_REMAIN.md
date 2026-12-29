# GrokBuild: Wave 4 remaining defects — 2026-12-29

**Date:** 29 December 2026  
**Role:** Developer implementation and developer testing only  
**Branch:** `fix/grokbuild-wave4-remain`  
**Base:** independently verified Wave 4 tip `7a12a1abd3a5f61ffe001bfd07bc63aa15805b17`  
**Implementation:** `cd210289488bdce170886f0865b29f6636378289`  
**Worktree:** `/mnt/ai-data2/eduars/worktrees/grokbuild-wave4-remain`  
**Status:** Developer-tested. **NOT_RELEASE_READY**. This work does not raise maturity, does not mark any module release-ready, and does not recommend a `develop` or `main` merge. Independent QA must retest later. This worker did not self-approve independent QA.

Secrets, passwords, connection strings, and `.env` values are omitted.

Independent QA of Wave 4 integration recorded **INDEPENDENT_QA_PASS / NOT_RELEASE_READY** on `7a12a1a`. Director verification recorded **VERIFIED_PASS**. This pass starts from that frozen tip and only addresses the confirmed remaining defects.

## Isolation

| Item | Value |
|---|---|
| Database | `eduars_dev_wave4_remain` |
| Port | `127.0.0.1:5322` (confirmed free before start; stopped after developer smoke) |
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
| Live SkoleABC shop | not opened |

## Confirmed remaining defects

| Defect | Independent finding on `7a12a1a` | This pass |
|---|---|---|
| Deep Numio lesson chrome | Overlay covered **Afslut lektion** until **Luk værktøj** | Lesson chrome stays reachable while the overlay is open. Closing the tool and ending the lesson both remain possible. Persist still works. |
| `live.sessions` hard cap | Five signed-in `/api/live/open` calls succeeded | Free cap 4 is enforced. The fifth open returns HTTP 403 `session-limit`. Earlier rooms stay open. |
| de/sv/nb remote strings | `/de-de/`, `/sv-se/`, `/nb-no/` showed Danish **Fjernbetjening** | Titles are **Fernbedienung**, **Fjärrkontroll**, **Fjernkontroll**. |
| Paired PIN remote | Same-account session remote; no PIN UI | Inspected product docs. PIN pairing is outside current documented scope. No new PIN product was invented. |

## PIN remote inspection

Existing product docs mention Teacher Remote as a classroom control and, in the data-model migration strategy, future short-lived device tokens. They do not specify a PIN pairing flow, PIN length, pairing UI, or acceptance criteria. Track 4 still lists Teacher Remote architecture as awaiting approved design. Wave 4 delivered a same-account, session-scoped remote. That remains the current documented control: the signed-in teacher controls only their own room. A paired PIN remote is not a currently specified missing classroom control, so this pass documents that honestly and does not invent a large new product.

## What changed

| Area | Change |
|---|---|
| Numio lesson overlay | In `.edu-lesson-live`, the Numio overlay stays inside the board wrap instead of covering the viewport. Lesson chrome, including **Afslut lektion** and **Videre**, stays visible and clickable. **Luk værktøj** remains on the overlay bar. |
| Live session cap | Signed-in opens count active `live_sessions` for that teacher against `live.sessions`. The free cap is 4. A rejected open returns `session-limit` and does not close or overwrite earlier rooms. Guest opens without an owner are unchanged. |
| Remote i18n | de/sv/nb packs now override the Teacher Remote strings instead of inheriting Danish. |
| Tests | `tests/wave4-remain.test.ts` covers overlay chrome, locale titles, same-account remote, and the postgres session cap. |

`workspace_snapshots.state` remains the authoritative store.

## Developer smoke

Measured on production build `127.0.0.1:5322`. Teacher actions used Chromium.

| Check | Result | Evidence |
|---|---|---|
| Email login, teachers A and B | **PASS** | Local outbox verification |
| Numio lesson step, overlay open | **PASS** | Overlay open; **Afslut lektion**, **Videre**, and **Luk værktøj** visible. Screenshot: `lesson-numio-overlay-chrome-1366.png` |
| **Afslut lektion** while overlay open | **PASS** | Click succeeded without closing the tool first. Lesson `W4R-NUMIO-LEKTION` remained. Screenshot: `lesson-numio-after-end-1366.png` |
| **Luk værktøj** still possible | **PASS** | Overlay closed; **Afslut lektion** remained reachable |
| Numio persist after lesson | **PASS** | Snapshot still held freehand objects |
| Live session cap | **PASS** | Four signed-in opens HTTP 200; fifth HTTP 403 `session-limit`; first four codes still open |
| de/sv/nb remote titles | **PASS** | Fernbedienung / Fjärrkontroll / Fjernkontroll. Screenshots: `remote-de-de-1366.png`, `remote-sv-se-1366.png`, `remote-nb-no-1366.png` |
| Teacher Remote isolation | **PASS** | Teacher A stayed `whisper`; teacher B set `talk` on B's room |

First smoke pass: 19/20. The timer-sound harness recorded peak 0 because the AnalyserNode hook collected no samples. The timer UI already showed `test · 0.141`. Retest **PASS**: peak 0.1406, 880 Hz band 210.

## Regression smoke

| Check | Result | Evidence |
|---|---|---|
| Timer **Afspil testlyd** | **PASS** after retest | Peak 0.1406, 880 Hz band 210 |
| Board favourite reload | **PASS** | Overskrift star `aria-pressed=true` after reload |
| Seating 390 | **PASS** | 28 unique occupied desks, min visual name size 12.00 px |
| Wheel marker | **PASS** | Selected `Elev 20`; slice 19, hub, and marker `20 · Elev 20` agreed |
| Live disconnect residual | **PASS** | Offline: `Elev 01 afbrudt`; reconnect: `Elever i rummet (1)` |
| Fagrum material reload | **PASS** | `W4R-SMOKE-DANSK` returned after wiping classroom localStorage |
| Teacher Remote isolation | **PASS** | Teacher B could not change teacher A's whisper state |

## Automated checks

| Check | Result |
|---|---|
| `npm run typecheck` | Passed |
| `npm test` | 2 + 219 passed, 0 failed |
| `NODE_ENV=production npm run build` | Passed |
| Production build hash (283 files) | `ff2a47cd4aed9d48bebdc9a8c7edd88055957eb062dab61a69fb4ddbad6866e4` |
| Public GitHub Actions | Eduars CI run `52640273073` on `cd21028` completed successfully. Tip CI is recorded in the director note after the docs commit |

## Remaining / blocked

- Independent QA has not retested this branch.
- Google/Microsoft login remains blocked without OIDC secrets. Credentials were not invented.
- Teacher Remote remains same-account and session-scoped. A paired PIN remote is outside current documented scope.
- Deep Numio lesson integration is improved for chrome reachability, persist, close, and return. It is still not a finished professional Numio lesson product, and Numio production was not changed.
- Materialeværksted, Aktivitetsløb, and Projektværksted were left untouched.
- This pass does not raise any module to professional or release-ready.

## Evidence

Directory: `/mnt/ai-data2/eduars/reports/grokbuild-wave4-remain-2026-12-29/`

- `evidence/developer-smoke.mjs`, `evidence/developer-smoke.json`
- `evidence/timer-sound-retest.mjs`, `evidence/timer-sound-retest.json`
- `logs/typecheck.log`, `logs/npm-test.log`, `logs/build-hash.log`, `logs/migrate.log`, `logs/server-5322.log`, `logs/developer-smoke.log`
- `screenshots/`

## Verdict

Developer Wave 4 remaining-defects pass: **PASS / NOT_RELEASE_READY**.

Do not merge to `develop` or `main`. Do not raise maturity. Independent QA must retest the Numio lesson chrome, live session cap, de/sv/nb remote strings, Teacher Remote isolation, persist, and the listed regression smoke.
