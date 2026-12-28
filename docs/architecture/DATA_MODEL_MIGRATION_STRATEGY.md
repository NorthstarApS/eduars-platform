# Gradvis Datamodel-migrationsstrategi (Sektion 7)

**Dato:** 28. december 2026 (CET)
**Bygger på:** `docs/WORKSPACE_DATA_MODEL_RECOMMENDATION.md` (P0.4)
**Princip:** Ingen total omskrivning. Hver fase er bagudkompatibel, testbar i isoleret database og kan rulles tilbage uden datatab.

## 1. Udgangspunkt og teknisk gæld

- **I dag:** `workspace_snapshots.state` (JSONB med `revision` og `SELECT ... FOR UPDATE`) er den eneste autoritative læsekilde for `loadWorkspace()`.
- **Omkostning:** Ved hvert `POST /api/workspace` kører `projectState()` en fuld `DELETE + INSERT`-projektion over ~15 write-only tabeller (`classes`, `students`, `group_sets`, `boards`, `lessons`, `quizzes` m.fl.).
- **Hvorfor det skal udvikles gradvist:** Et monolitisk JSONB-dokument begrænser samarbejde mellem flere lærere, delte institutionsmaterialer, individuelle elevbesvarelser, versionshistorik, Teacher Remote og dyb Numio-integration.

## 2. Faseopdelt migrationsplan (uden rewrite)

### Fase A — Stabilisering (nuværende tilstand på `develop`)
- **Mål:** Sikkerhed mod datatab før strukturelle ændringer.
- **Status:** Implementeret (P0.1 konfliktdetektion + lokal gendannelse, P0.4 isolering af `stationPlans` fra `group_sets.settings`, P0.5 individuelle live-rum, P2 fuld gæstemigrering af P1-værktøjsdata).
- **Regel:** Tilføj ikke nye urelaterede felter i write-only skyggetabeller.

### Fase B — Domæneopdelte snapshots (lav risiko, høj gevinst)
- **Mål:** Reducer skrivekonflikter mellem faner/enheder og payload-størrelse uden at omskrive klientens hele UI på én gang.
- **Ny tabel:** `workspace_domain_snapshots (workspace_id, domain, revision, state jsonb, updated_at, PRIMARY KEY (workspace_id, domain))` med 4 afgrænsede domæner:
  1. `roster` — klasser, elever, fremmøde, `classTrash`
  2. `classroom_layout` — siddepladser, grupper, grupperegler, `groupSettings`, `stationPlans`
  3. `content` — tavler, lektioner, quizzer, `normalPages`
  4. `tools_state` — tjeklister, `videoSetup`, `brainFavs`, `boardWidgetFavs`, `weekPlan`, `numio`
- **Dual-write & backfill:**
  1. Migrer eksisterende `workspace_snapshots` med et idempotent backfill-script og verificer byte-/semantisk paritet.
  2. Lad `POST /api/workspace` skrive til både `workspace_snapshots` (legacy) og de berørte domæner i samme transaktion, indtil nye domæne-endpoints (`PATCH /api/workspace/:domain`) er udrullet og verificeret.
- **Rollback:** Klienten kan altid falde tilbage til `workspace_snapshots.state`, så længe dual-write er aktiv.

### Fase C — Autoritative, normaliserede entiteter kun hvor forretningen kræver det
- **Mål:** Understøt funktioner, som JSONB-snapshots ikke kan bære sikkert.
- **Prioriterede entiteter (én ad gangen):**
  1. **Delte undervisningsmaterialer & skabeloner** (`boards`, `lessons`, `quizzes` + `shared_resources` med egen `revision` og `owner_org_id`) -> muliggør institutionsbibliotek og deling mellem lærere.
  2. **Individuelle elevbesvarelser & resultater** (`live_session_events`, `results`) -> muliggør historik, formativ opsamling og Numio Arcade-resultater uden at blæse lærerens workspace-snapshot op.
  3. **Granulær adgangskontrol & Teacher Remote** (`organizations`, `memberships`, `membership_roles`, kortlivede device-tokens) -> muliggør team-undervisning og sikker fjernbetjening.
- **Udfasning af write-only projektioner:** Først når en tabel har autoritativt læse-/skrive-API med regressionstests, fjernes dens `DELETE + INSERT`-blok fra `projectState()`.

## 3. Verifikationsporte pr. fase

- Idempotent migrationsscript testet på kopi af anonymiseret/isoleret DB.
- Paritetstest (`loadLegacy === loadNew`) før skift af læsekilde.
- Ingen destruktive `DROP TABLE`/`DROP COLUMN`-migrationer i samme release som læseskiftet.
