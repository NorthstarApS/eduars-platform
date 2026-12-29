# Freeze-register — Eduars Platform

Dette register er den autoritative kilde til frosne builds, releasekandidater og QA-godkendelser.

> **Ufravigelig regel:** QA-resultater er **altid** bundet til en konkret build (`Build-ID` + `Build-hash` + `Commit-ID`). En ny build arver **aldrig** tidligere QA-godkendelser.

## Registrerede builds

### 1. Frosset staging — `index-BxDdgWFU.js` (Aktiv frossen reference)

| Felt | Værdi |
|---|---|
| **Build-ID** | `staging-frozen-BxDdgWFU` |
| **Build-artefakt** | `/assets/index-BxDdgWFU.js` |
| **Build-hash (SHA-256)** | `13dbfa97bc4a6b6fe76b4b9f2128c3d0d1ff8b1c5ae47c17d5cc573c38edcd3c` |
| **Git-reference / Commit-ID** | Tag `staging-frozen-BxDdgWFU` (baseline commit i `NorthstarApS/eduars-platform`; kildekode verificeret 100 % identisk med `/opt/eduars-platform-staging`, dog er `src/server/auth.server.ts:11` saneret i Git så hardkodet fallback-secret er fjernet) |
| **Deploymentmiljø** | `evo` (`10.0.0.10`), `/opt/eduars-platform-staging`, `127.0.0.1:4188`, `eduars-platform-staging.service` (frosset — må ikke genstartes) |
| **Dato** | 28. december 2026 kl. 20:19 CET (registreret kl. 21:35 CET) |
| **Databaseversion** | PostgreSQL 16.16 (`eduars_staging`, 44 tabeller, 4 migrationer `001`–`004`) |
| **Godkendelsesstatus** | `NOT RELEASE READY` — **IKKE godkendt til produktion** |

#### Kendte fejl (VERIFIED)
- **P0.1 Datatab:** Lydløs overskrivning af lokale lærerændringer ved fane-/enhedskonflikt i `src/components/classroom/state.tsx`.
- **P0.2 Sikkerhed:** Kørende staging-build er bygget før fjernelse af hardkodet fallback-secret i `auth.server.ts:11`; `teacherToken` gemmes i klartekst i `live_sessions.payload`; manglende rate limiting på `/api/live/join`.
- **P0.3 Systemmails:** Bekræftelses-, nulstillings- og magic-link-mails sendes ikke eksternt (kun lokal `mail_outbox` / `.txt`).
- **P0.5 Live-rum:** 900 ms polling og omskrivning af alle aktive rum ved hver skrivning.
- **P1 UI/i18n:** `/de-de/klasse/` åbner på dansk; primære dashboard-knapper har dårlig kontrast; mobil mangler knap til at oprette klasse; tjekliste, video og Brain Break-favoritter ligger stadig i browseren.

#### Udeladelser (ikke inkluderet i denne build)
- Oversættelser fra `archive/i18n` (654/654 nøgler for `de/sv/nb`).
- `DESIGN_HANDOFF.md` og `eduars-logo-clear.png` fra `archive/design`.
- Afvist `workspace.server.ts`-ændring fra `archive/tools`.
- Teacher Remote, institutionsadministration, betaling/Stripe, dyb Numio-integration.

#### QA-resultater bundet til denne build
- **Enhedstests (isoleret kopi uden DB):** `PASS` (35/35 enhedstests bestået den 28. dec 2026).
- **Uafhængig browser-QA på `BxDdgWFU`:** `UNVERIFIED` for niveau 2–6 på brugerrejser (tidligere rapporter i `EDUARS_MATURITY_REGISTRY.md` gælder ældre builds som `index-RfwwLIZP.js` og `index-C7_RFR1V.js` og arves IKKE).

#### Modenhedsniveauer på `BxDdgWFU`
- Alle hovedmoduler: **Niveau 1 verificeret** på `BxDdgWFU` (niveau 2–4 `UNVERIFIED`; niveau 5–6 `FAILED` / ikke opfyldt).

---

### 2. Tidligere staging-build — `index-RfwwLIZP.js` (Historisk reference)

| Felt | Værdi |
|---|---|
| **Build-ID** | `staging-legacy-RfwwLIZP` |
| **Build-artefakt** | `/assets/index-RfwwLIZP.js` |
| **Build-hash (SHA-256)** | `UNVERIFIED` (erstattet før frysning af `BxDdgWFU`) |
| **Git-reference / Commit-ID** | Ingen (før Git-etablering) |
| **Deploymentmiljø** | Tidligere `evo` staging (`127.0.0.1:4188`) |
| **Dato** | 28. december 2026 (før kl. 20:19 CET) |
| **Godkendelsesstatus** | `SUPERSEDED` — erstattet af `BxDdgWFU` |

## Build: `rc1-2026-12-28-99f3f52`

