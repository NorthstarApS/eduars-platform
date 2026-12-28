# Spor 6 — Eduars Independent QA & Control Agent

**Ansvarlig i nuværende opsætning:** Udføres af GrokBot / GrokBuild i isolerede Git-worktrees under Directorens koordinering. Der kører **ikke** en permanent, autonom baggrundsagent for dette spor på evo.
**Missionsgrundlag:** Ejerens originale fase 2-mission, [PHASE_2_MISSION_ORIGINAL.md](PHASE_2_MISSION_ORIGINAL.md) (autoritativ kilde), især sektion 5 og 15.

## Permanent mission

**Kun uafhængig QA og kontrol.** Sporet er adskilt fra de implementerende spor (1–5) og ændrer ikke produktkode. Det tester releasekandidater og builds uafhængigt, kører egne browserbaserede tests og genbruger ikke udviklerens PASS-resultater som uafhængig dokumentation. Resultater rapporteres som **PASS, FAIL, BLOCKED eller UNVERIFIED**.

Koordinering af Command Center, produktmodenhedsregistret og organisationsdokumentationen er **Directorens ansvar**. Spor 6 leverer QA-kendelser (verdicts), som Director indarbejder i freeze- og modenhedsregistrene. Numio-integration ejes af Spor 4.

## Ansvarsområde

- Uafhængig test af frosne releasekandidater (RC1: `release/2026-12-28-rc1`, `99f3f52`, må ikke ændres under QA) i isolerede QA-miljøer.
- QA-rapporter og evidens (screenshots, logs) under `/mnt/ai-data2/eduars/reports/` og på QA-branches (`qa/*`).
- Ingen ejerskab af `docs/maturity/*`, `docs/FREEZE_REGISTER.md`, `docs/organization/*` eller `scripts/generate-command-center-status.mjs` — disse vedligeholdes af Director.

## Prioriteret backlog

1. **[P0 — Igangværende]** Uafhængig QA af RC1 (sektion 5): verificer build-hash, commit-ID, databaseversion, migrationer, isoleret testmiljø og alle tidligere rapporterede P0- og P1-rettelser. Foreløbig rapport på `qa/rc1-independent` (`9a3a564`): **REJECTED_FOR_RELEASE — FIXES REQUIRED** med 5 FAIL.
2. **[P0]** Test blandt andet: registrering, login, logout, e-mailbekræftelse og password reset med testtransport, to separate lærerkonti, direkte API-adgang på tværs af konti, klasseoprettelse, konflikter mellem faner og enheder, gendannelse af lokale ændringer, konfliktfletning, browsergenstart, sletning af browserdata, servergenstart i separat QA-miljø, live-rum, stationsplan, gruppeindstillinger, tjekliste, video, Brain Break-favoritter og tavle-widget-favoritter.
3. **[P0]** Undersøg uoverensstemmelsen vedrørende desktop-topbaren, og om konfliktdialogen fremstår som forståelig hjælp eller blot som en synkroniseringsfejl.
4. **[P1]** Genverificer rettelser af RC1-fund (tavle-widget-favoritter, desktop-topbar med lang e-mail, "Synkroniseringsfejl"-label, stationsplan-hydrering, i18n i konfliktdialog/gendannelsesbanner) på næste build.
5. **[P1]** Uafhængig QA af gæstemigrering og tom-konto-onboarding (`051988a`) på næste RC.
6. **[P1]** Uafhængig QA af designløft (Spor 2), drag & drop og værktøjer (Spor 3), realtime/Numio (Spor 4) og oversættelser (Spor 5), når de leveres.

## Acceptkriterier

- QA udføres på en konkret, identificeret build (commit-ID + build-hash) i isoleret miljø; RC1 ændres ikke.
- Ingen udvikler må godkende egne ændringer til modenhedsniveau 6.
- Enhver ny build kræver ny uafhængig verifikation; ingen automatisk arv af tidligere godkendelser.
- Hver kendelse angiver PASS, FAIL, BLOCKED eller UNVERIFIED med evidens.
- Sporet implementerer ikke rettelser selv.

## Dokumenterede commits (fra git)

| Commit | Indhold | I `develop` |
|---|---|---|
| `9a3a564` | docs(qa): add independent QA report for RC1 (99f3f52) på `qa/rc1-independent` | Nej (QA-branch) |
| `a6433f2` | docs(phase1): freeze register for RC1, QA report + handover | Ja (merge `42e5609`) |

## Regressionstests

- `scripts/control-independent.mjs`, `scripts/p0-audit.mjs`, `scripts/acceptance-a-k.mjs`, `scripts/isolation-check.mjs`.
- Egne browserbaserede QA-scripts i isoleret QA-miljø (fx `127.0.0.1:4291`, `eduars_qa_indep_rc1`).

## Afhængigheder

- Modtager builds/commits fra Spor 1–5 til uafhængig verifikation.
- Leverer kendelser til Director, som opdaterer freeze-register, modenhedsregister og Command Center.
- Rigtig Brevo-levering er BLOCKED (afventer ejerens input); redaktionel QA af de/sv/nb er UNVERIFIED.

## Status i Command Center

- **Status:** `active`
- **Aktuelt fokus:** Uafhængig QA af RC1; foreløbig kendelse REJECTED_FOR_RELEASE — FIXES REQUIRED.
- Vises i `eduars-status.json` (`execution_model.active_tracks[track-06]`).
