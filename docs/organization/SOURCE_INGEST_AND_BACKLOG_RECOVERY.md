# Kilde-ingest & genoptagelse af tidligere missioner (Sektion 2 & 13)

**Dato:** 28. december 2026 (CET)
**Formål:** Kortlægge alle eksisterende Eduars- og Numio-kilder, placere referencebilleder og sikre, at ingen uafsluttede opgaver fra tidligere missioner tabes mellem faserne.

## 1. Fundne kilder

| Kildeområde | Placering | Indhold |
|---|---|---|
| Hovedrepo (`develop`) | `/mnt/ai-data2/eduars/repos/eduars-platform` | 19 roddokumenter (`EDUARS_MISSION.md`, `DESIGN_SYSTEM.md`, `DEVELOPMENT_BACKLOG.md`, `EDUARS_MATURITY_REGISTRY.md`, `EDUARS_VISUAL_QA.md`, `MODULE_REGISTRY.md`, `PRODUCT_SPECIFICATION.md` m.fl.) + `docs/` (`FREEZE_REGISTER.md`, `WORKSPACE_DATA_MODEL_RECOMMENDATION.md`, `HANDOVER_GROKBUILD_DIRECTOR_2026-12-28.md`, `EDUARS_GUEST_MIGRATE_CONTROL.md`, `EDUARS_CONTROL_P0.md`) |
| Arkivbranches | `archive/design`, `archive/i18n`, `archive/tools` | `DESIGN_HANDOFF.md` + adaptivt layout (`ToolSplit.tsx`, `classroom.css`, `eduars-logo-clear.png`); i18n-kopi; `docs/EDUARS_TOOLS_FIX.md` + afvist `group_sets.settings`-ændring (bevaret som historik) |
| Numio-repo | `/mnt/ai-data2/eduars/repos/numio` | `docs/ARCADE-STATUS.md`, `docs/EDUARS-PREP.md`, `docs/MISSION-02.md`, `docs/REFERENCE-ANALYSIS.md` + 7 Numio Arcade reference-screenshots (`docs/screenshots/ref-*.png`) |
| Klassekassen-referencebilleder (10 stk.) | `/mnt/ai-data2/eduars/docs/design-references/klassekassen/` (uden for Git) | `01-normalsider.jpg` til `10-vaerktoejer.jpg`. Kun kvalitets- og interaktionsbenchmark — aldrig ind i Git og ingen kopiering af assets |
| Viniko Command Center | `~/Developer/viniko-dashboard` (read-only) | `src/command/EduarsMaturity.tsx`, `private-snapshot/eduars-maturity.json`, `scripts/staging-middleware.mjs`, `bff/lib/command_ops.php` (`GET /eduars-maturity`) |
| Viniko Director | `/mnt/ai-data2/viniko-director` (read-only) | `knowledge/VINIKO_RELEASE_EDUARS.md`, `VINIKO_COMMAND_CENTER.md`, `VINIKO_MISSION.md` |
| Uafhængig audit (fase 1) | `/mnt/ai-data2/eduars/reports/2026-12-28-independent-audit/` | `EDUARS_INDEPENDENT_AUDIT_2026-12-28.md`, PDF og 13 screenshots (`01`–`13`, 390px til 4K) |

## 2. Status for genoptagne missioner (Sektion 13)

En opgave betragtes **aldrig** som færdig blot fordi den ikke nævnes i seneste overdragelsesrapport.

