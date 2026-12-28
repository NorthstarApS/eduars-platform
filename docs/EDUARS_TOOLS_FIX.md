# Eduars tools-fix — grupper, stationer og kontrolfund

28. december 2026. Arbejdskopi: `/Users/torbenschmidt/Developer/eduars-platform-tools`. Lokal kørsel: `http://127.0.0.1:4201/`. Database: `eduars_tools`. Ingen integration i hovedrepoet. Ingen deploy. Staging og produktion er ikke rørt.

## Årsag til F1

Stationerne læste ikke det gemte hold, når de blev åbnet, og de gemte ikke den stationsfordeling, der faktisk blev vist.

På den frosne staging-build opfandt stationerne hold ud fra klasselisten: seks elever blev parret som Carla/Dina, Emil/Freja og Alma/Bertil, og station 4 gentog Carla/Dina, fordi `stationSnapshot` roterer `teams` med modulo `teams.length`. Det stemmer med kontrollens screenshots.

I hovedrepoets aktuelle kilde, og i designkopiens `TimerStudio.tsx`, findes et `useEffect`, der *påstår* at hente `state.groups`. Det er ikke nok:

- Effekten afhænger kun af `classGroups.length`, ikke af holdets indhold.
- Stationsholdene ligger kun i React-state. Reload nulstiller dem.
- Gemt sammensætning i `groupSettings.saved` blev ikke brugt som kilde.
- PostgreSQL gemte grupper i workspace-snapshot, men ikke den stationsfordeling, læreren så.

Designkopiens løsning blev læst og ikke antaget at virke. Samme ufuldstændige auto-hentning findes dér.

## Rettelse

Når et hold er blandet eller gemt, skrives både grupperne og en `stationPlans`-fordeling til klasseværktøjets state. Stationer anvender den gemte fordeling ved åbning, uden at læreren skal trykke **Brug grupper**. Knappen er bevaret og anvender stadig de gemte grupper. Reload læser fordelingen fra PostgreSQL-snapshot.

## Ændrede filer

- `src/components/tools/TimerStudio.tsx` — auto-hent gemte hold, persistér stationsfordeling, **Stationer** som rigtig knap
- `src/components/tools/GroupsTool.tsx` — gem grupper og stationsplan sammen
- `src/lib/classroom/stations.ts` — ny hjælper til gemte hold og stationsplan
- `src/lib/classroom/storage.ts` — `stationPlans` i klasseværktøjets state
- `src/lib/classroom/guest-migrate.ts` — stationsplan følger gæsteklasse ved migrering
- `src/server/workspace.server.ts` — stationsplan projiceres sammen med gruppesæt
- `src/components/tools/SeatingTool.tsx` — flyttet bord med elev lægges øverst
- `src/components/classroom/StudentJoin.tsx` — elevens quizsvar får læsbar kontrastklasse
- `src/styles/classroom.css` — synligt optaget bord og kontrast på elevsvar
- `tests/classroom-engines.test.ts` — stationer bruger gemte hold, ikke opdigtede par
- `src/server/env.server.ts`, `vite.config.ts`, `scripts/migrate.mjs` — arbejdskopien loader ikke staging-env
- `scripts/tools-fix-verify.mjs` — lokal verifikation med logget-ind lærer

## Test

Lokal kopi på `127.0.0.1:4201` med syntetisk lærer `tools.fix.1798484962457@example.test`. Klasse `KTOOLS-1798484962457` med Alma, Bertil, Carla, Dina, Emil og Freja.

| Trin | Resultat |
|---|---|
| Gem hold: Freja+Dina, Emil+Carla, Bertil, Alma | Holdet stod på gruppesiden |
| Åbn Tidstager → Stationer uden **Brug grupper** | Stationerne viste de gemte navne. Carla og Dina blev ikke gentaget |
| Reload, åbn Stationer igen | Samme gemte navne |
| **Brug grupper** | Stadig de gemte navne |
| `getByRole('button', { name: 'Stationer' })` | 1 knap |
| PostgreSQL `eduars_tools` | Snapshot havde både grupper, gemt hold og `stationPlans.teamNames` |
| Flyt bord med Alma ind over gitteret | Navnet forblev synligt, også efter reload. Alma stod ikke under Ikke sat |
| Elevsvar 60 | Efter **Svar sendt** var tallene mørke, `opacity: 1`, farve `rgb(26, 20, 51)` |
| `npm run typecheck` | OK |
| `npm test` | 2 + 33 tests, 0 fejl |

HTTP 200 er ikke brugt som bevis. Bevis er klik, synlige navne, reload og PostgreSQL-snapshot.

## F2–F4

- **F2:** Rettet. Optaget eller valgt bord får højere stak. Navnet kan ses, og eleven bliver siddende efter flyt og reload.
- **F3:** Rettet. Elevens svarknapper beholder mørk tekst og fuld opacitet efter svar.
- **F4:** Rettet. **Stationer** er en `button` med tilgængeligt navn. `role="tab"` er fjernet fra tidstagerens tilstandsknapper.

## Stadig ikke verificeret

- Uafhængig kontrol har ikke kørt igen.
- Rettelsen er ikke integreret i hovedrepoet og ikke bygget som ny staging-candidate.
- Staging `127.0.0.1:4188` og build `/assets/index-RfwwLIZP.js` er ikke genstartet eller overskrevet.
- Produktion `eduars.com`, port 3051, Numio-produktion og SkoleABC checkout er ikke ændret.
- Gæstemigrering af `stationPlans` er kun dækket i kode, ikke i en separat browserkørsel.
- de/sv/nb er ikke erklæret færdige. Ingen nye brugertekster blev tilføjet.
