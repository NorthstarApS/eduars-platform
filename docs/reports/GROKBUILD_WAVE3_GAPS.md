# GrokBuild: Wave 3 remaining gaps — 2026-12-29

**Date:** 29 December 2026  
**Role:** Developer implementation and developer testing only  
**Branch:** `feature/grokbuild-wave3-gaps`  
**Base:** frozen independently QA-verified commit `3479b179bb77ff2fcf4e8fafa1bb6d77902899b9`  
**Implementation:** `c93bcd7d4f3d3fb688954902483a6df9ba9ae772`  
**Worktree:** `/mnt/ai-data2/eduars/worktrees/grokbuild-wave3-gaps`  
**Status:** Developer-tested. **NOT_RELEASE_READY**. This work does not raise maturity, does not mark any module release-ready, and does not recommend a `develop` or `main` merge. Independent QA must retest later. This worker did not self-approve independent QA.

Secrets, passwords, connection strings, and `.env` values are omitted.

Independent QA of `3479b17` recorded **INDEPENDENT_QA_PASS / NOT_RELEASE_READY**. Director verification was **VERIFIED_PASS**. Claimed Wave 3 prep fixes were independently closed. Three gaps remained open: Fagrum teacher-created materials, Boghylde loan/status, and local video file persistence honesty.

## Isolation

| Item | Value |
|---|---|
| Database | `eduars_dev_wave3_gaps` |
| Port | `127.0.0.1:5318` (confirmed free before start) |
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

## What changed

| Area | Change |
|---|---|
| `SubjectMaterialsPanel.tsx` | Teachers can create, edit, and delete own materials in each of the six subject rooms |
| `SubjectTools.tsx` | Canned drills remain; own-materials panel is added to dansk, sprog, historie, naturfag, geografi, and musik |
| `BookshelfTool.tsx` | Book status `available` / `loaned` / `returned`, borrower, list actions, and form fields. Add/edit/delete/goal/page-clamp stay |
| `VideoTool.tsx` | Persist source and file name; keep file bytes on the device; show that the file is not stored on the server; persist setup through a ref so later field edits do not drop the file name |
| `storage.ts` | `subjectMaterials`, book status/borrower, video `source`/`fileName`; load repairs older snapshots |
| `workspace-payload.ts` | Incomplete materials, invalid book status, and invalid video source fail with HTTP 400 |
| `workspace-conflict.ts` / `guest-migrate.ts` | Merge teacher materials and keep remapped guest books valid |
| `i18n.ts` | Danish and English strings, plus de/sv/nb so verified surfaces do not fall back |
| `tests/wave3-gaps.test.ts` | Payload rejection, no overwrite, isolation, load repair, UI source checks |

`workspace_snapshots.state` remains the authoritative store for a signed-in teacher. localStorage stays a cache. No cloud video storage was added.

## Video persistence decision

Local video **bytes** stay on the device. That is acceptable product behaviour if the UI says so. The previous UI already mentioned that a local file stays on the device, but the chosen file name disappeared after reload and the setup could look saved when the file itself was not.

This pass persists `videoSetup.source` and `videoSetup.fileName` on the account. After reload or fresh login, the teacher sees the saved file name and an explicit instruction to choose the file again. The file contents are not written to `workspace_snapshots.state`. YouTube link, title, before/after, and pauses continue to follow the account.

## Developer journey

Measured on production build `127.0.0.1:5318`. Teacher actions used the real Chromium UI.

| Check | Result | Evidence |
|---|---|---|
| Create own materials in all six Fagrum | **PASS** | Each room showed the new title after save |
| Edit Dansk material | **PASS** | Edited title remained |
| Delete Musik material | **PASS** | Deleted title left the room |
| Book loan, return, reloan | **PASS** | List showed `Udlånt`, then `Afleveret`, then `Udlånt` with borrower `Elev 02` |
| Invalid reading goal | **PASS** | Empty goal left `25` |
| Local video file name and honest copy | **PASS** | UI showed `w3g-local-clip.mp4` and that the file stays on the device |
| Snapshot after UI save | **PASS** | Materials, loaned book, video title, file name, and `source: file` in `workspace_snapshots.state` |
| Reload after wiping `eduars.classroom.v1` | **PASS** | Materials, loan status, video title, and file name returned; UI asked to choose the file again |
| Fresh login in a separate profile, cookie count 0 | **PASS** | Dansk material, Geografi material, loaned book, and video title recovered |
| Teacher B isolation | **PASS** | Teacher B did not see teacher A material, book, or video title |
| Incomplete workspace payload | **PASS** | HTTP 400 `invalid-workspace-payload`; revision unchanged; material kept |
| Viewports 1366×768, 1920×1080, 390×844 | **PASS** | No horizontal overflow on dansk, boghylden, videovisning |

## Regression smoke

| Check | Result | Evidence |
|---|---|---|
| Lesson minutes 25 | **PASS** | Minutes input `25` |
| Checklist edit | **PASS** | Edited item text remained |
| Timer **Afspil testlyd** | **PASS** | AnalyserNode peak 0.1406, 880 Hz band 211 |
| Board favourite reload | **PASS** | Overskrift star `aria-pressed=true` after reload |
| Seating 390 | **PASS** | 28 unique occupied desks, min visual name size 12.00 px |
| Wheel marker | **PASS** | Selected `Elev 08`; marked slice, hub, and marker agreed |
| Live disconnect residual | **PASS** | Real Chromium offline, no harness leave. Teacher bar: `Elever i rummet (1 · 0 forbundet · Elev 01 afbrudt)`, then reconnect `Elever i rummet (1)` |

## Automated checks

| Check | Result |
|---|---|
| `npm run typecheck` | Passed |
| `npm test` | 2 + 205 passed, 0 failed |
| `NODE_ENV=production npm run build` | Passed |
| Production build hash (281 files) | `8d4982d0cdfe0117a91dd1c0d771deee63c824ccd07c9766700477e5ea9484e3` |
| Public GitHub Actions | Eduars CI run `52627054575` on `c93bcd7` completed successfully. Tip CI is recorded in the director note after the docs commit |

## Remaining work

- Independent QA has not retested this branch.
- Local video file bytes remain device-local by design. After reload the teacher must choose the file again.
- Canned Fagrum drills remain starters; scores from those drills are still not stored.
- Wave 2 quality is still not level 5. This pass does not raise any module to professional or release-ready.
- OIDC remains blocked without secrets.
- Materialeværksted, Aktivitetsløb, and Projektværksted were left untouched.

## Evidence

Directory: `/mnt/ai-data2/eduars/reports/grokbuild-wave3-gaps-2026-12-29/`

- `evidence/developer-journey.mjs`, `evidence/developer-smoke.mjs`
- `evidence/developer-journey.json`, `evidence/developer-smoke.json`
- `logs/typecheck.log`, `logs/npm-test.log`, `logs/build.log`, `logs/build-hash.log`, `logs/migrate.log`, `logs/server-5318.log`
- `screenshots/`

## Verdict

Developer Wave 3 remaining-gaps pass: **PASS / NOT_RELEASE_READY**.

Do not merge to `develop` or `main`. Do not raise maturity. Independent QA must retest Fagrum teacher materials, Boghylde loan/status, video file-name honesty, server save, reload, fresh login, teacher isolation, incomplete payloads, viewports, and the listed regression smoke.
