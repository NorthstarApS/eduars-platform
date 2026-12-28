# Eduars Udviklingsorganisation — Fase 2

**Dato:** 28. december 2026 (CET)
**Autoritativ kilde:** Ejerens originale fase 2-mission, [PHASE_2_MISSION_ORIGINAL.md](PHASE_2_MISSION_ORIGINAL.md) (ordret). Ved uoverensstemmelse gælder den originale mission.

## Ærlig driftsstatus

I den nuværende opsætning på evo kører der **ikke** seks permanente, autonome baggrundsagenter. De seks spor herunder er en struktureret arbejdsopdeling med klart kodeejerskab og isolerede Git-worktrees, som udføres sekventielt eller i afgrænsede opgaver af **GrokBot** (og **GrokBuild**, når ugeforbruget nulstilles) under ejerens godkendelse. **Director** koordinerer alle spor (sektion 3) og ejer Command Center, produktmodenhedsregistret og organisationsdokumentationen.

## De seks permanente udviklingsspor (sektion 3)

| Spor | Navn (ejerens mission) | Fil | Ansvarsområde | Primært kodeejerskab |
|---|---|---|---|---|
| **Spor 1** | Eduars Platform Engineer | [TRACK_01_PLATFORM_ENGINEER.md](TRACK_01_PLATFORM_ENGINEER.md) | Platform, sikkerhed, auth, sessioner, datamodel, gæstemigrering, entitlements **og systemmail / `mail.server.ts` / Brevo-hærdning (sektion 6)** | `src/server/*` (ekskl. `live*.server.ts`), `migrations/*`, `src/routes/api/*` (ekskl. `live/*`), `src/components/classroom/state.tsx`, `src/lib/classroom/guest-migrate.ts`, `src/lib/classroom/storage.ts`, `src/server/mail.server.ts` |
| **Spor 2** | Eduars Design & UX Agent | [TRACK_02_DESIGN_UX_AGENT.md](TRACK_02_DESIGN_UX_AGENT.md) | Permanent designmission (sektion 8): original Eduars-identitet, ti designprioriteter fra dashboard til Student Mode, design til rigtig undervisning (sektion 14) | `src/styles/*`, `src/components/classroom/ClassroomShell.tsx`, `TeacherDashboard.tsx`, `ToolHub.tsx`, `ToolSplit.tsx`, `PresentationView.tsx`, `public/brand/*`, `public/illustrations/*` |
| **Spor 3** | Eduars Teaching Tools Agent | [TRACK_03_TEACHING_TOOLS_AGENT.md](TRACK_03_TEACHING_TOOLS_AGENT.md) | Didaktisk produktkvalitet og færdiggørelse af eksisterende værktøjer (sektion 10); fælles drag & drop-system (sektion 9) | `src/components/tools/*`, `src/lib/classroom/stations.ts`, `src/lib/classroom/normalsider.ts`, fælles drag & drop-modul |
| **Spor 4** | Eduars Realtime & Numio Agent | [TRACK_04_REALTIME_NUMIO_AGENT.md](TRACK_04_REALTIME_NUMIO_AGENT.md) | Pollingarkitektur, belastningstest (1×35, 2, 10, 25, 50 klasser), evidensbaseret transportvalg, dyb Numio-integration med bevaret standalone-Numio (sektion 11) | `src/server/live.server.ts`, `src/server/live-http.server.ts`, `src/routes/api/live/*`, `RoomLobby.tsx`, `LessonLive.tsx`, `StudentJoin.tsx`, `StudentSim.tsx`, Numio-integration |
| **Spor 5** | Eduars Internationalization Agent | [TRACK_05_INTERNATIONALIZATION_AGENT.md](TRACK_05_INTERNATIONALIZATION_AGENT.md) | Dansk, engelsk, tysk, svensk, norsk bokmål; `/da-dk/`, `/en-gb/`, `/de-de/`, `/sv-se/`, `/nb-no/`; fuld oversættelse inkl. **oversættelser** af systemmails — ingen ejerskab af mailinfrastruktur (sektion 12) | `src/lib/classroom/i18n.ts`, sprogruter, `docs/I18N_VERIFICATION_LIST.md` |
| **Spor 6** | Eduars Independent QA & Control Agent | [TRACK_06_INDEPENDENT_QA_CONTROL_AGENT.md](TRACK_06_INDEPENDENT_QA_CONTROL_AGENT.md) | Kun uafhængig QA og kontrol, adskilt fra de implementerende spor; leverer kendelser (PASS/FAIL/BLOCKED/UNVERIFIED) til Director (sektion 5, 15) | QA-rapporter og evidens under `/mnt/ai-data2/eduars/reports/`, QA-branches (`qa/*`) |

Hvert spor har: permanent mission, eget ansvarsområde, prioriteret backlog, tydelige acceptkriterier, dokumenterede commits, regressionstests, afhængigheder til andre spor og status i Command Center.

## Konfliktregel for fælles filer

- Ingen to spor må have åbne ændringer i samme centrale komponent (`state.tsx`, `storage.ts`, `i18n.ts`, `classroom.css`, `ClassroomShell.tsx`) samtidigt.
- Hvis et spor har brug for en ændring i et andet spors fil (fx en ny oversættelsesnøgle i `i18n.ts` eller et nyt state-felt i `storage.ts`), skal ændringen enten ske som en lille, separat PR/branch der flettes ind i `develop` først, eller koordineres eksplicit før start.
- Alt arbejde foregår i isolerede worktrees fra `develop` under `/mnt/ai-data2/eduars/worktrees/` og flettes ind i `develop` med `git merge --no-ff` først når `npm run typecheck`, `npm test` og `NODE_ENV=production npm run build` passerer.

## Øvrige organisationsdokumenter

- [PHASE_2_MISSION_ORIGINAL.md](PHASE_2_MISSION_ORIGINAL.md) — ejerens originale fase 2-mission (ordret, autoritativ).
- [PHASE_2_MISSION.md](PHASE_2_MISSION.md) — versionsstyret reference, der henviser til den originale mission.
- [SOURCE_INGEST_AND_BACKLOG_RECOVERY.md](SOURCE_INGEST_AND_BACKLOG_RECOVERY.md) — kilde-ingest og genoptagne missioner (sektion 2 & 13).
- [GITHUB_GOVERNANCE_AND_DEPLOY_KEYS.md](GITHUB_GOVERNANCE_AND_DEPLOY_KEYS.md) — GitHub-adgang og governance (sektion 4).
- [COMMAND_CENTER_INTEGRATION.md](COMMAND_CENTER_INTEGRATION.md) — Command Center-integration (sektion 16).
