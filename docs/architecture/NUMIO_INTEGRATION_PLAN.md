# Plan for dyb Numio-integration i Eduars

**Status:** Planlægningsdokument. Intet af det foreslåede er implementeret.
**Dato:** 28. december 2026 (CET)
**Spor:** Spor 4 — Eduars Realtime & Numio Agent ([TRACK_04_REALTIME_NUMIO_AGENT.md](../organization/TRACK_04_REALTIME_NUMIO_AGENT.md))
**Missionsgrundlag:** Ejerens originale fase 2-mission, [PHASE_2_MISSION_ORIGINAL.md](../organization/PHASE_2_MISSION_ORIGINAL.md), sektion 11 (Numio-integration), 13 (genoptag uafsluttede missioner, bl.a. entitlement-system og deling af undervisningsmaterialer) og 19 (produktionsbeskyttelse).
**Kodegrundlag:**
- `eduars-platform`, branch `develop` @ `b5ab45c`
- `NorthstarApS/numio`, `main`/`develop` @ `f3de244` (samme commit på begge)

Alle udsagn om "findes i dag" er læst i disse to commits. Alt under "Foreslået" er forslag, som kræver beslutning og implementering i isolerede miljøer.

---

## 1. Mål

Numio skal ikke blot være en indlejret ekstern applikation (sektion 11). Planen dækker de ti punkter i missionen:

1. Fælles Eduars-login
2. Fælles brugeridentitet
3. Gemte matematikdokumenter
4. Åbning fra Teacher Studio
5. Integration i Eduars Board
6. Integration i undervisningsforløb
7. Deling med elever
8. Genåbning af gemt arbejde
9. Fælles entitlement-arkitektur
10. Numio Arcade som del af Eduars' undervisningsunivers

og kravet: **Bevar Numios egen identitet og standalone-funktionalitet.**

---

## 2. Hvad der findes i dag

### 2.1 Numio (`NorthstarApS/numio` @ `f3de244`)

| Område | Observation | Kilde |
|---|---|---|
| App-type | Statisk tavle: `board/index.html`, `board/engine.js`, `board/i18n.js`. Ingen konti, ingen backend for selve tavlen. | `docs/ARCHITECTURE.md` |
| Autolagring | Tavlen gemmes i `localStorage` under nøglen `mathetavle-v1` (debounced 900 ms) med `{ objs, S, geo, comp, lin, fns, fshow, fstep, fnReady, calc, solD, solSk }`. | `board/index.html` ca. linje 890–901 |
| Lokale "Tafelbilder" | Eksporterede tavler huskes lokalt i `mathetavle-bilder` (maks. 8, kun hvis JSON ≤ 350.000 tegn, med miniature). | `board/index.html` ca. linje 3836–3846 |
| Filformat `.tafel` | JSON. Eksport via `window.MT.getState()`; åbning via `window.MT.open(json)`, som først renses af `tafelClean()` (kræver `objs`-array, maks. 20.000 objekter, billeder kun som `data:image/(png\|jpeg\|gif\|webp);base64`). Åbning erstatter den nuværende tavl og spørger først, hvis tavlen ikke er tom (`openAsk`). | `board/engine.js` `tafelClean`; `board/index.html` `window.MT`, `applyTafel`, `askOpen` |
| Browser-API | `window.MT = { getState, isEmpty, hasImage, addImage, open }` plus `saveFile`, `thumb`, `selectImage`. Ingen `postMessage`-lytter, ingen `window.parent`-brug. | `board/index.html` |
| Sprog | `mathetavle-lang` i `localStorage`; da, de, en. | `board/i18n.js`, `docs/ARCHITECTURE.md` |
| Identitet/login | Ingen. Privatlivsteksten i Eduars siger: "Es wird kein Numio-Konto angelegt." | `src/lib/copy.ts` (de, privatliv) |
| Indlejring | Ingen CSP, `frame-ancestors` eller `X-Frame-Options` i Numio-koden eller serveren. | grep i `board/`, `server/` |
| Arcade | `board/game.html` + `game-app.js` + `games/*`; åbnes fra tavlens værktøjslinje via `<a id="gameMode" href="game.html">`. Tilstande: alene (solo/local), versus, klasse. | `board/index.html` linje 250, `board/game-app.js` |
| Arcade-server | `server/game-server.mjs`: statisk server for `board/`, `POST /api/sessions`, `GET /api/sessions/:code`, `POST /api/teacher` (kræver `teacherToken`), WebSocket `/ws`. Sessioner i hukommelsen; kode udløber efter 2 timer, afsluttede efter 4 timer. Lytter på `127.0.0.1:5180` som standard. | `server/game-server.mjs`, `docs/ARCHITECTURE.md` |
| Arcade-data | Kaldenavn (≤ 18 tegn), midlertidigt spiller-id, genforbindelsestoken, svar og point. Ingen elevkonti. Lærer-token i `sessionStorage` (`numio-game-teacher`), genforbindelse i `localStorage` (`numio-game-reconnect`). | `docs/GDPR.md`, `board/game-app.js` |
| Arcade-status | Staging på `127.0.0.1:5180`; produktion `https://eduars.com/numio/` ikke ændret; `/numio/game.html/` svarede 404 i produktion. Flere punkter er "ikke godkendt som færdigt". | `docs/ARCADE-STATUS.md` |
| Eduars-forberedelse | `docs/EDUARS-PREP.md` er kun en upubliceret præsentationstekst for Game Mode (da/en/de). `docs/MISSION-02.md` er arbejdsspor for Arcade. Ingen af dem beskriver login, dokumenter eller datadeling. | `docs/` |
| Tests | 7 testfiler (`parabola`, `engine`, `games`, `number-grid`, `rocket-rush`, `security`, `load-30`). Freeze-register: QA `UNVERIFIED`. | `package.json`, `docs/FREEZE_REGISTER.md` |

