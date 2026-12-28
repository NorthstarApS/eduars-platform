# Eduars — Uafhængig QA- og Kontrolrapport for RC1

**Dato:** 28. december 2026 (Europe/Copenhagen, CET / UTC+1)  
**Rolle:** Uafhængig QA- & Kontrolagent (kun test — ingen kodeændringer)  
**Releasekandidat:** `release/2026-12-28-rc1`  
**Commit-ID:** `99f3f5275cfe70586c4bdb35bf86339e4dc778dd` (`99f3f52`)  
**Forventet RC1 `.output` build-hash (SHA-256, 239 filer):** `6b41477c52a5fa119e897259f44042a8292d113ebab5ec58fa633fad87982362`  
**Uafhængigt QA-build `.output` build-hash (SHA-256, 239 filer, `NODE_ENV=production`):** `f05b2629f14a144d95923a3b46df778c4b59f60d9d4ab2b5f6460ca3f34ee36c`  
- **Forklaring på build-hash-forskel:** 235 af 239 filer — inkl. hele klient-bundlet og klient-entry `/assets/index-D64Y5w7K.js` (`64c114b2259a226243bc7c6e74f98dbfcf38342359313f9f074d69de278d85ee`) — er **bit-for-bit identiske** med RC1. De 4 afvigende filer skyldes udelukkende Nitro-buildtidsstempler (`nitro.json` `date`, asset-`mtime` i `server/index.mjs`) samt TanStack Start manifest-filnavn (`_tanstack-start-manifest_v-*.mjs` og reference i `server/_ssr/ssr.mjs`).  
**Testmiljø:** Isoleret QA-instans bygget rent fra `99f3f52` på `evo` (`10.0.0.10`), bundet til `http://127.0.0.1:4291`, separat PostgreSQL-database `eduars_qa_indep_rc1` (migrationer `001`–`006` + Better Auth), `NODE_ENV=production`, `EDUARS_MAIL_TRANSPORT=local`. RC1 (`127.0.0.1:4288`, `eduars_rc1`), frosset staging (`127.0.0.1:4188`, `eduars_staging`), produktion og `~/Developer` er urørte.  
**Godkendelsesstatus:** **IKKE GODKENDT TIL RELEASE (`REJECTED_FOR_RELEASE — FIXES REQUIRED`)** *(uafhængig QA godkender ikke release; 5 konkrete fejl/afvigelser fundet)*

---

## 1. Resumé af fundne fejl og afvigelser

1. **[FAIL — Funktionel fejl] Tavle-widget-favoritter virker ikke i UI og overlever ikke browserrydning (`BoardTool.tsx`):**  
   `toggleFav()` (`src/components/tools/BoardTool.tsx:175-181`) skriver korrekt til `state.boardWidgetFavs` (og gemmes i PostgreSQL: `boardWidgetFavs: ["heading"]`), men `favs`-staten (`BoardTool.tsx:103, 132-135`) læser fortsat kun fra `localStorage` (`eduars.board.widgetFavs`) og opdateres aldrig fra `state.boardWidgetFavs`. Resultat: stjernen viser `aria-pressed="false"` straks efter klik, og `Favoritter`-fanen viser **0 widgets** både før og efter rydning af browserdata. Samme mønster gælder `recent`/`boardWidgetRecent`.
2. **[FAIL — Layout/UI-fejl] Desktop-topbar overlapper ved 1440 px og klippes uden for viewport ved 1024 px med lang e-mail:**  
   Med en realistisk lang dansk skole-e-mail (`maria.christiansen.overlaerer@haarby-folkeskole.example.test`, 60 tegn):
   - Ved **1440 × 900**: `.edu-class-pill` (`"Ingen klasse"`) og `.edu-theme-pill` overlapper med **127 px × 44 px**.
   - Ved **1024 × 768**: `.edu-theme-pill` skubbes ud over venstre viewport-kant (**`left: -77 px`**, `overflowViewport: true`, `overflowTopbar: true`).
   - Med kort/normal e-mail (`qa-teacher-a@example.test`) var der 0 overlap/clipping, men topbaren bryder i 2 linjer (`h=113 px`) ved 1024 og 1280 px.