| Mission / Område | Verificeret status (28. dec 2026) | Næste konkrete handling | Ejerspor (jf. [README.md](README.md)) |
|---|---|---|---|
| **Guest-to-account-migration** | Verificeret i isoleret miljø (`127.0.0.1:4388`, `eduars_phase2_guest_test`). 3 afgrænsede fejl rettet på `fix/phase2-guest-onboarding` (`051988a`): P1-værktøjsdata (tjekliste, video, Brain Break-favoritter) migreres nu også ved eksisterende konti og når gæst kun har værktøjsdata; defensiv `board_widgets.z`-normalisering. 12/12 E2E + 69/69 unit tests PASS (udviklertest). | Medtag i uafhængig QA på næste RC. | Spor 1 — Eduars Platform Engineer |
| **Tomme konti og onboarding** | Verificeret i isoleret miljø: viser `.edu-onboard` med 4 trin, ingen opdigtet `Min klasse` eller `Godmorgen`, "Opret klasse"-CTA åbner klassedialog, API returnerer 0 klasser/tavler. | Visuelt løft og gennemgang på mobil/tablet/tavle i etape 2. | Spor 1 — Eduars Platform Engineer + Spor 2 — Eduars Design & UX Agent |
| **Teacher Remote** | **Ikke bygget.** `DESIGN_HANDOFF.md` bekræfter, at eksisterende live-rum kun dækker elevdeltagelse (skriveræs, quiz, væg, lektion), ikke fjernbetjening af lærerens værktøjer. | Design og arkitekturafklaring efter realtime-belastningstest. | Spor 4 — Eduars Realtime & Numio Agent |
| **Institutionsadministration** | Grundtabeller (`organizations`, `memberships`, `membership_roles`) og `/api/orgs` eksisterer, men mangler fuld admin-UX, rolleflow og uafhængig QA. | Prioriteres efter datamodel fase B og basis-produktmodenhed. | Spor 1 — Eduars Platform Engineer |
| **SkoleABC-integration** | `/api/skoleabc/claim` og `/api/skoleabc/webhook` + signaturtests eksisterer (2 unit tests PASS). Mangler end-to-end staging-verifikation og adskillelse fra SkoleABC-produktion. | Verificer i isoleret test uden at røre SkoleABC-checkout. | Spor 1 — Eduars Platform Engineer |
| **Entitlement-system** | `src/server/entitlements.server.ts` og `/api/entitlements/test` eksisterer; gratis gæsteværktøjer er enhedstestet. Entitlement-udløb er endnu ikke kørt som selvstændig brugerrejse. | Tilføj automatisk udløbs- og adgangstest i Spor 1. | Spor 1 — Eduars Platform Engineer |
| **Deling af undervisningsmaterialer** | Tabeller (`shared_resources`, `templates`) findes i skemaet, men delingsflow på tværs af lærere/institutioner er ikke bygget i produktet. | Afventer datamodel fase C (`docs/architecture/DATA_MODEL_MIGRATION_STRATEGY.md`). | Spor 1 — Eduars Platform Engineer + Spor 3 — Eduars Teaching Tools Agent |
| **Classroom Mode** | `data-mode="classroom"` og `PresentationView.tsx` eksisterer, men mangler fuld 1920×1080 og 4K tavle-QA samt garanti mod visning af lærerens private oplysninger. | Gennemgå mod 1080p/4K-kriterier i etape 2. | Spor 2 — Eduars Design & UX Agent |
| **Student Mode** | `StudentJoin.tsx` og live-deltagelse fungerer i basisform, men mangler belastningstest (290 samtidige klienter) og fokuseret UX-gennemgang. | Belastningstest og UX-opstramning i Spor 4 + Spor 2. | Spor 4 — Eduars Realtime & Numio Agent + Spor 2 — Eduars Design & UX Agent |
| **Teacher Studio** | Aktivt arbejdsmiljø (`TeacherDashboard.tsx`, `ToolHub.tsx`, `ClassroomShell.tsx`), men desktop-topbar og dashboard-kortlayout mangler synligt løft mod Klassekassen-referencerne. | Etape 2: adaptivt layout (`archive/design`) + visuelt løft mod referencer. | Spor 2 — Eduars Design & UX Agent |
| **Lesson Flow** | `LessonLive.tsx` og lektionstrin eksisterer og persisteres i snapshot, men mangler drag & drop og fuld live-gennemspilning med uafhængig QA. | Etape 2/3 under Spor 3 og Spor 4. | Spor 3 — Eduars Teaching Tools Agent + Spor 4 — Eduars Realtime & Numio Agent |

## 3. Øvrige områder og ejerspor efter sporjusteringen

| Område | Ejerspor |
|---|---|
| Systemmail-infrastruktur, `mail.server.ts`, Brevo-hærdning (sektion 6) | Spor 1 — Eduars Platform Engineer |
| Oversættelser af systemmail-tekster (sektion 12) | Spor 5 — Eduars Internationalization Agent |
| Dyb Numio-integration og Numio Arcade (sektion 11) | Spor 4 — Eduars Realtime & Numio Agent |
| Uafhængig QA af RC1 og senere builds (sektion 5) | Spor 6 — Eduars Independent QA & Control Agent |
| Produktmodenhedsregister og Command Center (sektion 15 & 16) | Director |
