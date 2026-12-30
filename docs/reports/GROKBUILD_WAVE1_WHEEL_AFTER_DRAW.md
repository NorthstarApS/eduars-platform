# GrokBuild Wave 1 wheel after-draw — 2026-12-30

**Date:** 30 December 2026  
**Role:** Developer implementation and developer testing only  
**Branch:** `fix/grokbuild-wave1-wheel-after-draw`  
**Base:** `fix/grokbuild-wave1-mobile-residuals` @ `30a658bd1c9498c893b5d1aaef9f829c3de5b126`  
**Worktree:** `/mnt/ai-data2/eduars/worktrees/grokbuild-wave1-wheel-after-draw`  
**Status:** Developer-tested. **NOT_RELEASE_READY**. This work does not raise maturity, does not mark any module level 5, and does not recommend a `develop` or `main` merge. Independent QA has not retested this branch. This worker did not self-approve independent QA.

Secrets, passwords, connection strings, and `.env` values are omitted.

## Isolation

| Item | Value |
|---|---|
| Database | `eduars_dev_wave1_wheel_after_draw` |
| Port | `127.0.0.1:5333` (confirmed free before start) |
| Mail | `EDUARS_MAIL_TRANSPORT=local` + outbox |
| Staging env | `EDUARS_NO_STAGING_ENV=1` |
| Env file | `/home/grokbot/.eduars/wave1-wheel-after-draw.env`, mode 600, outside the repo |
| Users | synthetic `@example.test` |
| Node | `v20.20.2` |
| Browser | `/usr/bin/chromium-browser` via Playwright on Xvfb `:134` |
| QA baseline | `127.0.0.1:4391` remained listening, `/api/health` 200; not restarted or reused |
| Staging | not used |
| Main repo | stayed on `main` `eac36a8c69e26df6e2e73c0d6bcaa6884e92c153` |
| Residual developer worktree | `30a658b`, not mutated |
| Residual QA worktree | `30a658b`, not mutated |
| Numio ports 4390/5180/4295/4297/4298 | untouched |
| Heartbeat files | `eduars-status.json`, `eduars-qa-independent.json`, `eduars-orchestration.json` not overwritten |

Fetch was done first with `sudo -n git -c safe.directory='*'`. After fetch, `origin/fix/grokbuild-wave1-mobile-residuals` was still `30a658bd1c9498c893b5d1aaef9f829c3de5b126`.

## Failed criterion closed in developer smoke

Independent QA `WAVE1_MOBILE_RESIDUALS_QA_FAIL` and Director `VERIFIED_QA_FAIL` recorded **A-390-wheel-after-draw-28-fully-visible**: after a 390×844 draw, only 24 name chips were fully visible. Last row Elev 25–28 was clipped (`top 817.6`, `bottom 847.6`, viewport 844). If Elev 28 was selected, the highlighted board chip sat on that clipped last row.

## What changed

At 390, a completed draw grows the result panel (selected name, marker, drawn chips). That extra height pushed the compact name board down so the last row left the first viewport.

The wheel page now sets `data-wheel-has-result="1"` after a draw. At `max-width: 700px`, the after-draw layout tightens result padding, drawn-chip height, name-board padding, and chip gaps. Name font stays **14.08 px** (`0.88rem`). Selected names stay untruncated. Names are not hidden.

First 390 viewport is unchanged: 28 names at 14.08 px. Desktop 1366 and 1920 rules were not changed.

## Developer measurements at 390×844

| Check | Measured |
|---|---|
| First viewport fully visible names | **28** |
| First viewport min name font | **14.08 px** |
| After draw fully visible names | **28** |
| After draw last row Elev 25–28 | fully visible; `top 745.59`, `bottom 773.59`, viewport 844 |
| After draw min name font | **14.08 px** |
| First draw match | **Elev 18** = hub, pick, marker `18 · Elev 18`, highlighted board name |
| Last-row selected | **Elev 25**; 28 names fully visible; highlighted **Elev 25** untruncated, outline fully visible |
| Repeat / reset | PASS |
| Absent Elev 01, new spin | board 27 names; Elev 01 not selected |

## Developer checks

| Check | Result |
|---|---|
| `npm run typecheck` | PASS |
| `npm test` | **2 + 232** passed, 0 failed |
| `NODE_ENV=production npm run build` | PASS |
| Browser smoke | **24/24 PASS** on `127.0.0.1:5333` |

Evidence: `/mnt/ai-data2/eduars/reports/grokbuild-wave1-wheel-after-draw-2026-12-30/`

## Residuals

- Independent QA has not retested this branch.
- No module is maturity 5. Product remains **NOT_RELEASE_READY**.
- 390 seating first viewport is still a spatial 7×4 slice and requires pan. Names measured 12.25 px.
- After a 1366 draw, the last name-board rows still sit below the first viewport (**21** fully visible). 1366 first viewport still shows 28 names. This residual was not made worse.
- Quiz **Næste** remains Wave 2.
- Continuous develop `04ff730` still lists the original P1/P2 bugs.
- Staging remains inactive.

## GitHub CI

Public GitHub CI on `b95ee1244d2e6e2fd28428603dcfea645c5103dc`: **PASS**  
https://github.com/NorthstarApS/eduars-platform/actions/runs/52665918967

This CI note is documentation only. It does not change product code and is not independent QA.