3. **[FAIL — UX-fejl] Topbaren viser `"Synkroniseringsfejl"` under gemmekonflikt:**  
   `ClassroomShell.tsx:59` mapper `saveStatus === "conflict" || saveStatus === "error"` til `t.saveError` (`"Synkroniseringsfejl"`). Verificeret live under to-faners konflikt: mens `WorkspaceConflictDialog` siger `"Gemmekonflikt — dine lokale ændringer er bevaret"`, viser topbaren bagved `"Synkroniseringsfejl"`.
4. **[FAIL — Edge-case persistens] Stationsplan uden holdnavne hydreres ikke i UI efter browserrydning (`TimerStudio.tsx`):**  
   Når en klasse har gemte grupper, gemmes og gendannes brugerdefinerede stationsnavne (`"QA-Station-Nord-Med-Grupper"`) korrekt efter rydning af browserdata uden at ændre `groupSettings`. Men når en klasse **ikke** har udfyldte hold/grupper (`planHasNames(plan) === false`), springer `TimerStudio.tsx:293` gendannelsen over, så UI viser standardnavnet `"Læsning"` selv om `"QA-Station-Nord"` ligger gemt i `workspace_snapshots.state.stationPlans`.
5. **[FAIL — i18n/formatering i konfliktdialog og gendannelsesbanner]:**  
   - `WorkspaceConflictDialog.tsx:66` (`getCopy(lang)`) understøtter kun `"da"` og falder tilbage til engelsk for `"de"`, `"sv"` og `"nb"` (dvs. engelsk konfliktdialog på `/de-de/klasse/`).
   - `DiscardedLocalRecoveryBanner` bruger `new Date(backup.savedAt).toLocaleTimeString()` uden eksplicit locale, hvilket gav amerikansk 12-timers tid (`9:49:42 PM`) i en dansk UI-session.
6. **[BLOCKED / UNVERIFIED — ikke-ændrede kendte afhængigheder]:**  
   - Rigtig e-maillevering via Brevo er **BLOCKED** (kræver separat `EDUARS_BREVO_API_KEY`, DNS/SPF/DKIM på `eduars.com` og godkendt testmodtager; ingen rigtige mails sendt).
   - Redaktionel/modersmåls-QA af `de`, `sv`, `nb` er **UNVERIFIED**.

---

## 2. Detaljeret testmatrice

Alle tests er kørt mod commit `99f3f5275cfe70586c4bdb35bf86339e4dc778dd`, uafhængigt QA-build `f05b2629f14a144d95923a3b46df778c4b59f60d9d4ab2b5f6460ca3f34ee36c` (klient-entry identisk med RC1 `64c114b2...`), miljø `http://127.0.0.1:4291` / `eduars_qa_indep_rc1`.

