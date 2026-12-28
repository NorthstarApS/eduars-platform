# Eduars release candidate

28. december 2026, 20:03 Europe/Copenhagen. Integration & Release.

**Status: NOT RELEASE READY**

Denne fil fryser den isolerede staging og navngiver den build, uafhængig QA skal teste. Platformen godkendes ikke. Modenhedsniveauer er ikke hævet.

## Frosset staging

| Felt | Værdi |
|---|---|
| Miljø | `http://127.0.0.1:4188/` på evo, kun localhost |
| Tjeneste | `eduars-platform-staging.service` |
| Processtart / deploymenttid | 28. december 2026, 19:51:23 Europe/Copenhagen (18:51:23 UTC) |
| Health ved seneste læsning | `ok: true`, `db: true` kl. 20:02:39 |
| Lytter | `127.0.0.1:4188` |
| Build-id | `/assets/index-RfwwLIZP.js` |
| Klasse-CSS | `/assets/classroom-DpdPn3Zc.css` |
| Fælles CSS | `/assets/styles-wZ1DYCJB.css` |
| Værktøjsbundle | `/assets/BoardTool-zuStflXq.js` |
| Shell | `/assets/ClassroomShell-EQrwY_J6.js` |
| State | `/assets/state-CiBQRaVG.js` |
| Backup før den kørende deploy | `/var/lib/eduars-staging/backups/eduars-platform-staging-20261228-195039.tgz` og `eduars-staging-db-20261228-195039.dump` |
| Produktion | Urørt. `eduars.com`, port 3051, Numio-produktion og SkoleABC checkout er ikke rørt |

Staging er ikke genstartet og ikke deployet i denne runde. Build-id er stadig `/assets/index-RfwwLIZP.js`.

## QA-status kl. 20:03

| Kontrol | Status |
|---|---|
| `docs/EDUARS_CONTROL_TOOLS.md` | Findes ikke |
| Uafhængig værktøjskontrol | Kører stadig. Seneste aktivitet 20:02. Numio-trin var i gang |
| Deploy / genstart | Forbudt, indtil værktøjskontrollen af netop `/assets/index-RfwwLIZP.js` er afsluttet og rapporteret |

Derfor er der kun forberedt. Intet er samlet ind i hovedrepoet i denne runde.

## Git og arbejdskopier

- Hverken hovedrepo, designkopi eller i18n-kopi har eget `.git`.
- Der er ingen worktrees for Eduars.
- Intet er resettet, checket ud eller merget.
- Ingen commit. Ingen secrets i denne rapport.

Kopier:

- Hovedrepo: `/Users/torbenschmidt/Developer/eduars-platform` — lokal `4177`, matcher frossen staging-kilde
- Designkopi: `/Users/torbenschmidt/Developer/eduars-platform-design` — beregnet til `4199`. Port 4199 lyttede ikke kl. 20:02
- i18n-kopi: `/Users/torbenschmidt/Developer/eduars-platform-i18n` — `package.json` peger på `4177`

## Isolation af designkopi og i18n-kopi

Begge kopier er lokale. De bruger ikke stagingdatabasen og ikke produktion.

| Kontrol | Designkopi | i18n-kopi |
|---|---|---|
| `DATABASE_URL` | `127.0.0.1:5432` / `eduars_dev` | `127.0.0.1:5432` / `eduars_dev` |
| `BETTER_AUTH_URL` | `http://127.0.0.1:4199` | `http://127.0.0.1:4177` |
| `EDUARS_PUBLIC_ORIGIN` | `http://127.0.0.1:4199` | `http://127.0.0.1:4177` |
| Objektlager og mail-outbox | Peg­er på hovedrepoets lokale `.data/` | Samme lokale `.data/` som hovedrepoet |
| `/etc/eduars-staging/app.env` på denne Mac | Findes ikke | Findes ikke |
| Staging-DB `eduars_staging` | Ikke i lokal env | Ikke i lokal env |
| Produktion / `eduars.com` / 3051 | Ikke i lokal env | Ikke i lokal env |

Lokal Postgres på denne Mac har `eduars_dev`. Staging-databasen ligger på evo og er ikke den lokale `eduars_dev`.

Forbehold: designkopien og i18n-kopien deler lokal `eduars_dev` og hovedrepoets lokale objektlager. Det er ikke staging, men kopierne er ikke isoleret fra hinandens lokale data. i18n-kopiens debug-script `scripts/control-i18n-login-debug.mjs` peger på `127.0.0.1:4181`, som ikke lyttede. Scriptet må ikke samles ind og må ikke rettes mod 4188.

## Sammenligning med hovedrepoet

### i18n-kopi

Kilden matcher hovedrepoet. Gæstemigrering, login, lagring, tom konto og 2400/1300 er de samme filer.

