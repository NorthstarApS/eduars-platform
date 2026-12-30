# GrokBuild Wave 2 Quiz residuals — 2026-12-30

**Date:** 30 December 2026  
**Role:** Developer implementation and developer testing only  
**Branch:** `fix/grokbuild-wave2-quiz-residuals`  
**Base:** `feature/grokbuild-wave2-quiz-naeste` @ `8006f8261bb026ac6b85b78334d6b8f70043d371`  
**Worktree:** `/mnt/ai-data2/eduars/worktrees/grokbuild-wave2-quiz-residuals`  
**Status:** Developer-tested. **NOT_RELEASE_READY**. This work does not raise maturity, does not mark any module level 5, and does not recommend a `develop` or `main` merge. Independent QA has not retested this branch. Developer PASS is not independent QA.

Secrets, passwords, connection strings, and `.env` values are omitted.

## Isolation

| Item | Value |
|---|---|
| Database | `eduars_dev_wave2_quiz_residuals` |
| Port | `127.0.0.1:5337` (confirmed free before start) |
| Mail | `EDUARS_MAIL_TRANSPORT=local` + outbox |
| Staging env | `EDUARS_NO_STAGING_ENV=1` |
| Env file | `/home/grokbot/.eduars/wave2-quiz-residuals.env`, mode 600, outside the repo |
| Users | synthetic `@example.test` |
| Node | `v20.20.2` |
| Browser | `/usr/bin/chromium-browser` via Playwright on Xvfb `:137` |
| QA baseline | `127.0.0.1:4391` remained listening, `/api/health` 200; not restarted or reused |
| Staging | not used |
| develop | `04ff730833cd24611d1c8087bc0447796108a236` |
| main | `eac36a8c69e26df6e2e73c0d6bcaa6884e92c153` |
| Wave 1 tip | `3204d75f5f4c709072af523ccdaee177bd2f7aaf` |
| Numio ports 4390/5180/4295/4297/4298 | untouched |
| Heartbeat files | `eduars-status.json`, `eduars-qa-independent.json`, `eduars-orchestration.json` not overwritten |

Fetch was done first with `sudo -n git -c safe.directory='*'`. After fetch, `origin/feature/grokbuild-wave2-quiz-naeste` was `8006f8261bb026ac6b85b78334d6b8f70043d371`.

## What changed

If the teacher has more than one own quiz, a lesson quiz no longer starts the first own quiz. The teacher sees a picker and the live room plays the chosen quiz.

At 390×844 the lesson quiz is compacted so Q1 **Næste** sits in the first viewport. Starting or advancing the lesson quiz resets the overlay to the top. After the last **Næste**, the finished title is painted without the previous clip under **Afslut lektion**. Last **Næste** still does not restart the lesson quiz at question 1.

Wall, poll, word cloud, exit ticket, and skriveræs were not changed.

## Developer measurements

Fresh run2 teacher created `W2QR-R2-FIRST` then `W2QR-R2-SECOND` through the UI. Lesson `W2QR-R2-LEKTION-1366`, room `EU7WRF`, showed the picker and did not start `W2QR-R2-FIRST`. The teacher chose `W2QR-R2-SECOND` / `quiz_SMLQ537D`. Live prompts were `W2QR-R2-SECOND-Q1 Hvad er 4+4?` and `W2QR-R2-SECOND-Q2 Hvad er 5+5?`.

| Actor | Method |
|---|---|
| Teacher A | Real Chromium UI: register/verify/login, class, two quizzes, picker, chosen second quiz, **Næste**, reload |
| Elev 01–Elev 04 | Real Chromium `/deltag/<kode>/` join and answer |
| Elev 05–Elev 06 | HTTP join **and** HTTP answer |
| Separate-profile reopen | New Chromium context, cookie count 0, real login |
| Teacher B | Real Chromium UI |

Built-in simulate buttons were not used. HTTP joins alone were not treated as a finished quiz.

| Check | Measured |
|---|---|
| Lesson started quiz | `W2QR-R2-SECOND` / `quiz_SMLQ537D` |
| First own quiz silently started | no |
| Q1 selected counts from actual answers | **6:1, 8:4, 9:1, 16:0** |
| Q1 correct / incorrect | **4 / 2** |
| Q2 selected counts from actual answers | **8:1, 10:4, 11:0, 15:1** |
| Q2 correct / incorrect | **4 / 2** |
| Unique student-question answers | **12** |
| Report after last **Næste** | `rep_EWPVEEJ6`, `answerCount` **12**, `questionCount` **2** |
| Lesson quiz restart after last **Næste** | no |
| 390 Q1 **Næste** `getBoundingClientRect` | top **700.91**, bottom **744.91**, viewport 844, overlayScrollTop **0**, windowScrollY **0** |
| 390 finished title | `W2QR-R2-SECOND`, top **447**, bottom **478.30**; `elementFromPoint` at title top hit `H1` |
| 390 saved-report lines | fully visible: `Quizzen er slut. Rapporten er gemt.` and `2 spørgsmål · 4 svar` |
| Reload | `W2QR-R2-SECOND: 2 spørgsmål · 12 svar` remained |
| Separate profile, cookie count 0, real login | same reports |
| Teacher B | reports `[]`; A titles absent |

390 lesson `W2QR-R2-LEKTION-390`, room `M38ZVS`, also chose `W2QR-R2-SECOND`. Two browser students submitted actual answers. Unique answers **4**.

## FAIL artifacts and harness honesty

Run1 on the first implementation build: **50 PASS / 4 FAIL**. Failed: 1366 Q1 **Næste** below the 768 viewport; 390 Q1 **Næste** measured after the overlay had scrolled to 277; reports not in the first viewport on 1366 and 390.

A later diagnostic showed that at overlay scroll 0 the 390 Q1 **Næste** already sat at top 700.91. The run1 390 FAIL was caused by the picker click leaving the overlay scrolled. Run1 JSON, log, screenshots, and `evidence/journey-run1.mjs` were preserved.

After run1 the product resets overlay scroll when the lesson quiz starts, and lesson quiz actions stay sticky. The harness was then edited to measure Q1 **Næste** immediately after the chosen quiz starts, before student answers. Run2 used that edited harness. The two report first-viewport FAILs remain recorded.

## Developer checks

| Check | Result |
|---|---|
| `npm run typecheck` | PASS |
| `npm test` | **2 + 237** passed, 0 failed |
| `NODE_ENV=production npm run build` | PASS |
| Browser journey run2 | **54/56**; required residual gates PASS; two report first-viewport FAILs preserved |

Evidence: `/mnt/ai-data2/eduars/reports/grokbuild-wave2-quiz-residuals-2026-12-30/`

## Residuals

- Independent QA has not retested this branch.
- No module is maturity 5. Product remains **NOT_RELEASE_READY**.
- Saved reports still sit below the first viewport on 1366 and 390. They remain reachable by scroll.
- Quiz reports still store answer count, not a separate correct/incorrect breakdown.
- On 1366 the lesson quiz picker can show the first quiz card in the first viewport; the second card is reachable by scroll.
- 390 seating first viewport remains a spatial 7×4 slice. 1366 wheel after draw still shows 21 fully visible names.
- Wall, poll, word cloud, exit ticket, and skriveræs remain later Wave 2 work.
- Continuous develop `04ff730` still lists the original P1/P2 bugs.
- Staging remains inactive.

## GitHub CI

Public GitHub CI on `7e551c907acf912d0d32cd5d0eaed87d314736a7`: **PASS**  
https://github.com/NorthstarApS/eduars-platform/actions/runs/52676085220

This CI note is documentation only. It does not change product code and is not independent QA.
