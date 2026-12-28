# Spor 1 — Eduars Platform Engineer

**Ansvarlig i nuværende opsætning:** Udføres af GrokBot / GrokBuild i isolerede Git-worktrees under Directorens koordinering. Der kører **ikke** en permanent, autonom baggrundsagent for dette spor på evo.
**Missionsgrundlag:** Ejerens originale fase 2-mission, [PHASE_2_MISSION_ORIGINAL.md](PHASE_2_MISSION_ORIGINAL.md) (autoritativ kilde), især sektion 3, 6, 7 og 13.

## Permanent mission

Færdiggør og hærd Eduars' tekniske fundament: platform, sikkerhed, auth, sessioner, datamodel, gæstemigrering, entitlements **og systemmail-infrastrukturen** (`src/server/mail.server.ts`, separat Eduars-konfiguration til Brevo, mailhærdning jf. sektion 6). Lærerens arbejde må aldrig gå tabt som følge af samtidige ændringer, browserfejl, servergenstart eller migrering. `workspace_snapshots.state` forbliver autoritativ datakilde, indtil en bedre arkitektur er designet, testet og godkendt; videreudvikling sker som en dokumenteret, gradvis migrationsstrategi uden stor, risikabel omskrivning.

## Ansvarsområde og kodeejerskab

- **Platform og data:** `src/server/workspace.server.ts`, `src/server/db.server.ts`, `src/server/objects.server.ts`, `src/server/workspace-ids.server.ts`, `migrations/*`, `src/routes/api/workspace.ts`, `src/components/classroom/state.tsx`, `src/lib/classroom/storage.ts`, `src/components/classroom/WorkspaceConflictDialog.tsx`, `src/lib/classroom/workspace-conflict.ts`.
- **Auth, sessioner og sikkerhed:** `src/server/auth.server.ts`, `src/server/authz.server.ts`, `src/server/session.server.ts`, `src/server/rate-limit.server.ts` (hvis til stede), `src/routes/api/auth/$.ts`.
- **Gæstemigrering:** `src/server/guest-migrate.server.ts`, `src/lib/classroom/guest-migrate.ts`, `src/routes/api/guest-migrate.ts`, `src/components/classroom/GuestMigrateDialog.tsx`.
- **Entitlements, organisationer og SkoleABC-integration:** `src/server/entitlements.server.ts`, `src/routes/api/entitlements/*`, `src/server/org.server.ts`, `src/routes/api/orgs.ts`, `src/server/skoleabc.server.ts`, `src/routes/api/skoleabc/*`.
- **Systemmail / Brevo-hærdning (sektion 6):** `src/server/mail.server.ts`, `src/routes/api/mail/*`, mail-migrationer (`migrations/005_mail_delivery_status*.sql`), `docs/P0_3_SYSTEM_MAIL.md`. Spor 5 leverer kun **oversættelser** af systemmail-tekster og ejer ikke mailinfrastrukturen.

## Prioriteret backlog

1. **[P1]** Ret konfliktdialogens og topbarens synlige label ("Synkroniseringsfejl" → klar konfliktbesked, fx "Gemmekonflikt — dine lokale ændringer er bevaret") i `state.tsx` / `WorkspaceConflictDialog.tsx` / `ClassroomShell.tsx` (uafhængig RC1-QA: FAIL).
2. **[P1]** Stationsplan uden holdnavne hydreres ikke i UI efter browserrydning (`TimerStudio.tsx:293`, `planHasNames`) — ret sammen med Spor 3, som ejer værktøjet; persistenslaget ejes her (uafhængig RC1-QA: FAIL).
3. **[P1]** Færdiggør systemmail-infrastrukturen (sektion 6): separat Eduars Brevo-konfiguration; forbered domæneautentificering, SPF efter Brevos aktuelle krav, DKIM og DMARC; e-mailbekræftelse, password reset, velkomstmail, sikkerhedsnotifikationer; leveringsstatus, kontrolleret retry, beskyttelse mod mailmisbrug, redaktion af følsomme links og sikker logning. Undgå dobbelte SPF-records og ændringer, der påvirker andre Viniko-systemers maillevering. **DNS-ændringer og rigtig mailudsendelse kræver særskilt godkendelse.** Blokeret på ejerens Brevo-nøgle, DNS og testmodtager for rigtig levering; hærdning med testtransport kan fortsætte.
4. **[P1]** Gennemgå og dokumenter sessionhåndtering, tokenrotation, rate limiting, adgangskontrol og recovery; dokumenter resterende sikkerhedsrisici.
5. **[P1]** Verificer guest-to-account-migration og tom-konto-onboarding (`051988a`) i uafhængig QA på næste RC, inkl. netværksafbrydelse og profilskift.
6. **[P1]** Automatiser test af entitlement-udløb og SkoleABC-claim/webhook i isoleret miljø.
7. **[P2]** Gennemfør Fase B af `docs/architecture/DATA_MODEL_MIGRATION_STRATEGY.md` (domæneopdelte snapshots) efter RC1/RC2-stabilisering; undersøg granulær persistens, versionshistorik, individuelle undervisningsmaterialer, samarbejde mellem lærere, delte institutionsressourcer, adgangsrettigheder, elevbesvarelser, Numio-dokumenter og effektiv konflikthåndtering.
8. **[P2]** Institutionsadministration (`/api/orgs`, roller, medlemskaber) med fuld adgangskontrol-test.
9. **[P2]** Fælles entitlement-arkitektur med Numio koordineres med Spor 4.