Afvigelser:

- `EDUARS_I18N_COVERAGE.md` — kun formulering. Stadig: de/sv/nb er ikke færdige. Må ikke hæve sprogene til færdige
- `scripts/control-i18n-login-debug.mjs` — kun i kopien, peger på 4181, må ikke samles

Der er ingen nye oversættelsesfiler at samle fra i18n-kopien. Hovedrepoets `i18n.ts` matcher den frosne staging.

### Designkopi

Designkopien er ikke længere den gamle kopi uden gæstemigrering. Disse beskyttede filer matcher hovedrepoet:

- login: `src/server/auth.server.ts`
- lagring/workspace: `src/server/workspace.server.ts`, `src/server/db.server.ts`
- gæstemigrering: `GuestMigrateDialog.tsx`, `guest-migrate.ts`, `guest-migrate.server.ts`, `migrations/004_guest_migrate.sql`
- 2400/1300: `NormalPagesTool.tsx`, `normalsider.ts`
- entitlements: `entitlements.server.ts`

Designkopien må stadig ikke lægges oven på hovedrepoet som helhed. `package.json` og `vite.config.ts` skal blive på 4199.

Nye eller ændrede designfiler:

| Fil | Art | Kan samles efter QA? |
|---|---|---|
| `src/styles/classroom.css` | Kun tilføjelser: nye tavlebaggrunde, racer, grupper, pladsplan | Ja, efter manuel flet og visuel kontrol |
| `public/illustrations/eduars-racer.svg` | Ny illustration | Ja |
| `src/components/tools/TypingRaceTool.tsx` | Bane, racer, procent. `wpm()` er urørt | Ja, hvis skriveræs-målingen stadig holder |
| `src/components/tools/BoardTool.tsx` | Baggrunde Eng/Aften/Papir og palette-label | Ja, hvis tom tavle og gem stadig holder |
| `src/components/tools/GroupsTool.tsx` | Gruppenavne, ikke-placerede elever, unik flyt | Kun efter kontrol af gemte hold og stationer |
| `src/components/tools/SeatingTool.tsx` | Tastaturflyt, lærerbord, klik/træk | Kun efter kontrol af at eleven bliver siddende efter flyt og reload |
| `src/components/tools/TimerStudio.tsx` | Stationer henter gemte hold automatisk; næste hold vises | Kun efter kontrol af stationer/grupper og tidstager |
| `src/lib/classroom/storage.ts` | Valgfrit `groupSettings.names` | Kun additivt. Må ikke ændre 2400/1300, tom konto eller gæsteflet |
| `src/lib/classroom/i18n.ts` | Nye nøgler til de nye flader på da/en/de/sv/nb | Kun additivt. Må ikke overskrive eksisterende oversættelser eller sætte `translationComplete()` sand for de/sv/nb |
| `DESIGN_HANDOFF.md` | Designnoter | Kan læses, ikke et runtime-krav |
| `package.json`, `vite.config.ts` | Port 4199 | Nej |

## Konflikter der skal løses før integration

1. **storage.ts** — design tilføjer `names?: string[]`. Flet kun det felt. Bevar `da-2400-chars`, `legacy-1300-letters`, `blankBoard`, Godmorgen-strip og gæsteflet.
2. **i18n.ts** — design tilføjer nøgler. Hovedrepoets sprogfiler er dem, staging kører. Flet nøglerne ind; overskriv ikke eksisterende strenge. de/sv/nb forbliver ufærdige.
3. **TimerStudio.tsx** — design fylder stationer automatisk fra `state.groups`. Det kan være rigtigt, men det ændrer den frosne stationsadfærd. QA af den frosne build skal være færdig først. «Brug grupper» og tidsstempler skal blive.
4. **SeatingTool.tsx** — design ændrer klik: tomt klik vælger bord i stedet for kun at fjerne elev. Flyt opdaterer stadig kun `x`/`y`, så `studentId` kan blive. Det skal efterprøves efter integration, ikke antages.
5. **GroupsTool.tsx** — `uniqueGroups` og ikke-placerede elever må ikke tabe gemte hold eller låse.
6. **Delt lokal database** — kopierne må ikke køre migrationer eller testdata mod staging. Lokal `eduars_dev` er fælles for hovedrepo og kopier.
7. **i18n-debugscript og 4177** — i18n-kopien må ikke starte på 4177, mens hovedrepoet allerede lytter der. Design må ikke samle 4199-porten ind.
8. **Tidligere påstand** — designkopien manglede gæstemigrering. Det gælder ikke den aktuelle kopi: gæstefilerne matcher nu. Helkopi må stadig ikke overskrive hovedrepoet.

## Integrationsplan

Deploy venter på QA.

