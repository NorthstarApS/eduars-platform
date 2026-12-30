# GrokBuild Wave 2 Quiz Næste — 2026-12-30

**Date:** 30 December 2026  
**Role:** Developer implementation and developer testing only  
**Branch:** `feature/grokbuild-wave2-quiz-naeste`  
**Base:** `fix/grokbuild-wave1-wheel-after-draw` @ `3204d75f5f4c709072af523ccdaee177bd2f7aaf`  
**Worktree:** `/mnt/ai-data2/eduars/worktrees/grokbuild-wave2-quiz-naeste`  
**Status:** Developer-tested. **NOT_RELEASE_READY**. This work does not raise maturity, does not mark any module level 5, and does not recommend a `develop` or `main` merge. Independent QA has not retested this branch. This worker did not self-approve independent QA.

Secrets, passwords, connection strings, and `.env` values are omitted.

## Isolation

| Item | Value |
|---|---|
| Database | `eduars_dev_wave2_quiz_naeste` |
| Port | `127.0.0.1:5335` (confirmed free before start) |
| Mail | `EDUARS_MAIL_TRANSPORT=local` + outbox |
| Staging env | `EDUARS_NO_STAGING_ENV=1` |
| Env file | `/home/grokbot/.eduars/wave2-quiz-naeste.env`, mode 600, outside the repo |
| Users | synthetic `@example.test` |
| Node | `v20.20.2` |
| Browser | `/usr/bin/chromium-browser` via Playwright on Xvfb `:135` |
| QA baseline | `127.0.0.1:4391` remained listening, `/api/health` 200; not restarted or reused |
| Staging | not used |
| Main repo | stayed on `main` `eac36a8c69e26df6e2e73c0d6bcaa6884e92c153` |
| develop | `04ff730833cd24611d1c8087bc0447796108a236` |
| Wave 1 wheel after-draw worktree | `3204d75`, not mutated |
| Numio ports 4390/5180/4295/4297/4298 | untouched |
| Heartbeat files | `eduars-status.json`, `eduars-qa-independent.json`, `eduars-orchestration.json` not overwritten |

Fetch was done first with `sudo -n git -c safe.directory='*'`. After fetch, `origin/fix/grokbuild-wave1-wheel-after-draw` was still `3204d75f5f4c709072af523ccdaee177bd2f7aaf`.

## Baseline measurement on the Wave 1 tip

The Wave 1 tip already saved a quiz report when the teacher finished with **Næste**. On room `KBQS8L`, six students submitted actual answers on two questions. Unique student-question answers were **12**. The saved report was `W2QN-QUIZ: 2 spørgsmål · 12 svar`. Reload, a separate browser profile with cookie count 0 and real login, and teacher B isolation all held.

The same baseline run found a real lesson gap: after the last **Næste**, the lesson quiz immediately restarted at question 1. The teacher still saw `1 / 2` and leftover Q1 counts. Skipping **Næste** and clicking **Videre** did not write a report. That skip path was not treated as a completed quiz report path.

## What changed

Lesson quiz auto-start now runs once. After the teacher finishes with **Næste**:

- the report is saved from unique live answer events
- the lesson view shows that the quiz is finished and the report is saved
- the live room is marked finished so students leave the live question
- the finished panel is scrolled into view and no longer keeps the tall empty stage height

Standalone Klassequiz still writes the report on the last **Næste**. Wall, poll, word cloud, exit ticket, and skriveræs were not changed.

## Developer measurements

Measured lesson: `W2QN-FIX-LEKTION`, room `4PSMVW`, class `W2QN-FIX-KLASSE-A` created through the teacher UI with Elev 01–Elev 06.

| Actor | Method |
|---|---|
| Teacher A | Real Chromium UI: login, class, quiz, lesson start, **Næste**, skip-**Næste** control, reload |
| Elev 01–Elev 04 | Real Chromium `/deltag/<kode>/` join and answer |
| Elev 05–Elev 06 | HTTP join **and** HTTP answer |
| Separate-profile reopen | New Chromium context, cookie count 0, real login |
| Teacher B | Real Chromium UI |

Built-in **Tilslut 35 elever** and **Lad 35 elever svare** were not used. HTTP joins alone were not treated as a finished quiz.

| Check | Measured |
|---|---|
| Q1 selected counts from actual answers | **3:1, 4:4, 5:1, 22:0** |
| Q1 correct / incorrect | **4 / 2** |
| Q2 selected counts from actual answers | **5:1, 6:4, 7:0, 9:1** |
| Q2 correct / incorrect | **4 / 2** |
| Unique student-question answers | **12** |
| Report after last **Næste** | `answerCount` **12**, `questionCount` **2** |
| Lesson quiz restart after last **Næste** | no |
| 390 finished message | fully visible; `top 528.66`, `bottom 616.66`, viewport 844 |
| Skip **Næste**, click **Videre** | reports stayed **4**; no new report |
| Reload | `W2QN-QUIZ: 2 spørgsmål · 12 svar` remained |
| Separate profile, cookie count 0, real login | same reports |
| Teacher B | reports `[]`; class A not shown |

## Developer checks

| Check | Result |
|---|---|
| `npm run typecheck` | PASS |
| `npm test` | **2 + 235** passed, 0 failed |
| `NODE_ENV=production npm run build` | PASS |
| Browser journey | **36/36 PASS** on `127.0.0.1:5335` |

Evidence: `/mnt/ai-data2/eduars/reports/grokbuild-wave2-quiz-naeste-2026-12-30/`

## Residuals

- Independent QA has not retested this branch.
- No module is maturity 5. Product remains **NOT_RELEASE_READY**.
- At 390 the finished quiz title can still clip under the lesson overlay edge. The saved-report lines remain fully visible.
- A lesson quiz still starts the teacher’s first own quiz. This task did not add a lesson quiz picker.
- Quiz reports still store answer count, not a separate correct/incorrect breakdown.
- 390 seating first viewport remains a spatial 7×4 slice. 1366 wheel after draw still shows 21 fully visible names.
- Wall, poll, word cloud, exit ticket, and skriveræs remain later Wave 2 work.
- Continuous develop `04ff730` still lists the original P1/P2 bugs.
- Staging remains inactive.

## GitHub CI

Public GitHub CI on `74c7791ec107f38620d77ac0a17a88bcca094991`: **PASS**  
https://github.com/NorthstarApS/eduars-platform/actions/runs/52671691803

This CI note is documentation only. It does not change product code and is not independent QA.
