# Spor 4 — Live-rum, Belastningstest & Realtime-robusthed

**Ansvarlig i nuværende opsætning:** GrokBot / GrokBuild (køres i isolerede worktrees — ingen permanent autonom baggrundsagent).
**Kodeejerskab:** `src/server/live.server.ts`, `src/server/live-http.server.ts`, `src/routes/api/live/*`, `src/components/classroom/RoomLobby.tsx`, `src/components/classroom/LessonLive.tsx`, `src/components/classroom/StudentJoin.tsx`, `src/components/classroom/StudentSim.tsx`.

## Prioriteret backlog

1. **[P1 — Etape 3]** Udfør reel belastningstest på evo mod isoleret instans (10 aktive klasser × 28 elever = 290 samtidige klienter) og mål faktisk CPU, RAM, latenstid og DB-belastning.
2. **[P1 — Etape 3]** Optimer poll/realtime-arkitekturen (adaptiv polling, ETag/304 eller SSE med fallback) baseret på måledata — uden unødvendig total omskrivning.
3. **[P1]** Stress-test genforbindelse, klasse-IP rate limiting (hele klassen på samme skole-IP må ikke blokeres) og samtidige elevbesvarelser.
4. **[P2]** Arkitekturdesign for **Teacher Remote** (lærerens mobil som fjernbetjening til tavle/tidstager/hjul) — afventer godkendt design før implementation.

## Acceptkriterier

- Dokumenteret belastningsrapport med faktiske tal fra evo (ikke kun teoretiske beregninger).
- 0 tabte elevbesvarelser og stabil p95-svartid under simuleret klassebelastning.

## Afhængigheder

- Rate-limiting helpers i `src/server/rate-limit.server.ts` koordineres med Spor 1.
