# Eduars Control — baseline

28. december 2026. Uafhængig kontrol. Platformen er **ikke godkendt**.

## Hvad der blev testet

| Felt | Værdi |
|---|---|
| Miljø | Isoleret staging `http://127.0.0.1:4188/` via lokal tunnel |
| Stagingstatus | Oppe. `/api/health` svarede `ok` og `db: true` |
| Godkendelsesgrundlag | **Aktuel staging-build** ` /assets/index-1LDJhGrO.js ` efter genstart/redeploy under kontrollen |
| Lokal app | `http://127.0.0.1:4177/` blev kun brugt til at se, at gæste-normalsider lignede den nye staging. Lokal app er ikke godkendelsesgrundlag |
| Login | Autentificerede syntetiske lærere på `@example.test`. Ikke gæst alene |
| Browser | Isoleret Chrome/Playwright-profil. Den fælles Cursor-browser var allerede logget ind som en anden staging-lærer og blev ikke brugt, så den session ikke blev logget ud |
| Konti | `control.baseline.d.1798479602589@example.test`, `control.baseline.e.1798479602589@example.test`, `control.baseline.f.1798479681115@example.test` samt tidligere A/B/C i samme session |
| Produktion | Ikke rørt. Ingen commit/push |

HTTP 200, åbnet rumkode og udviklerrapporter er ikke brugt som bevis. Bevis er klik, reload, tømt browserlager, ny login-session og læreradskillelse.

Staging skiftede build under kontrollen: først `/assets/index-CUvot85z.js`, senere `/assets/index-1LDJhGrO.js`. Fund nedenfor gælder den aktuelle build, medmindre andet står.

## Hvad kontrollen selv gjorde i browseren

1. Åbnede `/da-dk/konto/`, oprettede lærer, bekræftede e-mail via staging-link på `127.0.0.1:4188`, loggede ind.
2. Åbnede klasseværkstedet som den loggede lærer. Oprettede klasse med syntetiske elever.
3. Satte grupperegler, blandede hold, navigerede væk, genindlæste, tømte `localStorage`/`sessionStorage` og loggede ind igen.
4. Skrev normalsidetekst, navigerede, genindlæste og tømte lager.
5. Skiftede UI-sprog til English, Deutsch, Svenska og Norsk.
6. Åbnede afstemning og fik kode `2RPFJL`.
7. Oprettede lærer E i ny browserprofil og forsøgte at åbne lærer D’s klasse, grupper, normalsider, tavle og workspace.
8. Gik som gæst, oprettede klasse, loggede ind som ny lærer F og som eksisterende lærer E.
9. Tjekkede mobilbredde 390 px, gæstebibliotek og ubekræftet login.

## Det der holdt på aktuel staging

- Login kræver bekræftet e-mail. Ubekræftet login blev afvist.
- Lærer D’s klasse, 5 elever, grupperegler og normalsidedokument overlevede navigation, reload og tømt browserlager. Status blev `Gemt`.
- Efter tømt lager kom klassen tilbage fra serveren.
- Lærer E så ikke D’s klasse, dokument eller grupperegel. `GET /api/workspace?workspaceId=…` returnerede E’s eget workspace.
- E’s afstemningsværktøj genoptog ikke D’s rum. Åbnet kode fører til elev-join, ikke til D’s lærerrum.
- Gæst ser `Kun lokalt` og teksten «Uden konto bliver arbejdet kun i denne browser».
- Ny lærer F beholdt gæsteklassen efter login, og workspace fik klassenavnet.

Det er observationer, ikke godkendelse.

## Fund

### F1 — Gæstearbejde forsvinder ved login på eksisterende konto

- **Alvorlighed:** Høj. Datatab.
- **Forudsætninger:** Aktuel staging. Gæst uden konto. Eksisterende lærer E uden klasser, men med workspace-snapshot.
- **Brugerhandlinger:** Opret gæsteklasse `GAEST-ELOGIN-1798479702421` med to elever. Gå til konto. Log ind som lærer E. Åbn Mit rum.
- **Forventet:** Gæsteklassen flyttes til kontoen, eller læreren bliver spurgt før noget slettes.
- **Faktisk:** Dashboard viser «Ingen klasser eller lektioner endnu». Klassen er væk. Status `Gemt`. Ingen advarsel.
- **Screenshot:** `docs/screenshots/eduars-control-baseline/29-guest-before-login-e.png`, `docs/screenshots/eduars-control-baseline/30-guest-then-login-e.png`
- **Regressionstest:** Gæst opretter klasse → login på eksisterende konto med snapshot → klassen skal enten merges eller kræve bekræftet kassering.

### F2 — Standardregel for normalsider følger ikke produktspecifikationen