| ID | Testområde | Forventet resultat | Faktisk resultat | Skærmbillede | Status |
|---|---|---|---|---|---|
| **IQA-01** | Build-verifikation & hash-sammenligning | Rent `NODE_ENV=production`-build fra `99f3f52` matcher RC1 eller dokumenterer forskel | 239 filer; 235/239 inkl. klient-entry `64c114b2...` bit-for-bit identiske; 4 Nitro/Start-filer afviger pga. tidsstempler og manifest-hash | — | **PASS** |
| **IQA-02** | Uautoriseret API-adgang | Beskyttede endpoints afviser uden session (401/403); test-endpoints låst i produktion | `GET/POST /api/workspace`, `GET /api/orgs`, `POST /api/guest-migrate` -> `401`; `/api/mail/preview` og `/api/entitlements/test` -> `404` i `NODE_ENV=production` | — | **PASS** |
| **IQA-03** | To lærerkonti & e-mailbekræftelse / password-reset (lokal outbox) | To separate konti oprettes, verificeres via lokal outbox og logger ind; password-reset lander i lokal outbox uden ekstern afsendelse | `qa-teacher-a@example.test` og `qa-teacher-b@example.test` oprettet (`200`), verificeret (`302`), logget ind (`200`); `mail_outbox` steg fra 2 til 3 ved password-reset | — | **PASS** |
| **IQA-04** | Tværgående kontoadgang (Lærer B mod Lærer A) | Lærer B kan hverken læse Lærer A's workspace/org eller overskrive Lærer A's klasse-ID'er | `bSeesA=false`, `bSeesOrgA=false`, fremmed klasse-ID afvist med `HTTP 403 {"ok":false,"error":"foreign-reference"}`, Lærer A's data 100 % intakte | — | **PASS** |
| **IQA-05** | Live-rum token-hash & rate limiting på `/api/live/join` | `teacher_token_hash` gemmes som 64-tegns SHA-256 uden klartekst; `/api/live/poll` lækker ikke token; `/api/live/join` rate-limiter ugyldige rumkoder | `hashLen=64` SHA-256 hex, `noPlaintext=true`, `pollLeaksToken=false`; `HTTP 429` udløst ved ugyldigt join-forsøg #21 | — | **PASS** |
| **IQA-06** | Desktop-topbar ved 1024, 1280, 1440, 1920 (normal e-mail) | Ingen overlap eller clipping | 0 overlap og 0 clipping ved alle 4 bredder; ved 1024 og 1280 bryder topbar i 2 rækker (`113 px`), ved 1440 og 1920 i 1 række (`84 px`) | `topbar-1024-normal.png`, `topbar-1440-normal.png` | **PASS** |
| **IQA-07** | Desktop-topbar ved 1024, 1280, 1440, 1920 (lang e-mail, 60 tegn) | Ingen overlap eller clipping ved nogen desktopbredde | **1024 px:** `.edu-theme-pill` klippes ved `left: -77 px`. **1440 px:** `.edu-class-pill` og `.edu-theme-pill` overlapper **127 × 44 px**. (1280 og 1920 havde 0 overlap/clipping) | `topbar-1024-long.png`, `topbar-1440-long.png` | **FAIL** |
| **IQA-08** | Mobil topbar & klasseoprettelse (390 × 844) | Klasseknap synlig, ingen horisontal overflow, klassedialog åbner | `classBtnVisible=true`, `docOverflow=false`, `dialogVisible=true` | `mobile-390-class-dialog.png` | **PASS** |
| **IQA-09** | To-faners/enheders gemmekonflikt & beskyttelse ved reload | 409 åbner konfliktdialog; reload under uløst konflikt bevarer lokale ændringer | Dialog vist for `5.A Lokal-Fane` mod `6.B Server-Enhed`; efter reload forblev `5.A Lokal-Fane` og dialogen genåbnede uden datatab | `conflict-dialog-1440.png` | **PASS** |
| **IQA-10** | Konfliktdialog: sprog, topbar-status og vurdering | Tydelig tekst på valgt sprog; topbar viser konfliktstatus (ikke generisk fejl) | Dansk dialogtekst er klar og tryg, **men** topbaren viser `"Synkroniseringsfejl"`, `getCopy()` mangler `de`/`sv`/`nb`, og gendannelsesbanner bruger `9:49:42 PM` uden dansk locale | `conflict-dialog-1440.png` | **FAIL** |
| **IQA-11** | Konfliktløsning: `Brug server`, UI-gendannelse, `Flet`, `Behold lokal` | Alle 3 valg virker, og lokal sikkerhedskopi kan gendannes direkte fra UI til både UI og DB | `Brug server` skiftede til `6.B Server-Enhed` og viste `DiscardedLocalRecoveryBanner`; klik på `Gendan lokal kopi` gendannede `5.A Lokal-Fane` i både UI og `/api/workspace`; `Flet` og `Behold lokal` gemte korrekt | `recovery-banner-1440.png` | **PASS** |
| **IQA-12** | Gruppemodul & stationsplan-isolation | Stationsplan gemmes i `workspace_snapshots.state` og ændrer ikke `groupSettings` | `groupSettings` før og efter stationsplan-redigering var byte-for-byte identiske; stationsplan (`QA-Station-Nord-Med-Grupper`) overlevede browserrydning med grupper | — | **PASS** |
| **IQA-13** | Stationsplan-hydrering uden holdnavne efter browserrydning | Gemte stationsnavne gendannes i UI efter rydning af browserdata uanset om hold er udfyldt | `stationPlans` gemt i DB, men ved tomme hold (`planHasNames=false`) viste UI standardnavnet `"Læsning"` efter rydning af browserdata | — | **FAIL** |
| **IQA-14** | Persistens af tjekliste, videoforløb og Brain Break-favoritter efter browsergenstart & rydning af browserdata | Alle 3 overlever helt frisk browserkontekst (tom `localStorage`/cookies) | `checklistPersisted=true` (inkl. afkrydsning), `videoPersisted=true` (før/efter-spørgsmål), `brainBreakFavPersisted=true` | — | **PASS** |
| **IQA-15** | Persistens af tavle-widget-favoritter (`tavle`) | Pinning opdaterer UI-stjerne og `Favoritter`-fane og overlever rydning af browserdata | Gemmes i DB (`boardWidgetFavs: ["heading"]`), **men** UI læser stadig kun `localStorage` (`eduars.board.widgetFavs`); `aria-pressed="false"` og 0 favoritter i UI efter rydning | `board-widget-favs-after-clear-1440.png` | **FAIL** |
| **IQA-16** | Live-rum & workspace over servergenstart (`127.0.0.1:4291`) | Workspace-data, åbent live-rum og tilsluttede elever overlever fuld procesgenstart; ny elev kan joine bagefter | PID `832439` stoppet (nedetid bekræftet) og genstartet som PID `861241`; `7.A Persistens` intakt; `/api/live/poll?code=YHCBAH` returnerede `200` med `Elev-Persistens-1`; `Elev-Efter-Genstart` joinede `200` | — | **PASS** |
| **IQA-17** | URL-sprog & primær CTA-kontrast | `/en-gb/klasse/` og `/de-de/klasse/` styrer sprog; CTA opfylder WCAG AA | `en-gb` -> `htmlLang="en"` (`"My room / Tools"`), `de-de` -> `htmlLang="de"` (`"Mein Raum / Werkzeuge"`); CTA `rgb(255,255,255)` på `rgb(105,69,214)` (kontrast 6,14:1) | — | **PASS** |
| **IQA-18** | Reel Brevo-maillevering | Verifikations- og nulstillingsmails leveres via Brevo | Ikke udført — mangler separat `EDUARS_BREVO_API_KEY`, DNS-verifikation på `eduars.com` og godkendt testmodtager | — | **BLOCKED** |
| **IQA-19** | Redaktionel/modersmåls-QA af `de`, `sv`, `nb` | Alle nøgler verificeret af modersmål/redaktion | Ikke udført i denne tekniske QA | — | **UNVERIFIED** |

