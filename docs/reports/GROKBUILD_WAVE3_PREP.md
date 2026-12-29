# GrokBuild: Wave 3 teacher preparation — 2026-12-29

**Date:** 29 December 2026  
**Role:** Developer implementation and developer testing only  
**Branch:** `feature/grokbuild-wave3-prep`  
**Base:** frozen independently QA-verified commit `2a6ea49fba7d36cf9ae9432145a0788a5b3f0506`  
**Implementation:** `f838ce45998a35c352a298570185b6a905a519bf`  
**Worktree:** `/mnt/ai-data2/eduars/worktrees/grokbuild-wave3-prep`  
**Status:** Developer-tested. **NOT_RELEASE_READY**. This work does not raise maturity, does not mark any module release-ready, and does not recommend a `develop` or `main` merge. Independent QA must retest later.

Secrets, passwords, connection strings, and `.env` values are omitted.

Independent QA of `2a6ea49` recorded **DISCONNECT_RESIDUAL_CLEARED / NOT_RELEASE_READY**. Wave 3 modules were previously only opened on develop `04ff730` and sat at QA level 1. This pass inspected the real UI first, then fixed the highest-risk defects that blocked teacher preparation.

## Isolation

| Item | Value |
|---|---|
| Database | `eduars_dev_wave3_prep` |
| Port | `127.0.0.1:5316` (confirmed free before start) |
| Mail | `EDUARS_MAIL_TRANSPORT=local` |
| Staging env | `EDUARS_NO_STAGING_ENV=1` |
| Env file | outside the repo, mode 600 |
| Users | synthetic `@example.test` teachers |
| Browser | `/usr/bin/chromium-browser` via Playwright |
| QA baseline | `127.0.0.1:4391` / `eduars_qa_indep_20261229` remained listening, `/api/health` 200; not restarted or reused |
| Staging | `eduars-platform-staging.service` inactive; 4188 not used |
| Main repo | stayed on `main` `eac36a8c69e26df6e2e73c0d6bcaa6884e92c153` |
| develop / RC2 | `04ff730` / `a1ceee0`, not mutated |
| Numio ports 4390/5180/4295/4297/4298 | untouched |
| Heartbeat files | `eduars-status.json`, `eduars-qa-independent.json`, `eduars-orchestration.json` not overwritten |
| Maturity file | not edited |

No existing Wave 3 branch was present after fetch. Unverified branches such as OIDC `aadad7f` and DnD `6a5558a` were not merged.

## What existed before the fix

On `2a6ea49`, the eight Wave 3 modules already opened from the real UI. Logged-in saves went through `workspace_snapshots.state`. A baseline Chromium pass on the unmodified tip found:

| Module | What worked | Highest-risk gap |
|---|---|---|
| Ugeplan | Assign a saved lesson to a weekday | Dangling lesson ids were not cleared; English copy still said the plan lived only in the browser |
| Lektionsforberedelse | Create a lesson, add steps, start teaching | Step minutes stayed 10; steps could not be reordered; a lesson could not be deleted |
| Boghylde | Add and edit a book for the active class | Shelf view had no delete; empty/NaN goal was accepted |
| Video | Pause questions and demo clip | Title/link/before/after saved only on blur, so a typed title was lost on navigation |
| Normalsideberegner | New document, 2400 characters = 1.000 ns, server save | No new blocker found in this pass |
| Tjekliste | Add and tick items | Item text could not be edited; ids used `Date.now()` |
| Brain breaks | Filter, spin, favourite | Favourite persisted after the later journey; no new blocker found |
| Fagrum | Dansk, sprog, historie, naturfag, geografi, musik opened | Canned classroom drills only; teacher cannot create own materials; scores are not stored |

Incomplete `POST /api/workspace` payloads were not fully controlled. A partial object could be normalised into empty collections and overwrite saved teacher materials.

## What changed

| Area | Change |
|---|---|
| `LessonFlowTool.tsx` | Edit step minutes, move steps up/down, delete a lesson, clear that lesson from the week plan |
| `VideoTool.tsx` | Persist link, title, before, after, and pauses on change |
| `StudioExtras.tsx` | Edit checklist text; new items use `uid("chk")` |
| `BookshelfTool.tsx` | Delete from the edit form; ignore invalid reading goals; clamp page counts |
| `workspace-payload.ts` | Require a complete classroom snapshot; reject incomplete books, checklist, week plan, video, and missing step minutes |
| `storage.ts` | Clear week-plan days that point at missing lessons; repair malformed checklist/video/brain values on load |
| `i18n.ts` | New lesson/checklist strings; English week-plan copy now says the account is the store |
| `tests/wave3-prep.test.ts` | Payload rejection, no overwrite, isolation, dangling week-plan ids, UI source checks |