- **Alvorlighed:** Høj for accept. Spec og UI er uenige.
- **Forudsætninger:** Aktuel staging. Logget ind lærer D. `PRODUCT_SPECIFICATION.md` siger stadig 1 normalside = 1300 bogstaver, mellemrum tæller ikke.
- **Brugerhandlinger:** Åbn Normalsider. Indsæt `KONTROLTEKST æøå 1798479602589 skal overleve navigation.`
- **Forventet efter gældende spec:** Tælling efter 1300 bogstaver, regel synlig.
- **Faktisk:** Standard er «Dansk standard: 1 ns = 2.400 anslag inklusive mellemrum». Resultat `56 ÷ 2400` = `0.023 ns`. 1300-reglen findes som «Gammel regel». Teksten overlevede, men standarden er en anden tælling.
- **Screenshot:** `docs/screenshots/eduars-control-baseline/09-normalsider-d-filled.png`, `docs/screenshots/eduars-control-baseline/10-normalsider-d-after-nav.png`
- **Regressionstest:** Default-regel og facit skal matche den specifikation, ejeren har godkendt. 1300 og 2400 må ikke blandes i samme facit.

### F3 — Oversættelser mangler på dashboard og skal

- **Alvorlighed:** Høj for sprogkrav. Accept kræver ingen hardkodet dansk/engelsk.
- **Forudsætninger:** Logget ind lærer D med klasse.
- **Brugerhandlinger:** Skift sprog til English, Deutsch, Svenska, Norsk.
- **Forventet:** Dashboard, knapper, gem-status og «Mit rum» følger valgt sprog.
- **Faktisk:** English viser stadig «Mit undervisningsrum», «Start eller fortsæt lektion», «Åbn tavlen», «Gemt», «Mit rum». Deutsch/Svenska/Norsk viser en ufærdig-banner, men brødteksten er stadig dansk. Temaetiketter som «Studio · mellemtrin» bliver stående.
- **Screenshot:** `docs/screenshots/eduars-control-baseline/12-i18n-English.png`, `docs/screenshots/eduars-control-baseline/12-i18n-Deutsch.png`, `docs/screenshots/eduars-control-baseline/12-i18n-Svenska.png`
- **Regressionstest:** For hvert UI-sprog må dashboard ikke indeholde danske handlingsstrenge, når sproget ikke er dansk.

### F4 — Mobilskallen skjuler klasse og tema

- **Alvorlighed:** Middel. Ubrugelig interaktion på lille skærm.
- **Forudsætninger:** Logget ind lærer D. Viewport 390×844.
- **Brugerhandlinger:** Åbn Mit rum og Grupper.
- **Forventet:** Læreren kan skifte klasse, tema og se gem-status.
- **Faktisk:** Klasseknap, tema og dato forsvinder. Tilbage er sprog, `Gemt`, afkortet e-mail og Klassetilstand. Læreren kan ikke skifte klasse fra toppen.
- **Screenshot:** `docs/screenshots/eduars-control-baseline/16-dash-d-mobile.png`, `docs/screenshots/eduars-control-baseline/17-grupper-d-mobile.png`
- **Regressionstest:** På 390 px skal klassevælger og tema stadig kunne bruges.

### F5 — Grupper har umærket afkrydsning og tavs gem-knap

- **Alvorlighed:** Middel.
- **Forudsætninger:** Klasse med elever. Aktuel staging.
- **Brugerhandlinger:** Åbn Grupper. Se feltet over «Undgå gentagelser fra tidligere hold». Tryk «Gem sammensætning» uden navn og uden blandede hold.
- **Forventet:** Afkrydsning har synligt navn. Tom gemning forklarer, hvad der mangler.
- **Faktisk:** Der står en løs checkbox uden label over teksten. «Gem sammensætning» giver ingen synlig fejl og ingen gemt række.
- **Screenshot:** `docs/screenshots/eduars-control-baseline/04-grupper-d-empty.png`, `docs/screenshots/eduars-control-baseline/28-gem-sammensaetning-tom.png`
- **Regressionstest:** Checkbox har accessible name. Tom «Gem sammensætning» viser fejl.

### F6 — Tom konto viser «Min klasse» og en færdig tavle

- **Alvorlighed:** Middel. Tom tilstand opfinder indhold.
- **Forudsætninger:** Ny logget ind lærer uden klasser.
- **Brugerhandlinger:** Åbn Mit rum og Tavle.
- **Forventet:** Ingen klasse opfindes. Tavle er tom eller tydeligt en skabelon.
- **Faktisk:** Toppen siger «Min klasse», mens listen siger «Ingen klasser endnu». Tavlen «Godmorgen» har udfyldt tjekliste «Find bogen frem / Skriv dato / Læs opgaven» og dagsplan.
- **Screenshot:** `docs/screenshots/eduars-control-baseline/02-dash-d.png`, `docs/screenshots/eduars-control-baseline/19-dash-e.png`, `docs/screenshots/eduars-control-baseline/22-tavle-e.png`
- **Regressionstest:** Ny lærer uden klasse må ikke få et klassenavn i toppen. Starttavle skal mærkes som skabelon, hvis den findes.

