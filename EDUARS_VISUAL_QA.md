# Eduars visuel QA — fletning ind i produktet

Dato: 28. december 2026  
Arbejdssted: `/Users/torbenschmidt/Developer/eduars-platform`  
Lokal: `http://127.0.0.1:4177/`  
Staging: `http://127.0.0.1:4188/` — designet er deployet efter backup  
Produktion: urørt

Produktet er ikke færdigt. Denne fil beskriver, hvad der faktisk blev flettet, testet og set.

## Hvad der blev flettet

Kun visuelle ændringer fra designkopien, lagt oven på det aktuelle originalrepo:

- `src/styles/tokens.css` med ejerens farver
- `classroom.css` importerer tokens og har fase 1-regler for nav, bibliotek, velkomst, tavle og tomme tilstande
- Logo i navigationen: `/brand/eduars-mark.png`
- Dashboardets velkomst med `/brand/eduars-logo-nav.png`
- Bibliotek med søgning, kategorier og pastelkort
- Tavlelayout: viewport-aware placering, klasseskærm og lektionsvisning
- Tomme tilstande for grupper, hjul og pladsplan
- Tidstager, stationer, hjul, grupper og pladsplan er løftet visuelt uden Klassekasse-aktiver

P0 ændrede undervejs `i18n.ts`, `classroom.css`, `ClassroomShell.tsx`, normalsider og gæstefletning. De filer blev læst igen og flettet manuelt. P0's senere gæstedialog `GuestMigrateDialog` er med i den seneste staging-deploy.

## Hvad der blev bevaret

- Gæsteklasse kræver valg via P0's aktuelle dialog
- Tom konto viser `Ingen klasse` og ingen opdigtet `Min klasse` eller `Godmorgen`
- Tom tavle kan oprettes med `blankBoard`; opdigtet starttavle strippes stadig
- Normalsider har 2400 og 1300 som to adskilte regler
- PostgreSQL-gemning, login og eksisterende oversættelser
- Auth, API, migrationer og gemmelogik er ikke overskrevet af designkopien
- P0's mobilheader ved 700/390 px står stadig i `classroom.css`

## Test

- `npm run typecheck`: ok
- `npm test`: 30 tests ok, herunder 2400/1300, tom starttavle og gæstefletning
- Lokal 4177: ny `@example.test`-lærer, klasse gemt som `Gemt`, klassen overlevede genindlæsning
- Staging 4188: samme login/gem/genindlæs efter deploy
- Staging lytter kun på `127.0.0.1:4188`

Backup før seneste deploy:

- `/var/lib/eduars-staging/backups/eduars-platform-staging-20261228-191846.tgz`
- `/var/lib/eduars-staging/backups/eduars-staging-db-20261228-191846.dump`

Staging-assets efter seneste deploy: `classroom-j3S_AjSw.css`, `index-C6eVuRY5.js`.

Backup før fase 3-deploy:

- `/var/lib/eduars-staging/backups/eduars-platform-staging-20261228-193209.tgz`
- `/var/lib/eduars-staging/backups/eduars-staging-db-20261228-193209.dump`

## Efter-screenshots 1920×1080

Mappe: `docs/screenshots/visual-merge-staging/`

Set: dashboard, tom konto, bibliotek, tom tavle, tavle, tidstager, stationer, hjul, grupper, pladsplan, normalsider.

## Karakter efter evidens

Ikke en topkarakter. Designet er nu i originalrepoet og på isoleret staging, men flere lærerflader er stadig enklere end referencekvaliteten.

| Flade | Observation | Karakter |
| --- | --- | --- |
| Tokens og kontrast | Ejerfarver i staging-CSS | 4/5 |
| Navigation og logo | Mark i nav, fuldt logo i velkomst | 4/5 |
| Dashboard | Ærlige data; stadig et almindeligt kortlayout | 3,5/5 |
| Bibliotek | Søgning, kategorier, illustrationer | 4/5 |
| Tavle | Tom tavle kræver aktivt valg; studiefladen ligner stadig kridt-UI | 3,5/5 |
| Tidstager | Større ur og stationskort; nedtælling er stadig tæt på før-UI | 3,5/5 |
| Hjul, grupper, pladsplan | Pastelflader og klassedata; layoutet er enklere end referencen | 3,5/5 |

## Fase 3 — klasseflader

Før: `docs/screenshots/visual-fase3-foer/`  
Efter lokalt: `docs/screenshots/visual-fase3-efter/`  
Efter staging: `docs/screenshots/visual-fase3-staging/`