### 2.2 Eduars (`eduars-platform`, `develop` @ `b5ab45c`)

| Område | Observation | Kilde |
|---|---|---|
| Numio-kopi | `public/numio/` er en kopi af Numios `board/`. Alle filer er byte-identiske undtagen `index.html` og `i18n.js`: Eduars-kopien **mangler** knappen `gameMode` ("Spil") og dens oversættelser. Arcade-filerne (`game.html`, `game-app.js`, `games/*`) findes i kopien. | `diff` mellem `public/numio/` og `numio/board/` |
| Arcade-backend i Eduars | Ingen. Der findes ingen `/api/sessions`, `/api/teacher` eller `/ws` i Eduars' routes. Klasse-tilstand i Arcade kan derfor ikke forventes at virke under Eduars' server; ikke testet i denne plan. | grep i `src/`, `vite.config.ts` |
| Indgange | Hub-kort "Numio" linker til `/numio/` (`kind: "external"`); link "Numio Arcade" til `/numio/game.html` nederst i biblioteket; `/klasse/numio` giver 404, fordi eksterne værktøjer afvises. Marketing-sider `/{locale}/numio/...`. | `ToolHub.tsx`, `registry.ts`, `routes/$locale/klasse/$tool.tsx`, `site.ts` |
| Eduars Board | Numio kan lægges som widget (`type: "numio"`) og åbnes som overlay. Begge renderer `<iframe src="/numio/">` uden parametre, uden `sandbox` og uden kommunikation med Numio. Widgetten har et `data`-felt, men det bruges ikke til Numio. | `BoardTool.tsx` linje 480 og 805, `storage.ts` `BoardWidget` |
| Delt lokal tilstand | Fordi alle Numio-iframes og `/numio/` har samme origin og bruger samme `mathetavle-v1`, deler de samme lokale tavl. (Følger af same-origin `localStorage`; ikke browser-testet her.) | `board/index.html` |
| Undervisningsforløb | `LessonStep = { id, toolId, title, minutes }`; `numio` kan vælges som trin (`LESSON_TOOLS`). Under live-undervisning vises et trin ≠ `tavle` som overlay på `BoardTool`, så et Numio-trin åbner Numio-overlayet. Der er intet felt til at knytte et bestemt dokument til trinnet. | `storage.ts`, `registry.ts`, `LessonFlowTool.tsx` |
| `numio_configs` | Tabel `numio_configs (workspace_id PK, payload jsonb, updated_at)`. `projectState()` skriver `state.numio` hertil ved hver gemning. Ingen kode læser tabellen. `state.numio` er `Record<string, unknown>`, starter som `{}`, og ingen UI skriver til det. Gæstemigrering kopierer `guest.numio`, hvis det ikke er tomt. | `migrations/001_platform.sql`, `workspace.server.ts` linje 194–197, `storage.ts`, `guest-migrate.ts` linje 524 |
| Login/session | better-auth (e-mail/adgangskode med e-mailbekræftelse, magic link), session 14 dage. `requireUser()` giver bruger + personligt workspace. `/api/workspace` kræver login. | `auth.server.ts`, `session.server.ts`, `routes/api/workspace.ts` |
| Datamodel | `workspace_snapshots.state` (JSONB, revision, `FOR UPDATE`) er autoritativ. Migrationsstrategien foreslår senere domæneopdelte snapshots (bl.a. `tools_state` med `numio`) og normaliserede entiteter for delte materialer og elevresultater (bl.a. Numio Arcade-resultater). | `docs/architecture/DATA_MODEL_MIGRATION_STRATEGY.md` |
| Entitlements | `entitlements` (subject `user`/`organization`; kilder `free`, `plus`, `school`, `institution`, `skoleabc_access`, `campaign`, `manual`). `entitlementsFor()` læser kun `subject_type = 'user'`. Capabilities: `classroom.tools`, `classes.create`, `live.sessions`, `storage.bytes`, `history.days`, `product.skoleabc`. Ingen Numio-capability. `expiredKeepsData: true`. | `entitlements.server.ts`, `001_platform.sql` |
| Deling | `shared_resources` (organisation, ejer, titel, kind, payload) med `shareResource()`/`listShared()` for medlemmer. Ingen Numio-kind. | `migrations/002_org_share.sql`, `org.server.ts` |
| Objekter | `objects.server.ts` (`putObject`/`getObject`/`deleteObject`, filsystem) og tabellen `assets` findes; ingen brug i `src/server` eller `src/routes` fundet. | grep |
| Live-rum | `RoomKind = "quiz" \| "wall" \| "typing" \| "video" \| "lesson" \| "poll" \| "cloud" \| "exit"`. Elever deltager med kode og navn uden konto. Ingen Numio-rumtype. | `rooms.ts`, `routes/api/live/join.ts` |
| Sikkerhedsheaders | Ingen CSP/`frame-ancestors`/`X-Frame-Options` fundet i Eduars' `src` eller `vite.config.ts`. (Reverse proxy foran produktion er ikke undersøgt.) | grep |
| Modenhed | `numio_integration`: "UNVERIFIED … Integrationsplan og fælles session/opgavedeling ikke implementeret." | `docs/maturity/PRODUCT_MATURITY_REGISTER.md` |

