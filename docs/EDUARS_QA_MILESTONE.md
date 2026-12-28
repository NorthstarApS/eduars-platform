# Eduars Independent QA — milepæl

28. december 2026, 19:30 Europe/Copenhagen. Uafhængig QA. Platformen er **ikke godkendt**. Release er **ikke** godkendt.

Denne kontrol har ikke rettet kode, ikke committet og ikke rørt produktion, `eduars.com`, port 3051 eller secrets. Staging er testet på `http://127.0.0.1:4188/` via den eksisterende tunnel. Egne syntetiske `@example.test`-konti og isolerede Playwright/Chrome-profiler er brugt. Den fælles Cursor-browser er ikke brugt som bevis.

## Miljø og build

| Felt | Værdi |
|---|---|
| Miljø | Isoleret staging `http://127.0.0.1:4188/` |
| Health ved afslutning | `ok: true`, `db: true` |
| Afsluttende build-id | `/assets/index-BL15tVem.js` |
| Browser | Isoleret Chrome via Playwright, egne profiler pr. scenarie |
| Konti i den afsluttende kørsel | `qa.mile.a3.1798482452737@example.test`, `qa.mile.b3.1798482452737@example.test`, `qa.mile.c3.1798482452737@example.test`, `qa.mile.d3.1798482452737@example.test`, `qa.mile.iso.a3.1798482452737@example.test`, `qa.mile.iso.b3.1798482452737@example.test` |
| Produktion | Ikke rørt |

Andre agenter deployede undervejs. Build skiftede flere gange: `/assets/index-CgJzZfg2.js` → `/assets/index-BLkWwhTg.js` → `/assets/index-BeRfGljg.js` → `/assets/index-BYFlkkaF.js` → `/assets/index-CC5MffC0.js` → `/assets/index-BL15tVem.js`. Berørte scenarier er gentaget. Konklusionen nedenfor gælder `/assets/index-BL15tVem.js`.

Tidligere kørsler på ældre builds er ikke brugt som afsluttende PASS.

## Resultat pr. scenarie

| Scenarie | Forventet | Faktisk | Miljø | Build-id | Screenshot | Status |
|---|---|---|---|---|---|---|
| A. Ny konto | Opret konto, bekræft via staging-preview, tom konto uden fiktive data | Login før bekræftelse blev afvist med `Email not verified`. Preview på `127.0.0.1:4188` virkede. Efter login: `Ingen klasse`, `Ingen klasser endnu`, tavle `Ingen tavle endnu`. Ingen `Min klasse`, `Godmorgen` eller opdigtede elever. Workspace uden klasser. | staging 4188 | `/assets/index-BL15tVem.js` | `docs/screenshots/eduars-qa-milestone/gentest3/A-dash.png`, `A-board.png` | PASS |
| B. Gæst til ny konto | Gæsteklasse, tavle og lektion migreres til ny konto og kan genåbnes fra separat profil | Gæst oprettede klasse, tavle med widget og lektion. Status `Kun lokalt`. Efter login vistes dialogen `Gæstens materialer er ikke gemt på kontoen` og status `Ikke gemt — vælg først`. `Gem alle` gemte klasse, tavle og lektion. Separat profil genfandt alle tre. | staging 4188 | `/assets/index-BL15tVem.js` | `docs/screenshots/eduars-qa-milestone/gentest3/B-guest.png`, `B-dialog.png`, `B-migrated.png`, `B-reopen.png` | PASS |
| C. Gæst til eksisterende konto | Begge datasæt bevares | Konto havde klasse, tavle og lektion. Gæst havde andet sæt. Dialogen listede begge. Efter `Gem alle` lå begge klasser, begge tavler og begge lektioner på kontoen. | staging 4188 | `/assets/index-BL15tVem.js` | `docs/screenshots/eduars-qa-milestone/gentest3/C-account.png`, `C-guest.png`, `C-dialog.png`, `C-merged.png` | PASS |
| D. Navnekonflikt og gentagen migration | Hvis funktionen findes: konflikt håndteres, gentagen migration bevarer data | Funktionen findes. Dialogen sagde at navnet fandtes, med `Behold begge` og nyt navn. `Behold begge` gemte `QA-D3-SAMME-…` og `QA-D3-SAMME-… (gæst)`. Gentagen migration tilføjede `QA-D3-GENTAG-…` uden at slette de tidligere klasser. Indtastet omdøbning til `QA-D3-OMDOBT-…` blev ikke det gemte navn; klassen blev `… (gæst 2)`. | staging 4188 | `/assets/index-BL15tVem.js` | `docs/screenshots/eduars-qa-milestone/gentest3/D-conflict.png`, `D-keep-both.png`, `D-renamed.png`, `D-repeat.png` | PASS |
| E. Permanent arbejdsrum | Egne data ligger på kontoen, ikke kun i browsercache | Logget ind lærer havde snapshot. Klasse `QA-L3-1798482452737` med 3 elever kom tilbage efter slettet lager og nyt login. Status `Gemt`. | staging 4188 | `/assets/index-BL15tVem.js` | `docs/screenshots/eduars-qa-milestone/gentest3/L-reopen.png`, `gentest2/E-01-arbejdsrum.png` | PASS |
| F. Lærer B isolation | B må ikke læse, ændre eller slette A’s materialer i UI og ved direkte API | B så tomt rum. `GET /api/workspace?workspaceId=` med A’s id returnerede B’s eget tomme workspace. POST med A’s id gav 409. DELETE ramte HTML-fallback, ikke et slette-API. A’s klasse, tavle og lektion var uændret. Uden login: 401. Secrets er ikke printet. | staging 4188 | `/assets/index-BL15tVem.js` | `docs/screenshots/eduars-qa-milestone/gentest3/F-a.png`, `F-b.png` | PASS |
| G. 390 px og 768 px | Klasse, tema, navigation og konto kan bruges | Ved 390 og 768 var klassevælger, tema, `Mit rum`, `Værktøjer` og kontoknap synlige og brugbare. Klasse-dialog åbnede. Tema kunne skiftes. Konto åbnede `/da-dk/konto/` og viste den loggede lærer. Headeren ombrydes; e-mail afkortes stadig. | staging 4188 | `/assets/index-BL15tVem.js` | `docs/screenshots/eduars-qa-milestone/gentest2/G-390-dash.png`, `G-768-dash.png`, `gentest3/G-390-konto-efter-load.png` | PASS |
| L. P0-datasti | Gemt klasse overlever slettet lager og nyt login | Klasse `QA-L3-1798482452737` med 3 elever blev gemt. Efter logout, slettet `localStorage`/`sessionStorage` og login i ny profil var klassen der igen. | staging 4188 | `/assets/index-BL15tVem.js` | `docs/screenshots/eduars-qa-milestone/gentest3/L-saved.png`, `L-reopen.png` | PASS |
| H | Ikke kørt efter A–G og L | Ikke kørt i denne kontrol | staging 4188 | `/assets/index-BL15tVem.js` | — | UNVERIFIED |
| I | Ikke kørt efter A–G og L | Ikke kørt i denne kontrol | staging 4188 | `/assets/index-BL15tVem.js` | — | UNVERIFIED |
| J | Ikke kørt efter A–G og L | Ikke kørt i denne kontrol | staging 4188 | `/assets/index-BL15tVem.js` | — | UNVERIFIED |
| K | Ikke kørt efter A–G og L | Ikke kørt i denne kontrol | staging 4188 | `/assets/index-BL15tVem.js` | — | UNVERIFIED |

