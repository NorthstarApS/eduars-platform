# Eduars release candidate

28. december 2026, 20:20 Europe/Copenhagen. Integration & Release.

**Status: NOT RELEASE READY**

Release er ikke godkendt. Modenhedsniveauer er ikke hævet. Ingen commit. Ingen produktions-GO.

Den nye candidate er deployet én gang til isoleret staging og frosset. Ingen yderligere deploy i denne runde.

## Frosset staging

| Felt | Værdi |
|---|---|
| Miljø | `http://127.0.0.1:4188/` |
| Build-id | `/assets/index-BxDdgWFU.js` |
| Klasse-CSS | `/assets/classroom-dV_rO9UV.css` |
| Fælles CSS | `/assets/styles-wZ1DYCJB.css` |
| Deploymenttid | 28. december 2026, 20:19:38 Europe/Copenhagen |
| Proces | `eduars-platform-staging.service`, pid 648202, start 19:19:38 UTC |
| Health | `ok: true`, `db: true` |
| Lytter | `127.0.0.1:4188` |
| Tidligere build | `/assets/index-RfwwLIZP.js` svarer 404 live og ligger i app-backuppen |

## Backup før denne deploy

| Backup | Indhold |
|---|---|
| `/var/lib/eduars-staging/backups/eduars-platform-staging-20261228-201842.tgz` | App-træ med `/assets/index-RfwwLIZP.js` |
| `/var/lib/eduars-staging/backups/eduars-staging-db-20261228-201842.dump` | Database `eduars_staging` |

## Uafhængig kontrol af den gamle build

Værktøjskontrol af `/assets/index-RfwwLIZP.js` afviste release: grupper/stationer FAIL. Navnehjul, pladsplan, quiz, video, afstemning, skriveræs og Numio PASS.

Gæstekontrol trin 1–6 PASS på samme build.

Den nye candidate er ikke uafhængigt verificeret.

## Samlet i denne candidate

Stationsrettelsen fra værktøjskopien var allerede i hovedrepoet. Det adaptive layout er flettet oveni.

- `src/components/classroom/ToolSplit.tsx` (ny)
- `src/components/tools/TimerStudio.tsx` — layout flettet, stationsplan og Stationer-knap bevaret
- `src/components/tools/GroupsTool.tsx` — layout flettet, stationsplan ved gem/bland/fortryd bevaret
- `src/components/tools/SeatingTool.tsx` — layout flettet, synligt flyttet bord bevaret
- `src/components/tools/TypingRaceTool.tsx`
- `src/components/tools/BoardTool.tsx` — favoritter og senest brugte kun i browserlager; tavleindhold gemmes stadig via klassetilstand
- `src/lib/classroom/i18n.ts` — additive nøgler. de/sv/nb er ikke færdige
- `src/styles/classroom.css` — adaptivt layout plus F2/F3-kontrast

Allerede samlet før denne runde og med i builden: `stations.ts`, `storage.ts` med `stationPlans`, `guest-migrate.ts`, `StudentJoin.tsx`, stations-testen.

## Konflikter

- Designkopiens `TimerStudio.tsx` og `GroupsTool.tsx` ville have fjernet stationsrettelsen. De er flettet manuelt.
- `src/server/workspace.server.ts` er ikke samlet. Snapshot i `workspace_snapshots` gemmer allerede `stationPlans` i klassetilstanden. Værktøjskopiens projektion ville lægge planen ind i `group_sets.settings`.
- `package.json` og `vite.config.ts` fra designkopien er ikke samlet. Designkopien bliver på port 4199.

## Lokal kontrol før deploy

| Trin | Resultat |
|---|---|
| `npm run typecheck` | OK |
| `npm test` | 2 + 33 tests, 0 fejl |
| `npm run build` | OK |
| Logget-ind lærer, gem hold, åbn stationer uden Brug grupper | Gemte navne vist |
| Reload | Samme navne |
| PostgreSQL `eduars_dev` | Grupper, gemt hold, `stationPlans` og tavlemarkør |
| 390 px, grupper | Værktøjet kommer før det skjulte indstillingspanel |
| Tavle | Overskrift gemt og genåbnet |

HTTP 200 er ikke brugt som bevis.

## Designkopi

`http://127.0.0.1:4199/` svarer `db: true`. Dens `.data/dev.env` peger på lokal `eduars_dev`. Der findes ingen lokal database `eduars_staging`. Designkopien er ikke redigeret.

## Ikke rørt

Login, e-mailbekræftelse, gæstemigrering, tom konto, 2400/1300, entitlements, Numio, produktion `eduars.com`, port 3051, Numio-produktion og SkoleABC checkout.

**Release godkendes ikke. Staging forbliver `/assets/index-BxDdgWFU.js`.**