### 2.3 Konklusion om udgangspunktet

- Numio er i dag indlejret, men ikke integreret: Eduars viser Numio, men kan hverken læse, gemme eller åbne et bestemt Numio-indhold.
- Numio har allerede et rent dokumentformat (`.tafel`) og et lille, renset API (`window.MT`), som kan bruges som grundlag uden at ændre tavlens funktion.
- Der findes ingen fælles identitet, fordi Numio ikke har konti. "Fælles login" betyder derfor, at Eduars' login bliver ejer af gemte Numio-dokumenter, ikke at Numio får sit eget login.

---

## 3. Arkitekturprincipper

1. **Same-origin først.** Numio serveres i dag under samme origin som Eduars (`/numio/`). Så længe det gælder, kan Eduars og en indlejret Numio kommunikere med `postMessage` med præcis origin-kontrol og uden tokens i URL'er. `docs/ARCHITECTURE.md` i Numio nævner `numio.eduars.com` som "ikke i denne staging"; flyttes Numio til et andet origin, skal broen genvurderes (se risici).
2. **Eduars ejer gemte dokumenter; Numio ejer formatet.** Et gemt matematikdokument er et `.tafel`-dokument. Validering skal følge `tafelClean()`-reglerne.
3. **Standalone må ikke ændre adfærd.** `/numio/` åbnet direkte skal fortsat gemme lokalt i `mathetavle-v1`, eksportere/åbne `.tafel` og virke uden login. Integrationsfunktioner må kun aktiveres, når Numio er indlejret af Eduars eller eksplicit åbnet fra Eduars.
4. **Ingen ny kilde til datatab.** Dokumenter gemmes med egen revision og konfliktsvar, ikke ved at overskrive. Lærerens arbejde må aldrig gå tabt (sektion 7).
5. **Gradvis datamodel.** Følg `DATA_MODEL_MIGRATION_STRATEGY.md`: kun additive migrationer, ingen destruktive ændringer, `workspace_snapshots.state` forbliver autoritativ for resten af workspace.
6. **Elever uden konti.** Deling med elever bygger på eksisterende live-rum med kode og kaldenavn, ikke på elevkonti.
7. **Numio-produktion røres ikke** (sektion 19). Ændringer i `NorthstarApS/numio` sker på branches og kræver ejerens GO før release.

---

