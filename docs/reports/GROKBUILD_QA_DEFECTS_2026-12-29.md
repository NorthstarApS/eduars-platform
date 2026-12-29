# GrokBuild QA defect closure — 2026-12-29

**Branch:** `fix/grokbuild-qa-20261229`  
**Commit:** `5a34a9a95914ff6f342dee6a53a5756c57a0f73b` plus this report update  
**Base:** `origin/develop` `04ff730833cd24611d1c8087bc0447796108a236` (unchanged after fetch)  
**Worktree:** `/mnt/ai-data2/eduars/worktrees/fix-grokbuild-qa-20261229`  
**Isolated verification:** `127.0.0.1:5294`, database `eduars_grokbuild_qa_fix`  
**Build hash (developer build):** `ab5a1a3665c339a4d739a3f43511ef46a87231174d10fd86116beb7c97edaa7e`  
**Independent QA baseline remains authoritative:** 48 modules; 7 planned, 4 unverified, 28 level 1, 8 level 2, 1 level 3, 0 at 4/5/6. Nothing is release-ready. This report records developer-tested status only. It does not raise independent maturity.

Secrets, passwords, connection strings and `.env` values are omitted.

The independent QA environment on commit `04ff730`, port `4391`, database `eduars_qa_indep_20261229` was not modified, restarted or reused.

## Later branches inspected, not merged

| Branch | SHA | Contained a verified fix for this round? |
|---|---|---|
| `feature/phase2-dnd-board-seating` | local `6a5558a` | Partial BoardTool hydration from workspace state. Not on origin, not QA-approved, large DnD rewrite. Hydration idea reused; branch not merged. |
| `feature/phase2-oidc-login` | `aadad7f` | No |
| `feature/phase2-realtime-loadtest` | `20d7a55` | No |
| `fix/grokbuild-live-delivery` | `77f61c0` | No |
| `integrate/grokbuild-phase2-claude-live` | `5673d6e` | No |
| `feature/grokbuild-i18n` | `9253749` | No |
| `feature/grokbuild-claude-integration` | `38b228f` | No |

## QA-P1-001 — Board favorites

**Developer result against accept criteria:** PASS (pending independent retest)

**Root cause:** `BoardTool` wrote `boardWidgetFavs` / `boardWidgetRecent` into workspace state, but the palette hydrated `aria-pressed`, Favoritter and Senest brugte from `localStorage` keys `eduars.board.widgetFavs` and `eduars.board.widgetRecent`. After reload or a new profile the UI ignored PostgreSQL.

**Fix:** Palette favorites and recent widgets now read `state.boardWidgetFavs` and `state.boardWidgetRecent`. Toggle and add-widget update workspace state, which autosaves to `workspace_snapshots.state`. Legacy localStorage keys remain a one-time migration into workspace state, then UI no longer treats them as the source of truth.

**localStorage scan:** Remaining `localStorage` use is guest/session classroom cache, conflict backups, live-room helpers and the legacy migration above. Checklist, brain favorites and video setup were already migrated in P1.5. Board widget favorites/recent were the remaining teacher preference that the UI treated as local-only.

**Tests:**
- Unit/PostgreSQL: favorites and recent persist per teacher and stay isolated (`tests/qa-defects-20261229.test.ts`)
- Browser: star + Favoritter; DB contains `timer`; localStorage cleared; reload; second browser profile; teacher B isolation; recent dice after add; server restart

**Remaining risk:** Classroom/presentation mode hides the widget palette, so favorites are verified in teacher studio. Independent QA should still retest a new named build.

## QA-P2-001 and QA-P2-002 — Groups incomplete settings

**Developer result against accept criteria:** PASS (pending independent retest)

**Root cause:** `state.groupSettings?.[cls.id] ?? emptyGroupSettings()` only defaulted when the whole class object was missing. A partial object without `saved` crashed on `settings.saved.map`. Missing `mode`/`size`/`count` made mix fail. Load copied `groupSettings` without per-class normalization.

**Can the bad structures arise in normal use?** Current Groups UI writes a complete settings object after the first patch. Incomplete objects can still appear from older snapshots, guest migration of partial objects, API/manual writes, or any save that stored a partial `groupSettings[classId]`. Opening Grupper on such a snapshot was enough to crash. Load now normalizes every class entry.

**Fix:** `normalizeGroupSettings` fills `saved`, `mode`, `size`, `count`, locks, history, names and related fields without dropping existing saved compositions. `formGroups` defaults missing mode/size/count. Groups UI reads and writes normalized settings.

**Tests:**
- Unit: missing `saved`/mode/size/count; saved groups preserved; 28-student mix
- Browser: DB patched to `{ mode: "size" }` without `saved`; page opens; mix 28; move; lock; name; save `QA-Hold-28`; reload reuse; stations show class students; server restart reuse

**Remaining risk:** Independent QA should retest incomplete snapshots and the 28-student journey on a new build.

## QA-P2-007 — Incomplete workspace payloads

**Developer result against accept criteria:** PASS (pending independent retest)  
**Priority:** remains P2. Ordinary teacher UI sends a complete payload. The defect is reachable from incomplete API/manual writes and from older snapshots that lacked `toolId` or `createdAt` if those holes were posted back unchanged.

**Root cause:** Save projected `lesson_steps.tool_id` (NOT NULL) and `normal_page_docs.created_at`. Incomplete payloads failed inside the write and returned 500 `workspace-save-failed`. The UI error was not a controlled validation failure.

**Fix:** `validateWorkspacePayload` / `assertWorkspacePayload` reject incomplete lessons and pages before the transaction. `/api/workspace` returns 400 `invalid-workspace-payload` with `Ugyldige data blev afvist. Tidligere gemte data er bevaret.` Teacher save surfaces the same message and does not apply a partial overwrite. Load still repairs older snapshots (`toolId` → `tavle`, missing page timestamps filled) so ordinary reopen/save can proceed.