## Acceptkriterier

- Ingen lydløs overskrivning af lokale lærerændringer; konflikter præsenteres som forståelig hjælp, ikke som "Synkroniseringsfejl".
- Ingen krydslækage mellem lærer A og lærer B (verificeret i API + DB).
- Lærerens arbejde overlever browsergenstart, sletning af browserdata og servergenstart i separat testmiljø.
- Systemmails: testtransport dækker bekræftelse, reset, velkomst og sikkerhedsnotifikationer; følsomme links redigeres i logs; retry er kontrolleret og idempotent; ingen rigtige mails eller DNS-ændringer uden ejerens særskilte godkendelse.
- Alle ændringer i `guest-migrate.ts`, `workspace.server.ts`, auth/session og `mail.server.ts` dækkes af `node:test`-regressionstests.
- Ingen destruktive migrationer.

## Dokumenterede commits (fra git, `develop` @ `0ba99e6`)

| Commit | Indhold | I `develop` |
|---|---|---|
| `f7b12dc` | fix(p0.1): workspace conflict protection | Ja (merge `83d22d3`) |
| `14f48c5` | fix(p0.2): auth hardening, hashed live tokens, API rate limits | Ja (merge `65de620`) |
| `52dc968` | feat(p0.3): Eduars-specific Brevo system mail transport, templates, delivery status, mocked tests | Ja (merge `a1a7468`) |
| `b22aeea` | fix(p0): hardening incl. strict workspace revision, welcome/security mails, outbox redaction | Ja (merge `5be8996`) |
| `74236bf` | feat(p1.5): permanent server tool persistence | Ja (merge `77fa1ca`) |
| `051988a` | fix(p2): migrate guest P1 tool data without loss, normalize board widget z | Ja (merge `93a4263`) |

Feltet opdateres fra git ved hver ny commit på sporet (`git log --oneline develop -- src/server migrations`).

## Regressionstests

- `tests/p0-1-workspace-conflict.test.ts`, `tests/p0-2-auth-security.test.ts`, `tests/p0-3-system-mail.test.ts`, `tests/p0-hardening.test.ts`, `tests/p1-tool-persistence.test.ts`, `tests/p2-guest-migration-tools.test.ts`, `tests/platform.test.ts`.
- `scripts/guest-migrate-control.mjs`, `scripts/isolation-check.mjs`, `scripts/p0-regression.mjs`.
- Før merge: `npm run typecheck`, `npm test`, `NODE_ENV=production npm run build`.

## Afhængigheder

- Spor 3 (nye værktøjsdata) skal godkende skemaændringer mod `ClassroomState` før merge; stationsplan-hydrering rettes i fællesskab.
- Spor 4 bruger rate-limiting og sessions-/entitlement-laget til live-rum og fælles Numio-login.
- Spor 5 leverer oversættelser af systemmail-tekster og auth-fejltekster; ændringer i `mail.server.ts` sker kun her.
- Spor 6 (uafhængig QA) modtager commits til uafhængig verifikation; Director opdaterer modenhedsregistret.

## Status i Command Center

- **Status:** `active`
- **Aktuelt fokus:** Konfliktlabel, stationsplan-hydrering efter browserrydning, systemmail-hærdning med testtransport, sikkerhedsgennemgang.
- **Blokeringer:** Rigtig Brevo-levering og DNS (SPF/DKIM/DMARC) afventer ejerens særskilte godkendelse og input.
- Vises i `/mnt/ai-data2/eduars/reports/command-center/eduars-status.json` (`execution_model.active_tracks[track-01]`).