## 4. Foreslået dokumentbro (grundlag for flere etaper)

**Foreslået**, ikke implementeret.

- **Numio (`board/index.html`):** en lille bro, der kun aktiveres når `window.parent !== window` (indlejret) eller når en eksplicit parameter fra Eduars er sat. Broen:
  - svarer på `{ type: "numio:get-document", requestId }` med `{ type: "numio:document", requestId, json: MT.getState() }`;
  - modtager `{ type: "numio:load-document", requestId, json }` og kalder `MT.open(json)` (som allerede renser via `tafelClean`), men respekterer Numios egen "erstatter nuværende tavl"-dialog, medmindre målet er tomt;
  - sender `{ type: "numio:changed" }` efter ændringer (debounced), så Eduars kan tilbyde "Gem";
  - accepterer kun beskeder med `event.origin === location.origin` og `event.source === window.parent`;
  - sender aldrig Eduars-data og læser ikke Eduars' `localStorage`.
- **Eduars:** en `NumioFrame`-komponent, der erstatter de to rå `<iframe src="/numio/">` i `BoardTool.tsx` og bruges af en ny dokumentvisning. Den sender/modtager kun til/fra sin egen iframe.
- **Dokument-id i URL:** fx `/numio/?eduarsDoc=<id>` eller `/numio/?embed=eduars`. Parameteren må ikke indeholde tokens eller persondata.
- **Lokal isolation:** når Numio er åbnet som et bestemt Eduars-dokument, bør den ikke overskrive den standalone lokale tavl `mathetavle-v1`. Det kræver en ændring i Numio (fx separat nøgle eller ingen autolagring i dokumenttilstand) og skal besluttes sammen med Numio-sporet.

---

## 5. Etaper

Rækkefølgen følger afhængigheder. Hver etape skal udvikles i isoleret worktree og database og verificeres af Spor 6, før den regnes som færdig.

### Etape 0 — Afklaringer og kontrakt (ingen produktændring)

- **Omfang:** Fastlæg dokumentkontrakten (beskedtyper, `requestId`, fejl), beslut lokal isolation (afsnit 4), beslut hvor dokumenter gemmes (ny tabel vs. objektlager), og afklar kildeafvigelsen: Eduars' `public/numio/index.html`/`i18n.js` mangler Arcade-knappen, som findes i `numio`-repoet. Beslut hvilken kopi der er kilde, og hvordan kopien synkroniseres fremover.
- **Filer:** Ingen kodeændring. Evt. kontraktdokument i `docs/architecture/`.
- **Dataejerskab:** Uændret.
- **Risici:** Hvis de to Numio-kopier driver fra hinanden, kan integrationen virke i det ene repo og ikke i det andet.
- **Accepttests:** Kontrakten er skrevet og godkendt af Director; kildeafvigelsen er registreret som beslutning.
- **Afhængigheder:** Director; Numio-ejerskab.

### Etape 1 — Gemte matematikdokumenter og genåbning (anbefalet første snit, se afsnit 6)

- **Omfang:** En logget ind lærer kan gemme den aktuelle Numio-tavl som navngivet dokument i Eduars, se sine dokumenter og genåbne et dokument i Numio. Standalone `/numio/` er uændret.
- **Eduars — filer/API (foreslået):**
  - Ny additiv migration, fx `migrations/007_numio_documents.sql`: `numio_documents (id, workspace_id → workspaces, title, format_version, payload jsonb eller object_key, thumb, revision, byte_size, created_at, updated_at, deleted_at)` + `.down.sql`.
  - Nye routes `src/routes/api/numio/documents.ts` (liste, opret) og `src/routes/api/numio/documents/$id.ts` (læs, opdater med revision, blød sletning). Alle kræver `requireUser()` og filtrerer på brugerens `workspace_id`.
  - Servervalidering af `.tafel` efter `tafelClean()`-reglerne og en størrelsesgrænse (skal fastsættes; billeder ligger som data-URL i dokumentet).
  - `NumioFrame`-komponent og en dokumentliste i Teacher Studio (se etape 2).
