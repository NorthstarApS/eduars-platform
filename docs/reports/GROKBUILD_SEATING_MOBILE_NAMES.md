# GrokBuild seating mobile names — 2026-12-29

**Branch:** `fix/grokbuild-seating-mobile-names`  
**Commit:** `e959bf37183a870234de665f15d7aaa1b0047f8b` plus this CI note  
**Base:** `origin/fix/grokbuild-qa-20261229` `3c0fe886c6df5a728b1a6c777ee23efd177ea2d4` (unchanged after fetch)  
**Worktree:** `/mnt/ai-data2/eduars/worktrees/fix-grokbuild-seating-mobile-names`  
**Isolated verification:** `127.0.0.1:5298`, database `eduars_grokbuild_seating_mobile`  
**Developer production build hash (SHA-256 of `.output`, 275 files):** `b742a9a05c4073d3b36cf59378340c037a23e8815fbfa0ec3810ccb4a855e850`  
**Independent QA baseline remains authoritative.** This report records developer-tested status only. It does not raise maturity and does not mark the seating module release-ready.

Secrets, passwords, connection strings and `.env` values are omitted.

The independent QA environment on port `4391`, database `eduars_qa_indep_20261229`, was not modified, restarted or reused. Developer/QA worktrees for `fix/grokbuild-qa-20261229` and `qa/grokbuild-qa-20261229` stayed at `3c0fe88`. Main repo stayed on `main` `eac36a8`. Staging, RC1, production, DNS, Cloudflare, SkoleABC checkout and Numio ports `4390` / `5180` / `4295` were not touched.

## Defect

Independent QA of `3c0fe88` failed **QA-P2-003** at 390 px: 28 desk names scaled to **5.95 px** visual text (desk label box height 6.7 px) after floor scale-to-fit. Desktop 1366 and 1920 had already passed board-first layout, 15.62 px names, drag, save/reopen and fullscreen.

Original register: `/mnt/ai-data2/eduars/qa/independent-2026-12-29/EDUARS_BUG_REGISTER.md`  
Independent report: `/mnt/ai-data2/eduars/reports/qa-grokbuild-qa-20261229/INDEPENDENT_QA_REPORT.md`

## Reproduction on this worktree before the fix

Production build of `3c0fe88`, synthetic class `SEATING-MOBILE-5A` with `Elev 01`…`Elev 28`, Chromium `/usr/bin/chromium-browser`.

| Viewport | Result |
|---|---|
| 1366×768 | 28 unique names, visual size **15.62 px**, floor top 108 px |
| 390×844 | 28 unique names, visual size **5.95 px**, label box height 6.65 px, floor top 175 px |

This matches the independent 390 px measurement.

## Root cause

`SeatingTool` scaled the whole classroom floor with `transform: scale(fit)` where

`fit = min(1, availW / floorWidth, availH / floorHeight)`.

A 28-student grid is 7×4 desks, about 924×562 CSS px. At 390 px width the floor was scaled to about 0.38 so every desk fitted on screen. Desk labels are 15.2–15.62 px before scaling, so the visual name size became about 6 px. The previous board-first fix made the class visible; it did not keep the names readable.

## Fix

- `seatingFloorFit` still scale-to-fits when the result stays readable, but never shrinks names below **12 px**.
- At 390 px the floor uses fit **0.789**. Names measure **12.33 px**. The teacher pans the floor to see desks that sit outside the viewport.
- The scale wrapper now occupies the scaled width and height, so pan/scroll matches the visible floor.
- On viewports up to 900 px, a 14 px name list under the floor shows all 28 seated names without guessing.
- Tap a seated student, then tap another desk, to move or swap. This is the mobile move path when HTML5 drag is unreliable. Desktop HTML5 drag still swaps.
- Clicking a seated desk selects that student. Unseat is an explicit settings action.

Board-first layout is unchanged: at 1366, 1920 and 390 the class floor is in the first viewport, and settings are not stacked above the board.

## Measurements after the fix

| Check | Result |
|---|---|
| 390 px visual desk names | **12.33 px** (was 5.95 px); label box height 13.79 px |
| 390 px name list | 28 unique names, 14 px |
| 390 px unique students | 28, none missing or duplicated |
| 390 px board-first | floor top 175 px, first desk in view, `scrollY=0` |
| 390 px tap-move | Elev 01 and Elev 02 swapped; 28 unique kept |
| 390 px save/reopen | 28 unique names, 12.33 px |
| 1366×768 | board-first floor top 108 px; names **15.62 px**; fit 1 |
| 1920×1080 | board-first floor top 109 px; names **15.62 px**; fit 1 |
| Desktop drag | Elev 01 / Elev 02 swapped; 28 unique kept |
| Layout save/reopen | swapped order survived reload |
| Fullscreen | `document.fullscreenElement` = `.edu-seating-shell` |

Evidence outside the repo: `/mnt/ai-data2/eduars/reports/grokbuild-seating-mobile-names/`

## Tests

| Check | Result |
|---|---|
| `npm run typecheck` | PASS |
| `npm test` | **2 + 132** passed, 0 failed |
| `NODE_ENV=production npm run build` | PASS |
| Browser measurements 390 / 1366 / 1920 | PASS |
| Public GitHub CI on `e959bf3` | PASS — https://github.com/NorthstarApS/eduars-platform/actions/runs/52565217405 |

`tests/seating-mobile-names.test.ts` fails the old 3c0fe88 scale-to-fit at 390 px (visual size below 8 px) and requires the new fit to keep names at least 12 px. Desktop fit stays 1.

## Remaining risk

At 390 px the full 7-column floor is wider than the screen, so the teacher pans to see every desk. The 14 px name list under the floor shows all 28 names. Independent QA should retest 390 px name size, board-first desks, tap-move, drag, save/reopen and fullscreen on a frozen build.

Do not treat this developer report as independent maturity or release approval.

## Files changed

- `src/components/tools/SeatingTool.tsx`
- `src/lib/classroom/seating.ts`
- `src/lib/classroom/i18n.ts`
- `src/styles/classroom.css`
- `tests/seating-mobile-names.test.ts`
- `docs/reports/GROKBUILD_SEATING_MOBILE_NAMES.md`