H, I, J og K er ikke markeret PASS.

## Hvad kontrollen gjorde

1. Åbnede staging, læste health og build-id.
2. Oprettede egne `@example.test`-lærere og bekræftede e-mail via `/api/mail/preview` på `127.0.0.1:4188`.
3. Så tom konto og tom tavle.
4. Kørte gæsteflow med klasse, tavle og lektion til ny og eksisterende konto.
5. Kørte navnekonflikt, behold begge, omdøbningsforsøg og gentagen migration.
6. Slettede lager og loggede ind i ny profil.
7. Lod lærer B forsøge UI- og API-adgang til lærer A’s materialer.
8. Målte 390 px og 768 px for klasse, tema, navigation og konto.
9. Gentog berørte scenarier, da build skiftede.

## Fund der ikke fælder de kørte scenarier, men stadig er åbne

- Header afkorter e-mail, også på desktop.
- Ved 390 px ombrydes headeren i flere rækker. Klasse, tema, navigation og konto kan nås.
- Omdøb i migrationsdialogen gemte ikke det indtastede navn `QA-D3-OMDOBT-…`. Klassen blev i stedet `QA-D3-SAMME-… (gæst 2)`. Data gik ikke tabt.
- `DELETE /api/workspace` findes ikke som slette-API; svaret var HTML 200. A’s data blev ikke slettet.

## Afgrænsning

- Staging-genstart, backup-gendannelse, 35-elev-live, fuld lektionsrejse og værktøj-for-værktøj klik er ikke kørt her. De ligger under H–K som UNVERIFIED.
- Gæst i `Kun lokalt` er ikke brugt som bevis for permanent lagring.
- HTTP 200 alene er ikke brugt som bevis.
- Ingen kode er rettet. Ingen commit. Ingen produktionsændring.

## Konklusion

På `/assets/index-BL15tVem.js` holdt A, B, C, D, E, F, G og L i denne uafhængige kørsel med egne konti.

**Platformen godkendes ikke. Release godkendes ikke.**

H, I, J og K er UNVERIFIED. Tidligere agentpåstande om de punkter er ikke gentaget her.