- **Numio — filer (foreslået):** `board/index.html` (broen fra afsnit 4). Derefter synkronisering til `public/numio/` efter beslutningen i etape 0.
- **Dataejerskab:** Eduars ejer dokumentrækkerne (pr. workspace). Numio ejer formatet. `numio_configs` ændres ikke og bruges ikke til dokumenter.
- **Sikkerhed/privatliv:**
  - Adgang på tværs af konti: alle forespørgsler skal være bundet til sessionens workspace; test med to lærerkonti.
  - Dokumenter kan indeholde fotos (fx af elevopgaver). De er lærerens data og må ikke deles uden aktiv handling.
  - CSRF: skrivende endpoints skal beskyttes mod kald fra andre origins (fx origin-kontrol); eksisterende CSRF-håndtering i Eduars er ikke gennemgået i denne plan.
  - `postMessage`: præcis origin og `source`-kontrol i begge retninger.
- **Accepttests:**
  1. Logget ind lærer gemmer en tavl med geometri, graf og billede; dokumentet vises i listen efter genindlæsning, browsergenstart og servergenstart i isoleret miljø.
  2. Genåbning giver samme indhold (sammenlign `objs` og `fns`).
  3. Lærer B kan ikke læse, ændre eller slette lærer A's dokument (afvises, og svaret afslører ikke om dokumentet findes).
  4. Gæst uden login får 401 fra dokument-API'et; `/numio/` virker fortsat uden login.
  5. To faner gemmer samme dokument: den anden får konfliktsvar, og ingen version går tabt.
  6. Ugyldigt eller for stort dokument afvises uden at ændre gemt indhold.
  7. Standalone `/numio/`: lokal `mathetavle-v1`, `.tafel`-eksport og -åbning virker som før; Numios eksisterende tests består.
- **Afhængigheder:** Etape 0. Spor 1 (migration, API, adgangskontrol).

### Etape 2 — Åbning fra Teacher Studio

- **Omfang:** Teacher Studio får en "Numio-dokumenter"-visning: liste med miniaturer, "Ny Numio-tavl", "Åbn", "Omdøb", "Dupliker", "Slet" (blød). Åbning sker i Eduars med Numio indlejret, med tydelig vej tilbage til Studio.
- **Eduars — filer/API:** dokument-API fra etape 1; ny visning (fx under `src/routes/$locale/klasse/`), link fra `TeacherDashboard.tsx` og biblioteket (`ToolHub.tsx`). Hub-kortet "Numio" skal fortsat kunne åbne standalone `/numio/`.
- **Numio:** ingen yderligere ændring ud over broen.
- **Dataejerskab:** Eduars.
- **Sikkerhed/privatliv:** Miniaturer er billeder af tavlen og følger samme adgangskontrol som dokumentet. I præsentationstilstand må private dokumentlister ikke vises for klassen (sektion 14).
- **Accepttests:** Lærer opretter, åbner, omdøber, duplikerer og sletter dokumenter fra Studio; slettet dokument kan gendannes eller er tydeligt markeret; standalone-linket til `/numio/` findes stadig; UI findes på alle fem sprog (Spor 5).
- **Afhængigheder:** Etape 1. Spor 2 (design), Spor 5 (tekster).

### Etape 3 — Fælles login og fælles brugeridentitet

- **Omfang:** Når Numio er åbnet fra Eduars, ved Numio, om læreren er logget ind, og viser "Gem i Eduars"/"Gemt" i stedet for kun lokal eksport. Der oprettes ingen Numio-konto. Standalone Numio forbliver uden login.
- **Eduars — filer/API:** login-status findes i dag via server-funktionen `getPlatformSession` i `src/lib/platform-api.ts` (bygger på `currentSession()`); foreslået lille endpoint, der kun returnerer `{ loggedIn, displayName }` til den indlejrede visning, eller at Eduars-værten sender login-status via `postMessage`. Ingen tokens til Numio.
- **Numio — filer:** `board/index.html` (visning af gem-status i dokumenttilstand).
- **Dataejerskab:** Identitet ejes af Eduars (better-auth `user`). Numio gemmer ingen identitet.
- **Sikkerhed/privatliv:**
  - Same-origin: Eduars' sessionscookie sendes automatisk med til `/numio/`. Numio må ikke bruge den til andet end at spørge Eduars' API.
  - Cross-origin (hvis Numio senere flyttes til fx `numio.eduars.com`): cookies deles ikke uden `Domain`-opsætning, og tredjepartscookies er upålidelige. Så kræves en eksplicit, kortlivet udveksling; det er ikke nødvendigt i dag.
  - Fælles enheder (lærerværelse, klassetavle): efter logout må gemte dokumenter ikke kunne åbnes, og lokal Numio-tavl på enheden skal håndteres bevidst.