`workspace_snapshots.state` remains the authoritative store for a signed-in teacher. localStorage stays a cache.

## Developer journey

Measured on production build `127.0.0.1:5316`. Teacher actions used the real Chromium UI.

| Check | Result | Evidence |
|---|---|---|
| Create/edit lesson: title, 25 minutes, reorder | **PASS** | First step `Tjekliste`, minutes `25` |
| Assign edited lesson to Monday | **PASS** | Week plan showed the lesson and **Start mandagens time** |
| Add and edit a book | **PASS** | Edited title visible after save. Delete from the edit form is in the UI; the final journey did not click delete |
| Video title typed and left without blur | **PASS** | Title recovered after navigating away and back |
| Normal pages 2400 characters | **PASS** | UI showed `1.000 ns` |
| Checklist add and edit | **PASS** | Edited item text remained |
| Brain-break favourite | **PASS** | Star `aria-pressed=true` |
| Fagrum pages open | **PASS** | All six rooms opened; none offered teacher-created materials |
| Snapshot after UI save | **PASS** | Lesson, week plan, book, page, checklist, video, brain favourite in `workspace_snapshots.state` |
| Reload after wiping `eduars.classroom.v1` | **PASS** | Server restored the prep materials |
| Fresh login in a separate profile, cookie count 0 | **PASS** | Lesson, book, and checklist recovered. Week plan, video, pages, and brain favourite were recovered on the same-profile reload, not on this fresh-login check |
| Teacher B isolation | **PASS** | Teacher B did not see teacher A lesson or book. The harness also required teacher A class name to be absent from teacher B bookshelf |
| Incomplete workspace payload | **PASS** | HTTP 400 `invalid-workspace-payload`; revision unchanged |
| Viewports 1366×768, 1920×1080, 390×844 | **PASS** | No horizontal overflow on the exercised prep pages |

## Regression smoke

| Check | Result | Evidence |
|---|---|---|
| Timer **Afspil testlyd** | **PASS** | Independent AnalyserNode peak 0.1406, 880 Hz band 210 |
| Board favourite reload | **PASS** | Overskrift star `aria-pressed=true` after reload |
| Seating 390 | **PASS** | 28 unique occupied desks, min visual name size 12.00 px |
| Wheel marker | **PASS** | Selected `Elev 17`, marked slice, hub, and marker agreed |
| Live disconnect residual | **PASS** | Real Chromium offline, no harness leave. Teacher bar: `Elever i rummet (1 · 0 forbundet · Elev 01 afbrudt)`, then reconnect `Elever i rummet (1)` |

## Automated checks

| Check | Result |
|---|---|
| `npm run typecheck` | Passed |
| `npm test` | 2 + 199 passed, 0 failed |
| `NODE_ENV=production npm run build` | Passed |
| Public GitHub Actions | Eduars CI run `52618922066` on `f838ce4` completed successfully. Tip CI is recorded in the director note after the docs commit |

## Remaining work

- Independent QA has not retested this branch.
- Fagrum remains canned classroom practice. Teachers cannot create or save their own subject materials.
- Boghylde still has reader and month, not a loan/status journey.
- Local video files stay on the device; only the YouTube/setup fields follow the account.
- Week-plan **Start mandagens time** was visible after assign; a full start-from-week-plan teaching run was not re-measured in the final journey.
- Lesson delete and bookshelf delete are in the UI and covered by source tests. The final Chromium journey edited those modules and did not click delete.
- Fresh-login recovery in a separate profile was measured for lesson, book, and checklist. Other prep fields were measured on same-profile reload after wiping localStorage.
- Wave 2 quality is still not level 5. This pass does not raise any module to professional or release-ready.
- OIDC remains blocked without secrets.
- Materialeværksted, Aktivitetsløb, and Projektværksted were left untouched.

## Evidence

Directory: `/mnt/ai-data2/eduars/reports/grokbuild-wave3-prep-2026-12-29/`

- `evidence/inspect-baseline.mjs`, `evidence/developer-journey.mjs`, `evidence/developer-smoke.mjs`
- `evidence/developer-journey.json`, `evidence/developer-smoke.json`
- `logs/typecheck.log`, `logs/npm-test.log`, `logs/build.log`, `logs/migrate.log`, `logs/server-5316.log`
- `screenshots/`

## Verdict

Developer Wave 3 teacher-preparation pass: **PASS / NOT_RELEASE_READY**.

Do not merge to `develop` or `main`. Do not raise maturity. Independent QA must retest create/edit, server save, reload, fresh login, teacher isolation, incomplete payloads, viewports, and the listed regression smoke.