**Tests:**
- Unit: missing step `toolId` and page `createdAt` rejected; complete payload accepted
- PostgreSQL: rejected save leaves previous class, lesson and page titles and revision unchanged
- Browser API: incomplete lesson and page posts return 400; class name stays `QA Fix 5.A`

**Remaining risk:** A client that posts incomplete state now gets a controlled error. Independent QA should confirm no silent overwrite and that the teacher sees the Danish error if such a save is attempted.

## QA-P2-003 — Seating board-first layout

**Developer result against accept criteria:** PASS (pending independent retest)

**Root cause:**
- Settings-first / stacked layout put the floor below the first viewport.
- Design-system `.edu-btn { display: inline-flex }` overrode `.edu-settings-toggle { display: none }`, so the desktop settings toggle occupied the first grid cell and squeezed the floor into a 320px side column.
- Default 5×4 grid has 20 desks, so 28 students could not be seated.
- Desk names were truncated; overlapping chair graphics intercepted drops; drop moved a student without swapping, and a following click could unseat them.

**Fix:** Hide the settings toggle on desktop with higher specificity. Seating page is board-first: floor in the wide first column, settings sticky on the side. Grid size fits the class (28 → 7×4). Empty or undersized unoccupied floors expand automatically. Floor toolbar exposes Gitter, Fordel, Gem layout and Fuld skærm. Names wrap on the desk. Chair graphics ignore pointer events. Student drop swaps occupants. Click after drag does not unseat.

**Tests:** Browser at 1366×768, 1920×1080 and 390×844: floor visible without scrolling through settings; 28 unique readable `Elev NN` names; drag swaps two students and keeps 28 unique names; layout save + reload; fullscreen on `.edu-seating-shell`; server restart keeps 28 seated students.

**Remaining risk:** Very long student names can still wrap to two lines. Independent QA should retest the three viewports, drag, lock, save/reopen and fullscreen.

## QA-P2-006 — Name wheel

**Developer result against accept criteria:** PASS (pending independent retest)

**Root cause:** For more than 12 students the wheel showed slice numbers. The selected result was visible as page text, but QA could not programmatically bind the pointer/marker to the chosen student.

**Fix:** Wheel slices expose `data-wheel-slice` and `data-selected`. For classroom-sized lists up to 32 students the slices show names. After a draw, the hub, result heading, marker line and name list all show the same student. The result node exposes `data-wheel-result="1"`, `data-wheel-selected-id`, `data-wheel-selected-name` and `data-wheel-selected-index`. Repeat draws and reset work. Absent students are excluded via `present`.

**Tests:**
- Unit: landing index matches the chosen slice for 28 students
- Browser at 1920×1080: selected name/id/index equals marked slice, hub and list; second draw; reset clears selection; absent Elev 01 is not drawn

**Remaining risk:** Slice labels on a 28-name wheel are smaller than the hub/result/list. The hub, large result and name list are the classroom-readable surfaces. Independent QA must read `data-wheel-selected-*`, not merely search page text.

## Verification run

| Check | Result |
|---|---|
| `npm run typecheck` | PASS |
| `npm test` | 2 mjs + 128 ts = 130 pass, 0 fail |
| Production build | PASS |
| Browser accept checks | 24/24 PASS |
| Favorites/groups/seating after server restart | PASS |
| Fullscreen seating | PASS (`document.fullscreenElement` = `.edu-seating-shell`) |
| Public GitHub CI on `5a34a9a` | PASS — https://github.com/NorthstarApS/eduars-platform/actions/runs/52559825098 |

Migration 007 was applied on the isolated database before testing. `workspace_snapshots.state` remains authoritative.

## Independent QA retest list

1. QA-P1-001: favorite, confirm DB, clear localStorage, reload, new profile, server restart, second teacher isolation, recent list.
2. QA-P2-001/002: snapshot with missing `saved` and missing mode/size/count; mix/move/lock/name/save/reopen; stations use saved groups; 28 students.
3. QA-P2-007: POST incomplete lesson/page payload; expect 400, Danish error, unchanged previous snapshot.
4. QA-P2-003: 1366×768, 1920×1080, 390px; floor first; 28 readable names; drag; save/reopen; fullscreen.
5. QA-P2-006: compare `data-wheel-selected-name` / index with marked slice, hub and list; repeat; reset; absent student.

Do not treat this developer report as independent maturity or release approval.

## Files changed

- `src/components/tools/BoardTool.tsx`
- `src/components/tools/GroupsTool.tsx`
- `src/components/tools/SeatingTool.tsx`
- `src/components/tools/NameWheelTool.tsx`
- `src/components/classroom/Wheel.tsx`
- `src/components/classroom/state.tsx`
- `src/components/classroom/ClassroomShell.tsx`
- `src/lib/classroom/storage.ts`
- `src/lib/classroom/groups.ts`
- `src/lib/classroom/seating.ts`
- `src/lib/classroom/workspace-payload.ts` (new)
- `src/lib/classroom/workspace-conflict.ts`
- `src/lib/platform-api.ts`
- `src/routes/api/workspace.ts`
- `src/server/workspace.server.ts`
- `src/styles/classroom.css`
- `tests/qa-defects-20261229.test.ts` (new)
- `tests/p0-4-station-plan.test.ts`
- `docs/reports/GROKBUILD_QA_DEFECTS_2026-12-29.md`

## Out of scope this round

Google/Microsoft OAuth, Node 22, SkoleABC checkout, production, staging restart, RC freeze, Numio F9E.
