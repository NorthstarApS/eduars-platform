# Eduars Udviklingsorganisation — Fase 2

**Dato:** 28. december 2026 (CET)

## Ærlig driftsstatus

I den nuværende opsætning på evo kører der **ikke** seks permanente, autonome baggrundsagenter. De seks spor herunder er en struktureret arbejdsopdeling med klart kodeejerskab og isolerede Git-worktrees, som udføres sekventielt eller i afgrænsede opgaver af **GrokBot** (og **GrokBuild**, når ugeforbruget nulstilles) under ejerens godkendelse.

## De seks arbejdsspor

| Spor | Fil | Fokusområde | Primært kodeejerskab (eksklusivt) |
|---|---|---|---|
| **Spor 1** | `TRACK_01_PLATFORM_DATA_SECURITY.md` | Platform, datamodel, persistens, auth, gæstemigrering & sikkerhed | `src/server/*` (ekskl. `live*.server.ts`, `mail.server.ts`), `migrations/*`, `src/routes/api/*` (ekskl. `live/*`), `src/components/classroom/state.tsx`, `src/lib/classroom/guest-migrate.ts`, `src/lib/classroom/storage.ts` |
| **Spor 2** | `TRACK_02_DESIGN_UX_CLASSROOM.md` | Designsystem, UX, adaptivt layout, Classroom/Studio/Student Mode | `src/styles/*`, `src/components/classroom/ClassroomShell.tsx`, `TeacherDashboard.tsx`, `ToolHub.tsx`, `ToolSplit.tsx`, `PresentationView.tsx`, `public/brand/*`, `public/illustrations/*` |
| **Spor 3** | `TRACK_03_TOOLS_BOARD_INTERACTION.md` | Undervisningsværktøjer, Eduars Board drag & drop, klasseplan drag & drop | `src/components/tools/*`, `src/lib/classroom/stations.ts`, `src/lib/classroom/normalsider.ts` |
| **Spor 4** | `TRACK_04_REALTIME_LIVE_ROOMS.md` | Live-rum, belastningstest, genforbindelse, elevdeltagelse & Teacher Remote-forberedelse | `src/server/live.server.ts`, `src/server/live-http.server.ts`, `src/routes/api/live/*`, `src/components/classroom/RoomLobby.tsx`, `LessonLive.tsx`, `StudentJoin.tsx`, `StudentSim.tsx` |
| **Spor 5** | `TRACK_05_I18N_CONTENT_MAIL.md` | Internationalisering (`da/en/de/sv/nb`), redaktionel QA & systemmails (Brevo) | `src/lib/classroom/i18n.ts`, sprogruter, `src/server/mail.server.ts`, `docs/I18N_VERIFICATION_LIST.md` |
| **Spor 6** | `TRACK_06_NUMIO_QA_COMMAND_CENTER.md` | Numio-integration, uafhængig QA, produktmodenhedsregister, freeze-register & Command Center | `docs/maturity/*`, `docs/FREEZE_REGISTER.md`, `docs/freeze-register.json`, `scripts/generate-command-center-status.mjs`, `docs/organization/*`, QA-suiter |

## Konfliktregel for fælles filer

- Ingen to spor må have åbne ændringer i samme centrale komponent (`state.tsx`, `storage.ts`, `i18n.ts`, `classroom.css`, `ClassroomShell.tsx`) samtidigt.
- Hvis et spor har brug for en ændring i et andet spors fil (fx en ny oversættelsesnøgle i `i18n.ts` eller et nyt state-felt i `storage.ts`), skal ændringen enten ske som en lille, separat PR/branch der flettes ind i `develop` først, eller koordineres eksplicit før start.
- Alt arbejde foregår i isolerede worktrees fra `develop` under `/mnt/ai-data2/eduars/worktrees/` og flettes ind i `develop` med `git merge --no-ff` først når `npm run typecheck`, `npm test` og `NODE_ENV=production npm run build` passerer.