Set på staging 4188 ved 1920×1080: tidstager-ur 720 px og cifre 134 px; hjul 680 px med oprette navne 29,6 px; grupper 344×340 med flyt der overlevede genindlæsning; borde 124×92 med bordplade; tavle i værksted 1896 px og lektionsvisning 1904 px uden klippede widgets; tom konto med fire onboarding-trin og maskot.

390 px: vandret overflow 0 på dashboard, tidstager, hjul, grupper, pladsplan og tavle. Tavlen på 390 px skalerer stadig widgets ned, så teksten bliver lille.

Login og gem: ny `@example.test`-lærer, `Gemt`, klasse og gruppeflyt overlevede genindlæsning og nyt login.

## Stadig svagt efter fase 3

- Tavlen er stadig en grøn kridtflade. Docken er illustreret, men tavlen ligner ikke en ny klassevæg.
- Tidstageren er stor, men stationer og dagsplan er ikke løftet til samme klasseflade.
- Hjulet har større oprette navne ved fire elever. Ved mange navne bliver felterne smallere.
- Grupperne er tydelige beholdere, men stadig fire kolonner med ét navn i QA-klassen.
- Bordene har plade og forkant, men ingen stole eller zoner.
- Lektionsvisningen bruger stadig meget højde på live-kode og kodefelt.
- 390 px header fylder meget, og tavlens widgets bliver små.
- Ingen commit. Produktion er ikke bevis. Produktet er ikke færdigt.

## Fase 4 — tavleidentitet og resterende klasseflader

Før: `docs/screenshots/visual-fase4-foer/`  
Efter lokalt: `docs/screenshots/visual-fase4-efter/`  
Efter staging: `docs/screenshots/visual-fase4-staging/`

Set på staging 4188: tavlen er dyb lilla `#392475` med guldkant; stationskort 394×233 med navne 33,6 px; dagsplan med aktuel blok; 16 hjulnavne i læsbar liste; 20 stole ved bordene; lektionsbånd 76 px med kode 32 px og tavle 1904×676; 390 px tavle med widgets 338×120 og 338×280; e-mail vises helt. Login, `Gemt` og genindlæsning virkede. Backup `eduars-platform-staging-20261228-193836.tgz`. En anden deploy kørte bagefter; staging kom op igen med `classroom-D8SJtQ0M.css`.

## Stadig svagt efter fase 4

- Hjulnavnene på selve hjulet er stadig tætte ved 16 elever. Listen under hjulet bærer læsbarheden.
- Stationer og dagsplan er løftet, men redigeringspanelet fylder stadig venstre side i studievisning.
- Stolene er enkle sæder, ikke fulde stole med ryg.
- 390 px header er kortere end før, men stadig omkring 185 px. Tema-vælgeren er skjult på mobil.
- Grupperne er ikke ændret i denne runde.
- Ingen commit. Produktion er ikke bevis. Produktet er ikke færdigt.

## Fase 5 — mobilmenu og resterende klasseflader

Før: `docs/screenshots/visual-fase5-foer/`  
Efter lokalt: `docs/screenshots/visual-fase5-efter/`  
Efter staging: `docs/screenshots/visual-fase5-staging/`

Tema-vælgeren var skjult ved 390 px. Det er rettet. Ved 390 px vises navigation og knappen `Tema · Sprog`. Når menuen åbnes, kan klasse, tema, sprog, gem-status, konto og klassetilstand nås. Lukket header målte 93 px.

Hjulet viser nummer 1–16 på skiverne ved 16 elever. Navnene står i en nummereret liste uden ombrydning. Stationer i studievisning har kort 459×272 med navnechips. Dagsplanen har tidslinjeblokke 803×84. Bordene har stol med ryg, sæde og ben; 20 stole på QA-gitteret.

Set på staging 4188: login, `Gemt`, genindlæsning og nyt login. Tema kunne skiftes `studio` → `playful` → `studio` ved 390 px. Backup `eduars-platform-staging-20261228-194417.tgz` og `eduars-staging-db-20261228-194417.dump`. Assets `classroom-DpdPn3Zc.css`, `index-DvGvdsvR.js`. Staging lytter kun på `127.0.0.1:4188`. Produktion urørt.

## Stadig svagt

- Ved 390 px ligger klasse, konto, sprog og tema i menuen, ikke i den lukkede header.
- Hjulet viser numre ved 16 elever; navnene læses i listen under hjulet.
- Stationer og dagsplan er løftet, men redigeringspanelet er stadig 280 px i studievisning, og dagsplanens editor står til venstre.
- Stolene er enkle stole med ryg og ben, ikke møbler i referencekvalitet.
- Tavlen ved 390 px har stadig vandret overflow fra værktøjslinje og dock.
- Grupperne er ikke ændret i denne runde.
- Ingen commit. Produktion er ikke bevis. Produktet er ikke færdigt.