- **Accepttests:** Logget ind: gem-funktion vises. Logget ud: ingen gem-funktion, lokal brug virker. Logout i én fane: dokument-API svarer 401, og åbne dokumenter kan ikke gemmes. Ingen e-mail eller bruger-id sendes til Numio-koden ud over det nødvendige visningsnavn.
- **Afhængigheder:** Etape 1. Spor 1 (sessioner).

### Etape 4 — Integration i Eduars Board

- **Omfang:** En Numio-widget eller et Numio-overlay på Eduars Board kan knyttes til et bestemt gemt dokument. Flere Numio-widgets på samme tavl kan vise forskellige dokumenter. Ændringer i widgetten kan gemmes tilbage til dokumentet.
- **Eduars — filer/API:** `BoardTool.tsx` (de to iframes, linje 480 og 805), `storage.ts` (`BoardWidget.data` får fx `{ numioDocumentId }`), dokument-API. Reference i widget gemmes i workspace-snapshot som i dag.
- **Numio:** lokal isolation fra afsnit 4 er en forudsætning, ellers deler alle widgets `mathetavle-v1`.
- **Dataejerskab:** Boardet ejer kun referencen; dokumentet ejes af dokumentlageret.
- **Sikkerhed/privatliv:** Slettet dokument skal give en forståelig besked i widgetten, ikke en tom tavl. Præsentationsvisning (`PresentationView` bruger `BoardTool presentation`) må vise dokumentet, men ikke dokumentlisten.
- **Accepttests:** To Numio-widgets med hvert sit dokument viser forskelligt indhold efter genindlæsning; standalone `/numio/` påvirkes ikke af widgets; slettet dokument håndteres pænt; eksisterende tavler uden reference virker som i dag.
- **Afhængigheder:** Etape 1–3. Spor 3 (Board, drag & drop).

### Etape 5 — Integration i undervisningsforløb

- **Omfang:** Et Numio-trin i en lektion kan pege på et bestemt dokument, som åbnes automatisk, når trinnet starter.
- **Eduars — filer/API:** `storage.ts` (`LessonStep` udvides additivt, fx `resourceRef?: { kind: "numio"; documentId: string }`), `LessonFlowTool.tsx` (valg af dokument ved Numio-trin; overlay ved live-trin), `LessonLive.tsx` (ingen ændring nødvendig for lærerens visning).
- **Numio:** broen.
- **Dataejerskab:** Lektionen ejer referencen; dokumentet ejes af dokumentlageret.
- **Sikkerhed/privatliv:** Kopiering/duplikering af lektioner skal bevare eller bevidst kopiere referencen. Gæstemigrering skal bevare referencer.
- **Accepttests:** Lektion med Numio-trin og dokument åbner det rigtige dokument ved start og efter genoptagelse; gamle lektioner med Numio-trin uden reference virker som i dag; acceptscripts, der bruger Numio-trin (`scripts/acceptance-a-k.mjs`), består fortsat.
- **Afhængigheder:** Etape 4. Spor 3.

### Etape 6 — Deling med elever

- **Omfang:** Læreren kan dele et Numio-dokument med elever i et live-rum. To niveauer, der besluttes hver for sig:
  1. **Vis:** elever ser dokumentet (skrivebeskyttet) på deres enhed.
  2. **Arbejdskopi:** eleven får en kopi at arbejde i; lærerens original ændres ikke. Indsamling af elevkopier er et senere skridt.
- **Eduars — filer/API:** live-rum (`live.server.ts`, `routes/api/live/*`, `StudentJoin.tsx`); rummets `payload` kan bære en dokumentreference eller et snapshot. Elevadgang til dokumentindhold skal gå gennem rummet (kode + deltagelse), ikke gennem lærerens dokument-API. Eventuel ny rumtype kræver udvidelse af `RoomKind`.
- **Numio:** skrivebeskyttet visning eller kopi i elevens browser; ingen login.
- **Dataejerskab:** Læreren ejer originalen. Elevkopier er elevdata og skal have kort opbevaring og tydelig sletning.
- **Sikkerhed/privatliv:**
  - Elever må kun få det delte dokument, ikke lærerens andre dokumenter eller workspace.
  - Elevnavne: brug kaldenavn som i dag.
  - Delte dokumenter med fotos kan indeholde personhenførbart indhold; læreren skal dele aktivt.
  - Belastning: dokumenter med billeder kan være store; skal indgå i realtime-belastningstesten (sektion 11).
- **Accepttests:** Elev med gyldig kode ser det delte dokument; elev uden/med forkert kode får intet; elev kan ikke hente andre dokumenter via API; lærerens original er uændret efter elevarbejde; rum lukket = adgang ophørt.
- **Afhængigheder:** Etape 1, realtime-belastningstest, Student Mode (Spor 2/4).

