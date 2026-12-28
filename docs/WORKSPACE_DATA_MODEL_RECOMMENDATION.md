# Langsigtet anbefaling for Eduars' workspace-datamodel (P0.4)

**Dato:** 28. december 2026 (CET)  
**Branch:** `fix/p0-4-station-plan`  
**Arkivreference:** `archive/tools` (`2e3bf15`) bevares uændret som historisk dokumentation.

## 1. Beslutning for P0.4 — Stationsplan og grupper

1. **`stationPlans` forbliver i `workspace_snapshots.state`:**
   - `workspace_snapshots.state` er i dag den eneste autoritative læsekilde for `loadWorkspace()`.
   - `ClassroomState.stationPlans` gemmes, indlæses, normaliseres og gæstemigreres (inkl. elev-ID-remapping) allerede end-to-end gennem `workspace_snapshots.state`.
2. **`group_sets.settings` holdes 100 % isoleret fra stationsplanen:**
   - I `eduars-platform-tools` (`archive/tools`) blev `stationPlan` flettet ind i `group_sets.settings`.
   - Da ingen applikationskode læser `group_sets` tilbage, giver den ændring ingen persistensgevinst og blander to adskilte domæner (gruppedannelse vs. stationsrotation).
   - `projectState()` i `src/server/workspace.server.ts` sikrer nu eksplicit, at `group_sets.settings` kun indeholder gruppemodulets egne indstillinger og aldrig muteres af ændringer i `stationPlans`.

## 2. Nuværende arkitektur og teknisk gæld

- **Styrke i dag:** Simpel, atomisk snapshot-persistens i `workspace_snapshots` med revisionsnummer (`revision`) og optimistisk låsning (`SELECT ... FOR UPDATE`).
- **Svaghed i dag:** Ved hvert `POST /api/workspace`-kald kører `projectState()` en fuld `DELETE + INSERT`-skyggeprojektion over ~15 normaliserede tabeller (`classes`, `students`, `group_sets`, `boards`, `lessons`, `quizzes` m.fl.), selv om kun én lille detalje (fx en timer eller stationsplan) blev ændret. Disse normaliserede tabeller er p.t. write-only.

## 3. Anbefalet langsigtet udviklingsvej (faseopdelt)

### Fase A — Stabilisering (nuværende P0-linje)
- Behold `workspace_snapshots.state` som autoritativ kilde med konfliktdetektion og lokal gendannelse (P0.1).
- Undgå at blande urelaterede værktøjsdata ind i eksisterende skyggetabeller som `group_sets.settings` (P0.4).

### Fase B — Domæneopdelte snapshots (lav risiko, høj effekt)
- Opdel det monolitiske JSONB-dokument i afgrænsede, individuelt versionerede aggregater pr. workspace:
  1. `roster` (klasser, elever, fremmøde)
  2. `classroom_layout` (siddepladser, grupper, grupperegler, stationsplaner)
  3. `content` (tavler, lektioner, quizzer, normalsider)
  4. `tools_state` (tjeklister, videoforløb, Brain Break-favoritter, ugeplan)
- Giver langt færre skrivekonflikter mellem faner og reducerer payload-størrelsen pr. gem.

### Fase C — Normaliseret læse-/skriveparitet hvor det giver forretningsværdi
- Flyt kun de entiteter, der kræver deling på tværs af lærere/skoler (organisationer, delte lektioner, delte quizzer, delte tavler), til autoritative, normaliserede tabeller med egen `revision`-kolonne og eksplicit CRUD-API.
- Udfas write-only `DELETE + INSERT`-projektioner, når en tabel enten bliver autoritativ eller ikke længere behøves til rapportering/BI.