---

## 3. Databeskyttelse og miljøintegritet

- **Ingen rigtige elevdata:** Kontrolleret i `eduars_qa_indep_rc1` — indeholder udelukkende syntetiske QA-konti (`@example.test`).
- **Urørte miljøer:** Frosset RC1 på `127.0.0.1:4288` (`eduars_rc1`), frosset staging på `127.0.0.1:4188` (`/opt/eduars-platform-staging`, `eduars_staging`), produktion og `~/Developer` blev ikke ændret.
- **Ingen rigtige mails sendt:** `EDUARS_MAIL_TRANSPORT=local` under hele testen.

---

## 4. Artefakter

- **Testscripts og rå JSON-resultater på `evo`:** `/mnt/ai-data2/eduars/qa/independent-rc1/`
  - `qa-1-security-and-api.mjs`, `qa-1-cross-account.mjs`, `qa-2-topbar-and-conflict.mjs`, `qa-3-persistence-and-restart.mjs`, `qa-3b-groups-stations.mjs`
  - `build-hash.json`, `qa-1-results.json`, `qa-1-cross-account.json`, `qa-2-results.json`, `qa-3-results.json`, `qa-3b-results.json`
- **Skærmbilleder på `evo`:** `/mnt/ai-data2/eduars/qa/independent-rc1/screenshots/`
- **Kopi af rapport + 4 nøgleskærmbilleder i workspace:** `/workspace/eduars-phase2/qa-rc1/`
  - `INDEPENDENT_QA_REPORT_RC1_2026-12-28.md`
  - `topbar-1440-long.png`
  - `topbar-1024-long.png`
  - `conflict-dialog-1440.png`
  - `board-widget-favs-after-clear-1440.png`

