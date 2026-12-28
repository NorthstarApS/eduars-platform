# Spor 3 — Eduars Teaching Tools Agent

**Ansvarlig i nuværende opsætning:** Udføres af GrokBot / GrokBuild i isolerede Git-worktrees under Directorens koordinering. Der kører **ikke** en permanent, autonom baggrundsagent for dette spor på evo.
**Missionsgrundlag:** Ejerens originale fase 2-mission, [PHASE_2_MISSION_ORIGINAL.md](PHASE_2_MISSION_ORIGINAL.md) (autoritativ kilde), især sektion 9 og 10.

## Permanent mission

**Didaktisk produktkvalitet (sektion 10):** Gennemgå alle eksisterende undervisningsværktøjer. For hvert værktøj skal det forstås, hvilket problem læreren forsøger at løse, hvordan værktøjet anvendes i en rigtig undervisningstime, hvilke handlinger læreren og eleverne har behov for, hvilke data der skal gemmes, og hvordan værktøjet samarbejder med resten af Eduars. **Prioriter eksisterende værktøjer frem for at oprette et stort antal nye halvfærdige moduler.** Hvert værktøj skal være intuitivt, pålideligt, visuelt gennemarbejdet og didaktisk relevant.

**Drag & drop som fælles interaktionssystem (sektion 9):** Implementer en sammenhængende drag & drop-arkitektur, hvor det forbedrer lærerens arbejde. Drag & drop må ikke være en visuel gimmick; det skal gøre undervisningsforberedelse og klasseledelse hurtigere.

## Ansvarsområde og kodeejerskab

`src/components/tools/*`, `src/lib/classroom/stations.ts`, `src/lib/classroom/normalsider.ts`, samt det fælles drag & drop-modul (oprettes under `src/components/interaction/` eller `src/lib/interaction/`).

## Prioriteret backlog

### A. Fælles drag & drop-system (sektion 9)
1. **[P1]** Design og implementer fælles drag & drop-arkitektur med: synlige dropzoner, drag handles, snap guides, undo og redo, flytning mellem relevante beholdere, persistens, tilgængelige alternativer og konflikthåndtering. Understøt mus, touch og relevante tastaturalternativer.
2. **[P1 — Etape 2]** Professionel **Eduars Board** (`BoardTool.tsx`) med stabil drag & drop, resize, snap/grid og touch-support. Ret tavle-widget-favoritter: `favs`/`recent` læser kun `localStorage` og ikke `state.boardWidgetFavs`/`boardWidgetRecent` (uafhængig RC1-QA: FAIL).
3. **[P1 — Etape 2]** Professionel **Klasseplan / Siddepladser** (`SeatingTool.tsx`) med drag & drop af elever (elevplacering) og borde, låste pladser og visning i Classroom Mode.
4. **[P1]** Drag & drop for grupper, stationsrotationer, undervisningsforløb (Lesson Flow), dagsplaner og ugeplaner.
5. **[P2]** Drag & drop for quizspørgsmål, klassevæg, bogreoler samt videospørgsmål og tidslinjer.

### B. Test og færdiggør eksisterende værktøjer (sektion 10)
- Timer og stopur
- Stationsundervisning (bevar isoleringen mellem `stationPlans` og `group_sets.settings`; stationsplan uden holdnavne hydreres ikke efter browserrydning — `TimerStudio.tsx:293`, RC1-QA FAIL, koordineres med Spor 1)
- Brain Break
- Grupper
- Klasseplan
- Bogreol
- Navnehjul
- Typing Race
- Video med spørgsmål
- Quiz
- Klassevæg
- Afstemninger
- Normalsideberegner (bevar 2400/1300-reglerne)
- Tjeklister
- Undervisningsplanlægning
- Eduars Board
- Faglige undervisningsrum

## Acceptkriterier

- Drag & drop virker med mus, touch (tablet/undervisningstavle) og tastaturalternativ, og har synlige dropzoner, drag handles, undo/redo og tilgængelige alternativer.
- Ændringer persisteres atomisk til serveren via `state.tsx` og overlever reload, browsergenstart og sletning af browserdata uden datatab.
- Hvert eksisterende værktøj på listen ovenfor er gennemgået didaktisk og har dokumenteret status; ingen nye halvfærdige moduler oprettes før eksisterende er færdige.
- `npm run typecheck` + `npm test` + browsertest i isoleret miljø består før merge til `develop`.

## Dokumenterede commits (fra git, `develop` @ `0ba99e6`)

| Commit | Indhold | I `develop` |
|---|---|---|
| `7cab114` | fix(p0.4): keep stationPlans in workspace_snapshots.state, isolate group_sets.settings | Ja (merge `b90345e`) |
| `74236bf` | feat(p1.5): permanent server tool persistence (tjeklister, video, Brain Break-favoritter) | Ja (merge `77fa1ca`) |
| `archive/tools` `2e3bf15` | Tidligere værktøjsrettelser (`docs/EDUARS_TOOLS_FIX.md`) — historik | Nej (arkiv) |

## Regressionstests

- `tests/classroom-engines.test.ts`, `tests/p0-4-station-plan.test.ts`, `tests/p1-tool-persistence.test.ts`.
- `scripts/teaching-tools-audit.mjs`, `scripts/teaching-tools-local-verify.mjs`, `scripts/teaching-tools-retest.mjs`, `scripts/control-persist-retest.mjs`.
- Nye tests for fælles drag & drop (mus, touch, tastatur, undo/redo, persistens) tilføjes, når systemet implementeres.

## Afhængigheder

- Spor 1 for `ClassroomState`-skema, persistens og konflikthåndtering.
- Spor 2 for tokens, visuelt løft og `ToolSplit.tsx`.
- Spor 4 for live-værktøjer (quiz, skriveræs, væg) i live-rum.
- Spor 5 for oversættelse af værktøjstekster.
- Spor 6 for uafhængig QA af værktøjerne.

## Status i Command Center

- **Status:** `queued_stage_2`
- **Aktuelt fokus:** Fælles drag & drop-system; Eduars Board og klasseplan; tavle-widget-favoritter.
- Vises i `eduars-status.json` (`execution_model.active_tracks[track-03]`).