1. Vent til `docs/EDUARS_CONTROL_TOOLS.md` findes, og værktøjskontrollen har rapporteret `/assets/index-RfwwLIZP.js`.
2. Hvis kontrollen fejler, ret i hovedrepoet uden at hente design oveni de fejlede værktøjer, før årsagen er kendt.
3. Hvis kontrollen er rapporteret, saml i denne rækkefølge, uden at kopiere hele designmappen:
   1. `storage.ts` kun `names`
   2. additive nøgler i `i18n.ts`
   3. `classroom.css` og `eduars-racer.svg`
   4. `TypingRaceTool.tsx`, `BoardTool.tsx`
   5. `GroupsTool.tsx`, `SeatingTool.tsx`, `TimerStudio.tsx` enkeltvis med bevaret gem/reload
4. Saml ikke: design `package.json`, design `vite.config.ts`, i18n debug-script, `.data/`, secrets.
5. Kør `typecheck`, `tests` og `build`.
6. Tag backup af staging-app og database.
7. Deploy kun til `127.0.0.1:4188`. Skriv ny build-id og tid. Frys den nye build. QA skal genteste den nye build.
8. Produktion forbliver urørt.

Indtil trin 1 er sket: ingen integration, ingen deploy, ingen genstart.

## Hvad der er samlet indtil nu

Hovedrepoet matcher stadig den frosne staging-kilde fra 19:56. Design- og i18n-kopier er kun kortlagt.

## Værktøjsrettelser i den kørende kode

Kilde og staging-bundles er sammenholdt. Dette er kodefund, ikke en ny browsergodkendelse.

| Værktøj | Fund i kørende staging-kode |
|---|---|
| Navnehjul | `landingIndex` / `nextWheelRotation`, pil `.edu-wheel-pointer`, gemt `wheelDrawn`, udelad trukne |
| Pladsplan | Elevens `studentId` bliver på bordet, når bordet flyttes; layout gemmes i seating-state |
| Stationer/grupper | Stationer læser `state.groups` og kan hente gemte holdnavne via «brug grupper» |
| Quizrapport | Rapport gemmer unikke elevsvar som `answerCount` i `quizReports` |
| Video | Afspilning kalder `pause()` / `pauseVideo()` ved pausespørgsmål |
| Skriveræs | Ord/min = (rigtige tegn / 5) / minutter; under 400 ms vises 0 |
| Tidstager | Nedtælling, pause og stationer bruger tidsstempler |
| Afstemning | Serveren fjerner elevens tidligere `vote`, så samme elev kun tæller én gang |

## Design, data, login og sprog stadig med på frossen build

| Område | Fund |
|---|---|
| Design | Lilla tavlefarve `#392475`, logo-mark i skal, `classroom-DpdPn3Zc.css` |
| Gæstemigrering | Dialog, `/api/guest-migrate`, migration `004_guest_migrate.sql` |
| Tom konto | «Ingen klasse», «Ingen tavle»; opdigtet Godmorgen-tavle strippes |
| 2400 / 1300 | `da-2400-chars` og `legacy-1300-letters` som to regler |
| Login | `requireEmailVerification: true` |
| Oversættelser | de/sv/nb-pakker og mangelbanner; `translationComplete()` er kun sand for dansk og engelsk |
| Lagring | PostgreSQL-workspace, migrationer 001–004 anvendt |
| Numio | Urørt i denne runde |

## Testkørsel til den frosne candidate

Kørt lokalt 19:56 på den kilde, staging matcher:

- `npm run typecheck`: ok
- `npm test`: 34 tests ok
- `npm run build`: ok, samme build-id som staging

HTTP 200 og udviklertests er ikke uafhængig QA.

## Hvad der mangler

- Uafhængig værktøjskontrol af `/assets/index-RfwwLIZP.js` er ikke rapporteret
- Tysk, svensk og norsk er ikke færdige oversættelser
- Designrundens nye værktøjsoplevelse er ikke integreret
- Entitlement-udløb, flersproces-realtime og fuld modul-for-modul persistens er ikke færdige
- Produktion er ikke bevis

## Hvad der ikke må overskrives

Branding, design i hovedrepoet, login, gæstemigrering, lagring, tom konto, 2400/1300, oversættelser, entitlements og Numio. Designkopien og i18n-kopien må ikke lægges oven på hovedrepoet. Staging må ikke deployes eller genstartes, før værktøjskontrollen er færdig.

## QA skal teste præcis denne build

Åbn `http://127.0.0.1:4188/` og kræv `/assets/index-RfwwLIZP.js` før og efter hvert scenarie.

**QA skal teste præcis `/assets/index-RfwwLIZP.js`. Release godkendes ikke. Deploy venter på QA.**
