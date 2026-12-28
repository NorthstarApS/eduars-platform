# Spor 1 — Platform, Datamodel, Persistens, Auth & Sikkerhed

**Ansvarlig i nuværende opsætning:** GrokBot / GrokBuild (køres i isolerede worktrees — ingen permanent autonom baggrundsagent).
**Kodeejerskab:** `src/server/*` (ekskl. `live*.server.ts` og `mail.server.ts`), `migrations/*`, `src/routes/api/*` (ekskl. `live/*`), `src/components/classroom/state.tsx`, `src/components/classroom/GuestMigrateDialog.tsx`, `src/components/classroom/WorkspaceConflictDialog.tsx`, `src/lib/classroom/guest-migrate.ts`, `src/lib/classroom/storage.ts`, `src/lib/classroom/workspace-conflict.ts`.

## Prioriteret backlog

1. **[P0 — Udført i etape 1]** Verificer gæstemigrering & tom-konto-onboarding i isoleret miljø + ret P1-værktøjsmigrering og defensiv `board_widgets.z`-normalisering (`fix/phase2-guest-onboarding`).
2. **[P1]** Ret konfliktdialogens synlige label ("Synkroniseringsfejl" -> klar, dansk konfliktbesked) i `state.tsx` / `WorkspaceConflictDialog.tsx`.
3. **[P1]** Automatiser test af entitlement-udløb og SkoleABC-claim/webhook i isoleret miljø.
4. **[P2]** Gennemfør Fase B af `docs/architecture/DATA_MODEL_MIGRATION_STRATEGY.md` (domæneopdelte snapshots) efter RC1/RC2-stabilisering.
5. **[P2]** Institutionsadministration (`/api/orgs`, roller, medlemskaber) med fuld adgangskontrol-test.

## Acceptkriterier

- Ingen lydløs overskrivning af lokale lærerændringer.
- Ingen krydslækage mellem lærer A og lærer B (verificeret i API + DB).
- Alle ændringer i `guest-migrate.ts` og `workspace.server.ts` dækkes af `node:test`-regressionstests.

## Afhængigheder

- Spor 3 (nye værktøjsdata) skal godkende skemaændringer mod `ClassroomState` før merge.
- Spor 6 (modenhedsregister) modtager opdaterede testbeviser pr. commit.