### Etape 7 — Deling mellem lærere (institution)

- **Omfang:** En lærer kan dele et Numio-dokument med sin organisation via eksisterende `shared_resources`.
- **Eduars:** `org.server.ts` (`shareResource`, `listShared`), `shared_resources.kind = "numio"`, payload med dokumentreference eller kopi.
- **Dataejerskab:** Ejeren beholder originalen; modtagere åbner en kopi eller en skrivebeskyttet visning (besluttes).
- **Sikkerhed/privatliv:** Kun medlemmer af organisationen; fjernet medlem mister adgang.
- **Accepttests:** Medlem kan se delt dokument; ikke-medlem kan ikke; ejerens original påvirkes ikke af modtagerens kopi.
- **Afhængigheder:** Etape 1; institutionsadministration (sektion 13).

### Etape 8 — Fælles entitlement-arkitektur

- **Omfang:** Numio-funktioner (fx antal gemte dokumenter, lagerplads, Arcade-klasse) styres af Eduars' entitlements, hvis ejeren beslutter, at noget skal være begrænset. I dag er der ingen Numio-capability, og Numio er frit tilgængeligt uden login.
- **Eduars:** `entitlements.server.ts` (nye capabilities kun hvis besluttet), `storage.bytes` kan bruges til dokumentlager. Organisations-entitlements (`subject_type = 'organization'`) læses ikke af `entitlementsFor()` i dag.
- **Numio:** ingen egen licenslogik.
- **Dataejerskab:** Eduars.
- **Sikkerhed/privatliv:** `expiredKeepsData: true` skal gælde: udløbet adgang må ikke slette gemte Numio-dokumenter. Standalone Numio må ikke blive låst af Eduars-entitlements.
- **Accepttests:** Udløbet adgang bevarer dokumenter og tillader eksport; standalone `/numio/` påvirkes ikke; grænser håndhæves kun serverside.
- **Afhængigheder:** Etape 1; Spor 1; ejerbeslutning om prismodel. Betalingssystemer ændres ikke (sektion 19).

### Etape 9 — Numio Arcade som del af Eduars' undervisningsunivers

- **Omfang:** Arcade kan findes og startes fra Eduars (hub, Board, lektionstrin), og senere kan Arcade-resultater gemmes til læreren. Arcade beholder sin lilla identitet.
- **Status i dag:** Arcade-filerne ligger i `public/numio/`, og biblioteket linker til `/numio/game.html`, men Eduars-kopien af tavlen mangler "Spil"-knappen, og Eduars har ingen Arcade-server (`/api/sessions`, `/api/teacher`, `/ws`). Backlog: "Numio Arcade synlig fra hub uden at flytte Arcade".
- **Eduars — filer/API (foreslået):** beslut om Arcade-serveren skal køre som separat tjeneste bag Eduars eller integreres; lektionstrin kan pege på et Arcade-spil; resultater kan senere gemmes i `results`/`live_session_events` jf. migrationsstrategien fase C.
- **Numio:** `server/game-server.mjs`, `board/game-app.js`; Arcade er ikke godkendt som færdigt (`docs/ARCADE-STATUS.md`).
- **Dataejerskab:** Klassesessioner er midlertidige (hukommelse, udløb 2/4 timer). Gemte resultater ejes af lærerens workspace.
- **Sikkerhed/privatliv:** Kaldenavne kan identificere elever; ingen elevkonti. Lærer-token må ikke nå elever (`tests/security.test.mjs`). WebSocket-drift bag proxy skal afklares.
- **Accepttests:** Arcade kan startes fra Eduars; klasse-tilstand virker med 30 deltagere i isoleret miljø (Numios `load-30`); standalone Arcade på Numios egen staging virker uændret; ingen ændring i produktion.
- **Afhængigheder:** Etape 0 (kildeafvigelse), realtime-belastningstest, Arcade-færdiggørelse i Numio.

### Etape 10 — Bevaring af Numios identitet og standalone-brug (gennemgående)

- **Omfang:** Gælder alle etaper. Numio beholder navn, mærke, farve (`--accent:#5546D9`), sprog (da/de/en i selve appen), URL `/numio/` og lokal lagring.
- **Accepttests (regression ved hver etape):**
  - `/numio/` åbnet direkte virker uden login og gemmer lokalt i `mathetavle-v1`.
  - `.tafel`-eksport og -åbning virker.
  - `/numio/game.html` virker som før på Numios staging.
  - Marketing-URL'er `/{locale}/numio/...` er uændrede.
  - Numios egne tests består.
