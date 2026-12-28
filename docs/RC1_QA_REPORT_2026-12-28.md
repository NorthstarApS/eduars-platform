# Eduars — RC1 Browser- & Integrations-QA-rapport

**Dato:** 28. december 2026 (Europe/Copenhagen, CET / UTC+1)  
**Releasekandidat:** `release/2026-12-28-rc1`  
**Commit-ID:** `99f3f5275cfe70586c4bdb35bf86339e4dc778dd` (`99f3f52`)  
**Fuld `.output` Build-hash (SHA-256, 239 filer):** `6b41477c52a5fa119e897259f44042a8292d113ebab5ec58fa633fad87982362`  
- Klient-entry: `/assets/index-D64Y5w7K.js` (`64c114b2259a226243bc7c6e74f98dbfcf38342359313f9f074d69de278d85ee`)  
- Server-entry: `server/index.mjs` (`be232e2ef7d4e868ebedebe205ab00c5a57a030d4e8be9fc16be24b73fa1b98f`)  

**Testmiljø:** Isoleret RC1 på `evo` (`10.0.0.10`), `http://127.0.0.1:4288`, separat PostgreSQL-database `eduars_rc1` (migrationer `001`–`006`), `NODE_ENV=production`, `EDUARS_MAIL_TRANSPORT=local` (ingen eksterne mails sendt). Frosset staging (`/opt/eduars-platform-staging`, port `4188`, `eduars_staging`) blev ikke rørt eller genstartet.  
**Godkendelsesstatus:** `PENDING_INDEPENDENT_QA` *(ikke godkendt som releaseklar — afventer uafhængig godkendelse).*

---

## 1. Automatiseret testsuite (`npm test`)

- `npm run typecheck`: **PASS**
- `npm run build`: **PASS** (`NODE_ENV=production`)
- `npm test` (samtlige eksisterende + P0 + P0-hærdning + P1 tests): **PASS (66/66, 0 fail, 0 skipped)**

## 2. Browser-QA med Playwright (RC1 på `127.0.0.1:4288`)

| ID | Testområde | Forventet resultat | Faktisk resultat | Screenshot | Status |
|---|---|---|---|---|---|
| **QA-1** | URL-sprog (`/de-de/klasse/`, `/en-gb/klasse/`) | `/de-de/klasse/` viser tysk UI (`lang=de`, `select=de`); `/en-gb/klasse/` viser engelsk UI (`lang=en`, `select=en`) | `de`: `lang="de"`, `select="de"`, `h1="Mein Unterrichtsraum"`; `en`: `lang="en"`, `select="en"`, `h1="My teaching room"` | `/mnt/ai-data2/eduars/qa/screenshots/rc-2026-12-28/01-de-locale-1440.png` | **PASS** |
| **QA-2** | WCAG-kontrast på primære CTA'er (1440px) | Alle synlige `.edu-btn-primary` (`<a>` og `<button>`) har kontrast >= 4.5:1 og ingen understregning | 4/4 CTA'er: `rgb(255, 255, 255)` på `rgb(105, 69, 214)`, `minRatio=6.14`, `text-decoration: none` | `/mnt/ai-data2/eduars/qa/screenshots/rc-2026-12-28/02-dashboard-contrast-1440.png` | **PASS** |
| **QA-3** | Mobil topbar (390x844) & opret klasse på mobil | Intet horisontalt overflow, klasseknap synlig (>=44px), ny klasse `5.A Mobil` oprettet | `scrollWidth=390`, `innerWidth=390`, `classBtn=115x44`, opdateret label `5.A Mobil` | `/mnt/ai-data2/eduars/qa/screenshots/rc-2026-12-28/03-mobile-390-class-create.png` | **PASS** |
| **QA-4** | Login, lokal mail-verifikation & arbejdsrum | Konto oprettes, bekræftes via lokal sink (ingen rigtig mail), login lykkes, `Gemt` vises | `signUp=200`, `verified=true`, `signIn=200`, konto-pill viser e-mail, `savePill=Gemt` | — | **PASS** |
| **QA-5** | Konfliktdialog ved samtidig redigering (P0.1) | 409-konflikt viser `WorkspaceConflictDialog`; `Flet` bevarer både `5.A Lokal` og `6.B Server` | `bump=200`, dialog vist, efter flet: `["6.B Server","5.A Lokal"]` i `/api/workspace` | `/mnt/ai-data2/eduars/qa/screenshots/rc-2026-12-28/04-conflict-dialog-1440.png` | **PASS** |
| **QA-6** | Permanent serverlagring af tjekliste, video & Brain Break-favoritter (P1.5) | Alle 3 overlever helt frisk browserkontekst (tom `localStorage`) fra PostgreSQL | `checklist=true`, `video=true`, `brainFavCount=1` efter frisk login | `/mnt/ai-data2/eduars/qa/screenshots/rc-2026-12-28/05-checklist-persisted-1440.png` | **PASS** |
| **QA-7** | Live-rum smoke test + hashet lærertoken (P0.2 + P0.5) | Rum åbnes, elev tilslutter via `/deltag/<code>/`, token gemmes hashet i `eduars_rc1.live_sessions` | `code=JRJ3BQ`, `studentJoined=true`, `teacher_token_hash` 64 tegn SHA-256, ingen klartekst | — | **PASS** |
| **QA-8** | Reel Brevo-afsendelse (P0.3) | Verifikations- og nulstillingsmail leveres via Brevo | Ikke udført: kræver separat `EDUARS_BREVO_API_KEY`, DNS-verifikation på `eduars.com` og godkendt testmodtager | — | **BLOCKED** |
| **QA-9** | Redaktionel/modersmåls-QA af `de`/`sv`/`nb` (P1.4) | Verificering af 685 oversættelsesnøgler | Ikke udført; `translationComplete()` forbliver `false` med ærligt mangelbanner | — | **UNVERIFIED** |

## 3. Fejl fundet og rettet under QA

1. **Desktop topbar-overlap ved 1440px:** Under første QA-kørsel på RC1 overlappede `.edu-date` klasseknappen `.edu-class-pill` og blokerede klik. Rettet i `fix/p1-desktop-topbar-overlap` (`3daf6cd`), flettet til `develop` og `release/2026-12-28-rc1` (`99f3f52`), genbygget og genverificeret (**PASS**).