### F7 — Gæstebiblioteket taler om servergemning

- **Alvorlighed:** Lav/middel. Gæstetilstand er delvist ærlig.
- **Forudsætninger:** Ikke logget ind.
- **Brugerhandlinger:** Åbn Mit rum og bibliotek.
- **Forventet:** Gæst forstår, at data kun er lokale.
- **Faktisk:** Dashboard og `Kun lokalt` er ærlige. Biblioteksfoden siger «Når du er logget ind, gemmes klassen på serveren. Browseren er kun cache.» uden at gentage, at gæsten ikke er logget ind.
- **Screenshot:** `docs/screenshots/eduars-control-baseline/25-guest-dash.png`, `docs/screenshots/eduars-control-baseline/26-guest-library.png`
- **Regressionstest:** Gæst ser lokal-only-tekst på alle primære flader, også bibliotek.

### F8 — Loginfejl og kontoside er ikke oversat

- **Alvorlighed:** Lav.
- **Forudsætninger:** Dansk `/da-dk/konto/`.
- **Brugerhandlinger:** Opret konto og log ind før bekræftelse. Åbn kontosiden efter login.
- **Forventet:** Danske fejl og kontostrenge.
- **Faktisk:** Fejlen er `Email not verified`. Kontosiden er dansk, men bliver ikke sproget med klasseværkstedets sprogvælger, fordi den ligger uden for skallen.
- **Screenshot:** `docs/screenshots/eduars-control-baseline/login-ubekraeftet.png`, `docs/screenshots/eduars-control-baseline/01-login-d.png`
- **Regressionstest:** Auth-fejl følger sidens sprog.

### F9 — Header klipper konto og presser dato ind i menuen

- **Alvorlighed:** Lav. Visuel fejl.
- **Forudsætninger:** Logget ind eller gæst på klassefladen.
- **Brugerhandlinger:** Se toppen efter login og som gæst med klasse.
- **Forventet:** E-mail og Log ind kan læses. Dato står adskilt fra Værktøjer.
- **Faktisk:** E-mail vises som `control.baselin…`. Gæsteknappen kan blive `Lo…`. På den smallere gæsteskærm står `VærktøjerMandag` uden mellemrum.
- **Screenshot:** `docs/screenshots/eduars-control-baseline/29-guest-before-login-e.png`, `docs/screenshots/eduars-control-baseline/03-class-d.png`
- **Regressionstest:** Header må ikke klippe primær kontohandling eller lime dato på menu.

### F10 — Første tegning viser «Gemmer…» på tom konto

- **Alvorlighed:** Lav.
- **Forudsætninger:** Ny login, tomt workspace.
- **Brugerhandlinger:** Åbn Mit rum lige efter login.
- **Forventet:** Status matcher, at intet er ved at blive gemt, eller at første snapshot er færdigt.
- **Faktisk:** Toppen står på `Gemmer…` mens dashboard allerede siger, at der ingen klasser er.
- **Screenshot:** `docs/screenshots/eduars-control-baseline/02-dash-d.png`, `docs/screenshots/eduars-control-baseline/19-dash-e.png`
- **Regressionstest:** Efter første hydrate skal tom konto vise `Gemt` eller tilsvarende, ikke hænge i `Gemmer…`.

## Observationer fra forrige staging-build i samme session

Disse fejl blev set på `/assets/index-CUvot85z.js` før redeploy. De blev **ikke** genskabt på den aktuelle build for lærer D, men de skal med, fordi de ramte en autentificeret lærer i denne kontrol:

- Grupperegel «Signe Test · Malthe Test · Sammen» forsvandt efter navigation og reload. Grupperne blev. Status stod stadig `Gemt`. Se `forrige-build-grupper-regler.png` og `forrige-build-grupper-regler-vaek.png`.
- Normalsidetekst forsvandt efter navigation og reload. Siden sagde, at teksten forsvinder ved genindlæsning. Se `forrige-build-normalsider-udfyldt.png` og `forrige-build-normalsider-vaek.png`.
- Under selve redeploy fejlede navigation til `/da-dk/klasse/` kortvarigt. Health kom tilbage.

Aktuel build gemte regler og normalsider for lærer D. Det lukker ikke F1–F10.

## Ejerskab

Lærer E kunne ikke åbne D’s materialer via dashboard, grupper, normalsider eller workspace-id. D’s åbne kode `2RPFJL` viste kun elev-join. Det er ikke bevis for fuld autorisation i alle API’er, kun for de flader, der blev klikket.

## Konklusion

**Platformen godkendes ikke.**

Aktuel staging kan logge en lærer ind og gemme klasse, grupperegler og normalsidedokument på kontoen. Samtidig taber en eksisterende konto gæstens klasse uden varsel, normalsidernes standardregel matcher ikke den skrevne specifikation, oversættelserne er ufuldstændige, og flere flader er svære eller misvisende at bruge.

Ingen kode er rettet. Ingen commit. Ingen produktionsændring.
