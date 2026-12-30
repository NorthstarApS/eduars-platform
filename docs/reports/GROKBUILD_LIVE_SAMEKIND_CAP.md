# GrokBuild: same-kind live-room cap — 2026-12-30

**Date:** 30 December 2026  
**Role:** Developer implementation and developer testing only  
**Branch:** `fix/grokbuild-live-samekind-cap`  
**Base:** independently verified Wave 4 remaining tip `c6e1ea2af284bd787c34d270134688ba5de542b0`  
**Worktree:** `/mnt/ai-data2/eduars/worktrees/grokbuild-live-samekind-cap`  
**Status:** Developer-tested. **NOT_RELEASE_READY**. This work does not raise maturity, does not mark any module release-ready, and does not recommend a `develop` or `main` merge. Independent QA must retest later. This worker did not self-approve independent QA.

Secrets, passwords, connection strings, and `.env` values are omitted.

Director verification of Wave 4 remaining defects recorded **VERIFIED_PASS / NOT_RELEASE_READY** on `c6e1ea2`. The residual note was that lobby `openLiveRoom` still closed same-kind rooms before the live-session cap. HTTP `/api/live/open` already asserted the cap first. Independent QA had retested API open and a mixed-kind lobby Spil after four lesson rooms, and had not retested a fifth same-kind lobby/lesson open while four same-kind rooms were already open.

## Isolation

| Item | Value |
|---|---|
| Database | `eduars_dev_live_samekind_cap` |
| Port | `127.0.0.1:5324` (confirmed free before start; stopped after developer smoke) |
| Mail | `EDUARS_MAIL_TRANSPORT=local` |
| Staging env | `EDUARS_NO_STAGING_ENV=1` |
| Env file | outside the repo, mode 600 |
| Users | synthetic `@example.test` teachers |
| Browser | `/usr/bin/chromium-browser` via Playwright, headless |
| QA baseline | `127.0.0.1:4391` remained listening, `/api/health` 200; not restarted or reused |
| Staging | `eduars-platform-staging.service` inactive |
| Main repo | stayed on `main` `eac36a8c69e26df6e2e73c0d6bcaa6884e92c153` |
| develop / RC2 | `04ff730` / `a1ceee0`, not mutated |
| Numio ports 4390/5180/4295/4297/4298 | untouched |
| Heartbeat files | `eduars-status.json`, `eduars-qa-independent.json`, `eduars-orchestration.json` not overwritten |
| Maturity file | not edited |
| Live SkoleABC shop | not opened |

## What the same-kind path actually did

Measured on the unfixed production build of `c6e1ea2` at `127.0.0.1:5324` before the fix.

| Path | What happened | Evidence |
|---|---|---|
| Default lesson lobby after four lesson rooms | `resumeLiveRoom` resumed the latest lesson room. `openLiveRoom` was not called. All four rooms stayed open. This is an intentional resume of an existing room. | `evidence/reproduce-unfixed.json` lesson step. Screenshot: `repro-unfixed-lesson-after-four-1366.png` shows code `BQ7WXB`. |
| Default quiz lobby after four quiz rooms | Same resume behaviour. Latest quiz stayed open and the other three quiz rooms stayed open. | `evidence/reproduce-unfixed.json` quiz step. |
| HTTP `/api/live/open` fifth same-kind lesson | HTTP 403 `session-limit`. The first four lesson rooms stayed open. | `evidence/reproduce-unfixed.json` apiFifth. |
| Direct lobby `openLiveRoom` while four lesson rooms were open | Defect. The server function closed all four lesson rooms, then created a new lesson room. The cap was bypassed because the close happened first. | `evidence/reproduce-unfixed-openfn.json`. Rooms `XCDNEH`, `J2YVSM`, `GGYTLH`, `HQ6JCG` were closed; a new lesson room was created. |
| Wall lobby: resume, **Luk rum**, then **Åbn elevrum** | Resume kept four wall rooms. **Luk rum** closed only the resumed room in Postgres. **Åbn elevrum** then called `openLiveRoom`, which closed the remaining three wall rooms and created a new one. No session-limit message. | `evidence/reproduce-unfixed-openfn.json`. Screenshot: `repro-unfixed-wall-close-then-open-1366.png`. |

`resumeLiveRoom` is a separate function from `openLiveRoom`. Resume was not the close-before-cap defect. The defect was the explicit lobby open, which closed every in-memory room of that kind for the signed-in teacher before `assertCanOpenLiveSession`.

`closeRoom` also deleted every other in-memory room of the same kind. After that, Postgres was only marked closed for the requested code, so sibling rooms could reappear on hydrate and then be wiped by the next `openLiveRoom`.

## What was fixed