- **Afhængigheder:** Spor 6 (uafhængig QA).

---

## 6. Anbefalet første snit

**Etape 1: gem og genåbn ét Numio-dokument for en logget ind lærer**, bygget på dokumentbroen fra afsnit 4 og med en minimal liste i Teacher Studio (starten af etape 2).

Begrundelse:
- Det løser kernen i "ikke blot en indlejret ekstern applikation": Eduars kan læse og genskabe Numio-indhold.
- Det bruger det eksisterende `.tafel`-format og `window.MT`, så Numios tavl ikke skal omskrives.
- Det kræver kun additive ændringer i Eduars og en lille, valgfri bro i Numio, som ikke ændrer standalone-adfærd.
- Board, lektioner og deling bygger alle på, at et dokument kan gemmes og genåbnes via et id.

Leverancer i snittet:
1. Kontrakt for broen (etape 0) og beslutning om lokal isolation og kildesynkronisering.
2. Additiv migration for `numio_documents` med down-migration.
3. Dokument-API med workspace-binding, revision og validering.
4. Bro i Numio (branch i `numio`, ikke produktion) og `NumioFrame` i Eduars.
5. Minimal dokumentliste med "Gem" og "Åbn".
6. Tests: accepttests fra etape 1 plus standalone-regression fra etape 10.

---

## 7. Samlet risiko-oversigt

| Risiko | Beskrivelse | Håndtering |
|---|---|---|
| Elevdata | Numio-dokumenter kan indeholde fotos; elevkopier og Arcade-kaldenavne kan være personhenførbare. | Kun aktiv deling, kort opbevaring af elevkopier, kaldenavne, ingen elevkonti. |
| Cross-origin auth | I dag same-origin. Ved andet origin deles cookies ikke automatisk. | Behold same-origin; ingen tokens i URL; genvurder broen ved origin-skift. |
| CSP / frame-ancestors | Ingen CSP fundet i Eduars eller Numio. En senere CSP kan blokere indlejring eller `postMessage`-flow. | Hvis CSP indføres: `frame-ancestors 'self'` for `/numio/`, og test af alle iframes. |
| Same-origin iframe uden sandbox | Indlejret Numio kan læse Eduars' `localStorage` (fx `eduars.classroom.v1` med klassenavne og elevnavne). Numio er førstepartskode, men begge apps indlæser skrifttyper fra Google Fonts. | Bevar Numio som førstepart; ingen fremmed kode i `/numio/`; vurder CSP for scripts. |
| Delt lokal tavl | Alle Numio-iframes deler `mathetavle-v1`. | Lokal isolation i dokumenttilstand (afsnit 4). |
| Dokumentstørrelse | Billeder ligger som data-URL i `.tafel`. | Størrelsesgrænse, evt. objektlager (`objects.server.ts`/`assets` findes, men bruges ikke i dag). |
| Kildeafvigelse | `public/numio/` mangler Arcade-knappen fra `numio`-repoet. | Beslut kilde og synkronisering i etape 0. |
| Datatab ved konflikt | Samtidige gemninger fra flere faner/enheder. | Egen revision pr. dokument, konfliktsvar, ingen tavs overskrivning. |
| Produktion | Numio-produktion og Eduars-produktion må ikke ændres. | Kun branches og isolerede miljøer; release kræver ejerens GO. |

---

## 8. Åbne beslutninger

1. Hvilken Numio-kopi er kilden: `NorthstarApS/numio` eller `public/numio/` i Eduars, og hvordan synkroniseres de?
2. Skal dokumenter gemmes som JSONB eller i objektlageret?
3. Må Numio i dokumenttilstand lade være med at skrive til `mathetavle-v1`?
4. Skal elever kunne arbejde i en kopi, eller kun se?
5. Skal nogen Numio-funktion begrænses af entitlements?
6. Hvordan skal Arcade-serveren drives i Eduars?

---

## 9. Afhængigheder mellem spor

- **Spor 1:** migrationer, dokument-API, sessioner, entitlements, adgangskontrol.
- **Spor 2:** Teacher Studio-visning, Board-widget, Student Mode.
- **Spor 3:** Board og undervisningsforløb.
- **Spor 5:** tekster på da, en, de, sv, nb.
- **Spor 6:** uafhængig QA af hver etape og af standalone-regression.
