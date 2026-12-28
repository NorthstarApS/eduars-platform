# Spor 4 — Eduars Realtime & Numio Agent

**Ansvarlig i nuværende opsætning:** Udføres af GrokBot / GrokBuild i isolerede Git-worktrees under Directorens koordinering. Der kører **ikke** en permanent, autonom baggrundsagent for dette spor på evo.
**Missionsgrundlag:** Ejerens originale fase 2-mission, [PHASE_2_MISSION_ORIGINAL.md](PHASE_2_MISSION_ORIGINAL.md) (autoritativ kilde), især sektion 11.

## Permanent mission (sektion 11)

Undersøg den nuværende pollingarkitektur og gennemfør belastningstests i isolerede testmiljøer med syntetiske elever. Vælg derefter **evidensbaseret**, om polling, Server-Sent Events eller WebSockets er den bedste langsigtede løsning. Ingen unødvendig arkitekturomskrivning uden dokumenteret behov.

**Numio-integration:** Numio skal ikke blot være en indlejret ekstern applikation. Design og implementer gradvist en dyb integration, og **bevar Numios egen identitet og standalone-funktionalitet**.

## Ansvarsområde og kodeejerskab

- **Realtime / live-rum:** `src/server/live.server.ts`, `src/server/live-http.server.ts`, `src/routes/api/live/*`, `src/components/classroom/RoomLobby.tsx`, `src/components/classroom/LessonLive.tsx`, `src/components/classroom/StudentJoin.tsx`, `src/components/classroom/StudentSim.tsx`, `scripts/load-live.mjs`, `scripts/join-35.mjs`.
- **Numio-integration:** `public/numio/*`, `docs/numio-feature-inventory.json`, Numio-integrationskode i Eduars samt forslag til ændringer i `NorthstarApS/numio` (Numio-produktion ændres ikke).

## Prioriteret backlog

### A. Belastningstest og transportvalg
1. **[P1]** Belastningstest **niveau 1:** 1 klasse med 35 elever.
2. **[P1]** Belastningstest **niveau 2:** 2 samtidige klasser.
3. **[P1]** Belastningstest **niveau 3:** 10 samtidige klasser.
4. **[P1]** Belastningstest **niveau 4:** 25 samtidige klasser.
5. **[P1]** Belastningstest **niveau 5:** 50 samtidige klasser, hvis infrastrukturen tillader det.
6. **[P1]** Mål på hvert niveau: CPU, RAM, databaselast, forespørgsler pr. sekund, svartider, fejlrate, genforbindelse, tabte events, dublerede events og isolation mellem klasser.
7. **[P1]** Test fælles skole-IP, samtidige joins og genforbindelse efter netværksudfald.
8. **[P1]** Evidensbaseret valg mellem polling, Server-Sent Events og WebSockets; optimer kun med dokumenteret behov.
9. **[P2]** Arkitekturdesign for **Teacher Remote** — afventer godkendt design før implementation.

### B. Dyb Numio-integration (gradvis)
- Fælles Eduars-login.
- Fælles brugeridentitet.
- Gemte matematikdokumenter.
- Åbning fra Teacher Studio.
- Integration i Eduars Board.
- Integration i undervisningsforløb.
- Deling med elever.
- Genåbning af gemt arbejde.
- Fælles entitlement-arkitektur (med Spor 1).
- Numio Arcade som del af Eduars' undervisningsunivers.
- Første leverance: konkret plan for dyb Numio-integration (første milepæl, sektion 18).
- Plan (leveret, kun planlægning): [NUMIO_INTEGRATION_PLAN.md](../architecture/NUMIO_INTEGRATION_PLAN.md) — etapeopdelt plan for dyb Numio-integration med anbefalet første snit (gem og genåbn Numio-dokumenter).

## Acceptkriterier

- Dokumenteret belastningsrapport med faktiske tal fra evo for hvert kørt niveau (1×35, 2, 10, 25, 50 klasser), inkl. alle målepunkter ovenfor; niveauer, som infrastrukturen ikke tillader, markeres BLOCKED med begrundelse.
- 0 tabte og 0 dublerede elevbesvarelser/events, stabil isolation mellem klasser og dokumenteret genforbindelse efter netværksudfald.
- Transportvalg begrundes med måledata; ingen omskrivning uden dokumenteret behov.
- Numio-integration bevarer Numios egen identitet og standalone-funktionalitet; ingen ændringer i Numio-produktion.
- Tests køres kun i isolerede miljøer med syntetiske elever.

## Dokumenterede commits (fra git, `develop` @ `0ba99e6`)

| Commit | Indhold | I `develop` |
|---|---|---|
| `f0fcc1b` | fix(p0.5): persist live rooms individually with atomic tx, idempotent events, reconnect hydration and close durability | Ja (merge `2a5203f`) |
| `335435f` | fix(develop): clean up room-api.ts merge imports and use persistOne on token rotation | Ja |
| `14f48c5` | fix(p0.2): hashed live tokens (ejet af Spor 1, relevant for live-rum) | Ja (merge `65de620`) |

Belastningstests og Numio-integration er endnu ikke påbegyndt; ingen commits endnu.

## Regressionstests

- `tests/p0-5-live-rooms.test.ts`.
- `scripts/load-live.mjs`, `scripts/join-35.mjs` (udvides til niveauerne 2, 10, 25 og 50 klasser).
- `scripts/isolation-check.mjs` for isolation mellem klasser/konti.

## Afhængigheder

- Spor 1 for sessioner, fælles login, rate limiting, entitlements og datamodel for Numio-dokumenter.
- Spor 2 for visuelt løft af live-undervisning og Student Mode.
- Spor 3 for live-værktøjer og Board-integration af Numio.
- Spor 5 for oversættelse af live- og elevtekster.
- Spor 6 for uafhængig QA af belastningsresultater og Numio-integration.

## Status i Command Center

- **Status:** `queued_stage_3`
- **Aktuelt fokus:** Belastningstest niveau 1 (1 klasse × 35 elever) og plan for dyb Numio-integration.
- Vises i `eduars-status.json` (`execution_model.active_tracks[track-04]`).