| Area | Change |
|---|---|
| Lobby `openLiveRoom` | Delegates to `openHttpRoom`. The cap is asserted before a room is created. Existing rooms are not closed to make room for another. A rejected open returns `session-limit`, which the lobby already shows as **Loftet for live-rum er nået. Tidligere rum er bevaret.** |
| `closeRoom` / `closeLiveRoom` | Closing one room closes only that room. Other same-kind rooms stay open. |
| Resume | Unchanged. When a same-kind room already exists, the lobby still resumes the latest room instead of opening another. |
| HTTP `/api/live/open` | Already asserted the cap first. Unchanged. |

## Developer smoke

Measured on the fixed production build at `127.0.0.1:5324`. Teacher actions used Chromium.

| Check | Result | Evidence |
|---|---|---|
| Email login, teachers A and B | **PASS** | Local outbox verification |
| API same-kind cap | **PASS** | Four lesson opens HTTP 200; fifth HTTP 403 `session-limit`; first four codes stayed open |
| Lesson lobby after four lesson rooms | **PASS** | Resume of the latest lesson. `openLiveRoom` was not called. All four stayed open. Screenshot: `lobby-lesson-resume-after-four-1366.png` |
| Direct lobby `openLiveRoom` at the cap | **PASS** after clean retest | `session-limit`; the four lesson codes stayed open. First smoke pass closed one room with **Afslut lektion** before the call, so that attempt was under the cap and was not scored as the cap case. |
| Wall lobby resume after four wall rooms | **PASS** | Latest wall room shown; four wall rooms stayed open |
| Close one wall room | **PASS** | The other three wall rooms stayed open |
| **Åbn elevrum** while three same-kind rooms remain | **PASS** | Fourth room opened; the earlier three stayed open |
| Mixed-kind Klassequiz **Spil** after four lesson rooms | **PASS** after clean retest | UI showed **Loftet for live-rum er nået. Tidligere rum er bevaret.** Four lesson codes stayed open. Screenshot: `lobby-mixedkind-session-limit-retest-1366.png`. The first screenshot `lobby-mixedkind-session-limit-1366.png` resumed an older quiz room still present on disk from the unfixed reproduction and is not the cap result. |
| Teacher Remote isolation | **PASS** | Teacher A stayed `whisper`; teacher B set `talk` |
| Numio overlay **Afslut lektion** | **PASS** | Overlay open; **Afslut lektion** and **Luk værktøj** visible; end click succeeded. Screenshots: `lesson-numio-overlay-chrome-1366.png`, `lesson-numio-after-end-1366.png` |
| Board favourite reload | **PASS** | Overskrift star `aria-pressed=true` after reload. Screenshot: `smoke-fav-reload-1440.png` |
| Live disconnect residual | **PASS** | Offline: `Elev 01 afbrudt`; reconnect: `Elever i rummet (1)`. Screenshot: `smoke-disconnect-1440.png` |

## Automated checks

| Check | Result |
|---|---|
| `npm run typecheck` | Passed |
| `npm test` | 2 + 223 passed, 0 failed |
| `NODE_ENV=production npm run build` | Passed |
| Production build hash (284 files) | `7a6305ae645e4f09af92e8941c82d67b9f5c7d25c60b0ed810fd76252fb6e377` |
| Client entry | `/assets/index-r-YQg-nB.js` `dcf7172d352e9a6f923abc935ffeef5383faa5175ffca6708ceea1dc1be1f015` |
| Server entry | `server/index.mjs` `5ceb499d04bde0a349e7115551b0a84146731774dccb65bbecd9fe0972a1f17d` |

Public GitHub Actions is recorded in the director note after the tip is pushed.

## Remaining / blocked

- Independent QA has not retested this branch.
- Google/Microsoft login remains blocked without OIDC secrets. Credentials were not invented.
- Teacher Remote remains same-account and session-scoped.
- Deep Numio lesson integration still keeps chrome reachable. It is still not a finished professional Numio lesson product, and Numio production was not changed.
- Materialeværksted, Aktivitetsløb, and Projektværksted were left untouched.
- This pass does not raise any module to professional or release-ready.

## Evidence

Directory: `/mnt/ai-data2/eduars/reports/grokbuild-live-samekind-cap-2026-12-30/`

- `evidence/reproduce-unfixed.json`, `evidence/reproduce-unfixed-openfn.json`
- `evidence/developer-smoke.json`, `evidence/developer-smoke-retest.json`
- `logs/typecheck.log`, `logs/npm-test.log`, `logs/build.log`, `logs/build-hash.log`, `logs/server-5324.log`
- `screenshots/`

## Verdict

Developer same-kind live-room cap pass: **PASS / NOT_RELEASE_READY**.

Do not merge to `develop` or `main`. Do not raise maturity. Independent QA must retest the same-kind lobby open, the API cap, resume, and the listed regression smoke.