- **Branch:** `release/2026-12-28-rc1`
- **Commit-ID:** `99f3f5275cfe70586c4bdb35bf86339e4dc778dd`
- **Fuld `.output` Build-hash (SHA-256, 239 filer):** `6b41477c52a5fa119e897259f44042a8292d113ebab5ec58fa633fad87982362`
- **Miljø:** `evo` (`10.0.0.10`), `127.0.0.1:4288`, database `eduars_rc1` (migration `001`–`006`)
- **Automatiske tests:** PASS (66/66)
- **Playwright Browser-QA:** PASS (7/7); reel Brevo-mail `BLOCKED`; `de`/`sv`/`nb` `UNVERIFIED`
- **Godkendelsesstatus:** `REJECTED_FOR_RELEASE` — **IKKE GODKENDT TIL RELEASE** (uafhængig QA 28. december 2026; tidligere `PENDING_INDEPENDENT_QA`)

#### Uafhængig QA-afgørelse for RC1

| Felt | Værdi |
|---|---|
| **QA-afgørelse** | `REJECTED_FOR_RELEASE — FIXES REQUIRED` |
| **QA-branch / commit** | `qa/rc1-independent` @ `9a3a5643bdfbbe1faf884a4b479f6d4db2f60a80` (`9a3a564`) |
| **Rapport (kopi i develop)** | `docs/qa/INDEPENDENT_QA_RC1_2026-12-28.md` (bit-identisk kopi af rapporten fra `9a3a564`) |
| **Uafhængigt QA-miljø** | `evo`, `127.0.0.1:4291`, database `eduars_qa_indep_rc1`, `NODE_ENV=production`, `EDUARS_MAIL_TRANSPORT=local` |

Fejl og afvigelser fundet af uafhængig QA på RC1 (`99f3f52`):

1. Tavle-widget-favoritter vises ikke i UI og overlever ikke rydning af browserdata (`BoardTool.tsx` læser kun `localStorage`).
2. Desktop-topbar overlapper ved 1440 px og klippes ved 1024 px med lang e-mail (60 tegn).
3. Topbaren viser `Synkroniseringsfejl` under gemmekonflikt (`ClassroomShell.tsx`).
4. Stationsplan uden holdnavne hydreres ikke i UI efter rydning af browserdata (`TimerStudio.tsx`).
5. Konfliktdialogen falder tilbage til engelsk for `de`/`sv`/`nb`, og gendannelsesbanneret formaterer tid uden appens locale (amerikansk 12-timers tid i dansk UI).

Blokeret/ikke verificeret: reel Brevo-levering `BLOCKED`; redaktionel QA af `de`/`sv`/`nb` `UNVERIFIED`.

RC1 forbliver frosset og ændres ikke. Rettelser sker i `develop` og kræver en ny releasekandidat med ny uafhængig QA; RC1's afvisning arves ikke som godkendelse af senere builds.

---

## Build: `rc2-2026-12-29-92d5372`

- **Branch:** `release/2026-12-29-rc2`
- **Kilde-commit (kode under test):** `92d53721a943c8e6fd79e79e834b9287b40aca20`
- **Fuld `.output` Build-hash (SHA-256, 281 filer):** `eaaf548139e2db435a1629b71cb4183a05d900164f0ede1b85fc58406a350e57`
- **Klient-entry:** `/assets/index-CXksHzZR.js` (`72c750f208b76e16dc7b859f16a1cef002b5ae806346529b0d04dc6000bab314`)
- **Server-entry:** `server/index.mjs` (`0d7661c76668fe0baa789f098e8c52b6c164e344a8dcc2fd16b6d8bc4bb827d2`)
- **Node:** `v20.20.2`
- **Miljø:** `evo` (`10.0.0.10`), isoleret RC2 `127.0.0.1:5304`, database `eduars_rc2_20261229` (migration `001`–`007` + Better Auth)
- **Automatiske tests:** typecheck PASS; `npm test` 2 + 172 PASS; production build PASS
- **Backup/gendannelse:** udført på `eduars_rc2_20261229` og gendannet til `eduars_rc2_restore_20261229` (ikke 28. december-backup)
- **Godkendelsesstatus:** `NOT_RELEASE_READY` — **IKKE GODKENDT TIL RELEASE**. Uafhængig QA af den kombinerede kildecommit gav `COMBINED_CRITERIA_HOLD / NOT_RELEASE_READY` og anbefalede ikke merge til `develop`.
- **OIDC:** `BLOCKED` — OAuth-hemmeligheder mangler i grokbot-miljøfiler; afventer secrets og ejer-scope.
- **RC1:** `release/2026-12-28-rc1` @ `99f3f5275cfe70586c4bdb35bf86339e4dc778dd` er urørt.

RC2 er en isoleret testkandidat til rettelser. Den må ikke merges til `develop` eller `main`, og den erstatter ikke frossen staging.
