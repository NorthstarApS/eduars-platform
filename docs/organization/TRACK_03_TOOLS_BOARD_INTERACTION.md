# Spor 3 — Undervisningsværktøjer, Eduars Board & Klasseplan (Drag & Drop)

**Ansvarlig i nuværende opsætning:** GrokBot / GrokBuild (køres i isolerede worktrees — ingen permanent autonom baggrundsagent).
**Kodeejerskab:** `src/components/tools/*`, `src/lib/classroom/stations.ts`, `src/lib/classroom/normalsider.ts`.

## Prioriteret backlog

1. **[P1 — Etape 2]** Professionel **Eduars Board** (`BoardTool.tsx`) med stabil drag & drop, resize, snap/grid, tydelig widget-palette (Alle/Favoritter/Senest brugte) og touch-support på tavle/tablet.
2. **[P1 — Etape 2]** Professionel **Klasseplan / Siddepladser** (`SeatingTool.tsx`) med stabil drag & drop af elever og borde, låste pladser og visning i Classroom Mode.
3. **[P1]** Opstramning af Tidstager, Grupper, Stationsplan, Hjul og Normalsider (bevar 2400/1300-reglerne og isoleringen mellem `stationPlans` og `group_sets.settings`).
4. **[P2]** Lesson Flow-redigering med drag & drop-rækkefølge af lektionstrin.

## Acceptkriterier

- Drag & drop virker med både mus, tastatur-fallback og touch (tablet/undervisningstavle).
- Ændringer persisteres atomisk til serveren via `state.tsx` og overlever reload uden datatab.
- `npm run typecheck` + `npm test` + browsertest i isoleret miljø består før merge til `develop`.

## Afhængigheder

- Afhænger af Spor 1 for `ClassroomState`-skema og persistens.
- Afhænger af Spor 2 for tokens og `ToolSplit.tsx`.
