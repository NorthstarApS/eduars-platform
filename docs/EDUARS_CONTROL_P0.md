# Eduars Control — P0-milepæl

28. december 2026. Uafhængig kontrol. Platformen er **ikke godkendt** og er **ikke release ready**.

P0-agentens påstand er efterprøvet med nye syntetiske konti. P0-konti og den fælles Cursor-browser er ikke brugt som bevis. Den fælles browser var allerede logget ind som `staging.laerer.mile@example.test` og blev ladt urørt.

Senere samme aften er fem påståede rettelser gentestet på en ny staging-build. De første fund står uændret nedenfor. Gentesten står i afsnittet **Gentest efter påståede rettelser**.

## Hvad der blev testet

| Felt | Værdi |
|---|---|
| Miljø | Isoleret staging `http://127.0.0.1:4188/` via lokal tunnel |
| Stagingstatus | Oppe før og efter kontrol. `/api/health` svarede `ok` og `db: true` |
| Build | `/assets/index-C7_RFR1V.js` under hele kørslen |
| Login | Nye `@example.test`-lærere. Bekræftelse via staging `/api/mail/preview` |
| Browser | Isoleret Chrome/Playwright. Egne profiler. Ikke gæst alene |
| Konti | `control.p0.a.1798480850765@example.test`, `control.p0.b.1798480850765@example.test`, `control.p0.c.1798480850765@example.test` |
| Klasse | `K28-1798480850765` med Elev01–Elev28 |
| Markør | `KONTROL-P0-1798480850765` |
| Produktion | Ikke rørt. `eduars.com` og port 3051 er ikke brugt. `eduars-com-ssr.service` forblev `inactive` |
| Kode | Ingen rettelser. Ingen commit. Ingen secrets læst |

HTTP 200 og P0-rapporter er ikke brugt som bevis. Bevis er klik i browser, elevsvar, slettet lager, ny profil, staging-genstart og læreradskillelse.

## Hvad kontrollen selv gjorde

1. Åbnede `/da-dk/konto/`, oprettede lærer A, bekræftede e-mail via staging-link på `127.0.0.1:4188`, loggede ind.
2. Så tom konto, før nogen klasse blev oprettet.
3. Oprettede klasse med 28 syntetiske elever.
4. Satte reglerne Elev01–Elev02 sammen og Elev03–Elev04 hver for sig, blandede hold og gemte sammensætningen `Hold K28-1798480850765`.
5. Skrev normalsidetekst og noterede den viste regel.
6. Oprettede tavle og lektion og startede undervisning.
7. Startede quiz. Elev `ElevQuizCtrl` deltog i separat browser og sendte et svar.
8. Åbnede klassevæg. Elev `ElevVaegCtrl` sendte sedlen `Seddel KONTROL-P0-1798480850765`.
9. Lukkede browseren, loggede ind i ny profil, slettede `localStorage`/`sessionStorage` og genfandt data.
10. Genstartede kun `eduars-platform-staging.service` via `ssh evo` uden at læse secrets. Tjekkede data igen.
11. Oprettede lærer B og forsøgte at se A’s materialer, også med A’s `workspaceId`.
12. Skiftede sprog til Deutsch, Svenska og Norsk.
13. Gentog gæsteklasse ved login på ny og eksisterende konto, tom konto og mobilheader ved 390 px.

## Milepæl: det der holdt

Disse punkter blev gennemført af denne kontrol med egne konti:

| Trin | Resultat | Evidens |
|---|---|---|
| Ny lærer, login, klasse med 28 elever | Holdt. API: `n: 28` | `docs/screenshots/eduars-control-p0/01-login-a.png`, `03-klasse-28.png` |
| Grupperegel og gemt sammensætning | Holdt. 2 regler, 1 gemt hold | `04-grupper-regler.png` |
| Normalsidetekst | Holdt. Teksten blev gemt | `05-normalsider.png` |
| Tavle og lektion | Holdt. Tavle og lektion oprettet; lektion startet | `06-tavle.png`, `06-lektion.png` |
| Quiz med elevsvar | Holdt. Eleven så «Svar sendt». Læreren så ElevQuizCtrl og `Svar: 1` på Bøg | `07-quiz-student-svar.png`, `07-quiz-teacher-efter-svar.png` |
| Klassevæg med elevseddel | Holdt. Sedlen lå under Afventer | `07-vaeg-student.png`, `07-klassevaeg.png` |
| Slettet lager og separat profil | Holdt. Klasse, 28 elever, regler, gemt hold, normalside, tavle og lektion kom tilbage | `08-efter-lager-slettet.png`, `08-grupper-efter-lager.png`, `08-normalsider-efter-lager.png` |
| Staging-genstart | Holdt. Kun staging-tjenesten blev genstartet. Data kom tilbage | `09-efter-genstart.png`, `09-grupper-efter-genstart.png`, `09-normalsider-efter-genstart.png` |
| Lærer B afvises | Holdt. B så tomt rum. `GET /api/workspace?workspaceId=` med A’s id returnerede B’s eget tomme workspace | `10-laerer-b-dash.png`, `10-laerer-b-grupper.png`, `10-laerer-b-normalsider.png` |

`GET /api/workspace` for lærer A efter genstart viste klassen `K28-1798480850765` med 28 elever, normalsiden `Normalside KONTROL-P0-1798480850765`, reglen `da-2400-chars`, tavlerne `Godmorgen` og `Tavle KONTROL-P0-1798480850765` samt lektionen `Lektion KONTROL-P0-1798480850765`.

P0-milepælens datasti kan stå som **uafhængigt efterprøvet** på denne staging-build. Det gør ikke platformen færdig.

## Normalsideregel

Den viste standardregel er **2400 anslag inklusive mellemrum**.

- Synlig tekst: «Dansk standard: 1 ns = 2.400 anslag inklusive mellemrum»
- Facit for kontrolteksten: `46 ÷ 2400` = `0.019 ns`
- Tællere: 46 anslag med mellemrum, 43 uden, 26 bogstaver, 4 ord
- API: `normalPageRule: "da-2400-chars"`
- 1300-bogstaversreglen er ikke den viste standard. Den findes som valgbar ældre regel i kilden, men blev ikke brugt i facit her

`PRODUCT_SPECIFICATION.md` siger nu også 2.400 anslag inklusive mellemrum som dansk standard. Baseline-kontrollen tidligere samme dag så spec og UI som uenige; den skrevne spec matcher nu den viste standard.

## Fund der stadig fælder accept

### F1 — Gæsteklasse forsvinder ved login på eksisterende konto

- **Alvorlighed:** Høj. Datatab.
- **Forudsætninger:** Gæst uden konto. Eksisterende lærer B uden klasser.
- **Brugerhandlinger:** Opret gæsteklasse `GAESTB-1798480850765` med to elever. Log ind som lærer B. Åbn Mit rum.
- **Forventet:** Gæsteklassen flyttes til kontoen, eller læreren bliver spurgt før noget kasseres.
- **Faktisk:** Dashboard viser «Ingen klasser eller lektioner endnu». Klassen er væk. Status `Gemt`. Ingen advarsel.
- **Modsætning:** Login på ny lærer C beholdt gæsteklassen `GAEST-1798480850765`.
- **Screenshot:** `docs/screenshots/eduars-control-p0/12-gaest-foer-eksisterende.png`, `12-gaest-efter-eksisterende-login.png`, `12-gaest-ny-konto.png`

### F2 — Tysk, svensk og norsk lader brødteksten stå på dansk

- **Alvorlighed:** Høj for sprogkrav. Hvis fladen bliver på dansk, er det en fejl.
- **Forudsætninger:** Logget ind lærer A med klasse.
- **Brugerhandlinger:** Skift sprog til Deutsch, Svenska, Norsk.
- **Forventet:** Dashboard og handlinger følger valgt sprog, eller en ærlig mangel uden at påstå oversættelse.
- **Faktisk:** Skallen skifter delvist (`Werkzeuge`, `Verktyg`, `Verktøy`, dato, `Klassenmodus`). Banneret siger, at oversættelsen ikke er færdig. Brødteksten bliver dansk: «Mit undervisningsrum», «Start eller fortsæt lektion», «Åbn værktøjsbiblioteket», «Klar til timen», «Åbn tavlen», «Gemt», «Mit rum». Temaetiketter som «Studio · mellemtrin» bliver stående.
- **Screenshot:** `docs/screenshots/eduars-control-p0/11-sprog-de.png`, `11-sprog-sv.png`, `11-sprog-nb.png`

### F3 — Tom konto viser «Min klasse» og «Godmorgen»

- **Alvorlighed:** Middel. Tom tilstand opfinder indhold.
- **Forudsætninger:** Ny logget ind lærer A uden klasser.
- **Brugerhandlinger:** Åbn Mit rum og Tavle.
- **Forventet:** Ingen klasse opfindes. Tavle er tom eller tydeligt en skabelon.
- **Faktisk:** Toppen siger «Min klasse», mens listen siger «Ingen klasser endnu». Tavlen «Godmorgen» har «Godmorgen, klassen!», tjekliste «Find bogen frem / Skriv dato / Læs opgaven» og dagsplan. Samme mønster ses hos lærer B.
- **Screenshot:** `docs/screenshots/eduars-control-p0/02-tom-konto-dash.png`, `02-tom-konto-tavle.png`, `10-laerer-b-dash.png`

### F4 — Mobilheader ved 390 px skjuler klasse og tema

- **Alvorlighed:** Middel. Læreren kan ikke skifte klasse fra toppen.
- **Forudsætninger:** Logget ind lærer A. Viewport 390×844. Dansk UI.
- **Brugerhandlinger:** Åbn Mit rum og Grupper.
- **Forventet:** Klassevælger og tema kan bruges.
- **Faktisk:** Synlig header har sprog, `Gemt`, afkortet e-mail `co` og Klassetilstand. Klasseknappen ligger uden for skærmen (`x: -398`). Tema er ikke synligt. Handlingsknapper klippes. Klassenavnet kan stadig læses nede i listen, men ikke skiftes i toppen. På Grupper stables hele værkstedet i én smal kolonne.
- **Screenshot:** `docs/screenshots/eduars-control-p0/13-mobil-390-dansk-header.png`, `13-mobil-390-dansk-dash.png`, `13-mobil-390-dansk-grupper.png`

### F5 — Header klipper konto og limer dato på menu

- **Alvorlighed:** Lav. Visuel fejl, også på desktop.
- **Faktisk:** E-mail vises som `control.p…` eller `control.p0.a.17…`. Gæsteknappen bliver `Lo…`. Dato står klistret på `Værktøjer`.
- **Screenshot:** `docs/screenshots/eduars-control-p0/03-klasse-28.png`, `12-gaest-foer-login.png`

## Genstart

Kontrollen kunne genstarte kun staging:

```text
ssh -o BatchMode=yes evo 'systemctl restart eduars-platform-staging.service'
```

Efter genstart: health `ok`, samme build, lærer A’s data tilbage efter slettet lager og ny profil. Produktionsservicen `eduars-com-ssr` forblev `inactive`. Ingen andre tjenester blev genstartet. Secrets blev ikke læst.

## Konklusion efter første kørsel

**Platformen godkendes ikke. Den er ikke release ready.**

P0-datastien holdt i denne uafhængige kørsel: autentificeret lærer, 28 elever, grupperegler, gemt sammensætning, normalsider, tavle, lektion, quiz med elevsvar, klassevæg med elevseddel, slettet lager, separat profil, staging-genstart og afvisning af lærer B.

Samtidig fælder fire tidligere kontrolfund stadig: gæsteklasse der forsvinder ved login på eksisterende konto, tom konto med «Min klasse» og «Godmorgen», mobilheader ved 390 px, og tysk/svensk/norsk hvor brødteksten bliver på dansk.

Ingen kode er rettet. Ingen commit. Ingen produktionsændring.

## Gentest efter påståede rettelser

28. december 2026, aften. Samme uafhængige kontrol. Ingen kode rettet.

P0-agenten påstod, at fem fund var rettet. Staging var skiftet til `/assets/index-CgJzZfg2.js`. Health var `ok` og `db: true`. Produktion og secrets er ikke rørt.

Nye konti: `control.p0.d.1798481220538@example.test`, `control.p0.e.1798481220538@example.test`. Isoleret Chrome. Udviklerkonti er ikke brugt.

### Hvad kontrollen gjorde i gentesten

1. Oprettede lærer D, loggede ind, loggede ud, så kontoen havde et snapshot.
2. Oprettede som gæst klassen `GAEST-1798481220538` og loggede ind som D.
3. Gemte gæsteklassen på kontoen. Gentog med en ny gæsteklasse og valgte at kassere gæstearbejdet.
4. Oprettede tom lærer E og åbnede Mit rum og Tavle.
5. Skrev normalsidetekst, skiftede fra 2400 til 1300 og læste facit.
6. Åbnede Mit rum ved 390 px og klikkede klasse og tema.
7. Skiftede til Deutsch, Svenska og Norsk på dashboard, grupper, normalsider og tavle.
8. Slettede lager og loggede ind igen som E. Loggede også ind som den tidligere kontrol-lærer A og fandt `K28-1798480850765`.

### G1 — Gæsteklasse ved login på eksisterende konto

- **Påstand:** Klassen forsvinder ikke uden valg. Status siger ikke Gemt før valg. Læreren kan gemme gæsteklassen.
- **Resultat:** Holdt.
- **Faktisk:** Efter login vistes dialogen «Gæstens klasse er ikke gemt på kontoen». Status var `Ikke gemt — vælg først`. Klassen `GAEST-1798481220538` stod stadig på dashboard. «Gem gæstens klasse på kontoen» lagde klassen på D’s konto, og status blev `Gemt`. Andet login med ny gæsteklasse og «Behold kontoens data og kassér gæstearbejdet» beholdt den allerede gemte klasse og kasserede den nye gæsteklasse.
- **Screenshot:** `docs/screenshots/eduars-control-p0-gentest/01-gaest-foer-login.png`, `01-gaest-efter-login-valg.png`, `01-gaest-efter-gem.png`, `01-gaest-efter-kasser.png`
- **Første fund F1** gjaldt build `/assets/index-C7_RFR1V.js`. På den nye build er datatabet uden valg ikke genskabt.

### G2 — Tom konto

- **Påstand:** «Min klasse» og udfyldt «Godmorgen» vises ikke som lærerens data.
- **Resultat:** Holdt for en ny tom konto.
- **Faktisk:** Toppen siger «Ingen klasse». Listen siger «Ingen klasser endnu» og «Ingen tavler endnu». Tavlen siger «Ingen tavle endnu» og har kun «Ny tavle».
- **Screenshot:** `docs/screenshots/eduars-control-p0-gentest/02-tom-konto-dash.png`, `02-tom-konto-tavle.png`
- Den tidligere konto A har stadig tavlen «Godmorgen», fordi den blev gemt på kontoen i første kørsel. Det er gemt data, ikke en ny opfindelse på tom konto. Se `06-persist-tidligere-klasse.png`.

### G3 — Normalsider 2400 og 1300

- **Påstand:** De to regler vises hver for sig, og facit skifter.
- **Resultat:** Holdt.
- **Faktisk:** Standard er «Dansk standard: 1 ns = 2.400 anslag inklusive mellemrum». Facit `35 ÷ 2400` = `0.015 ns`. Efter skift: «Gammel regel: 1 ns = 1.300 bogstaver. Mellemrum, tal og tegn tæller ikke». Facit `10 ÷ 1300` = `0.008 ns`. Teksten siger, at 1.300 bogstaver og 2.400 anslag ikke blandes.
- **Screenshot:** `docs/screenshots/eduars-control-p0-gentest/03-normalsider-2400.png`, `03-normalsider-1300.png`

### G4 — Mobilheader ved 390 px

- **Påstand:** Klasse og tema kan nås.
- **Resultat:** Holdt for klasse og tema.
- **Faktisk:** Klasseknappen `P0R-1798481220538` ligger på skærmen (`x: 24`) og åbner klassedialogen. Tema `Studio · mellemtrin` og sprog kan vælges. Headeren ombrydes i flere rækker.
- **Rest:** Handlingsknapperne «Start eller fortsæt lektion» og «Åbn værktøjsbiblioteket» klippes stadig i højre side. Det er ikke det oprindelige fund om skjult klasse og tema.
- **Screenshot:** `docs/screenshots/eduars-control-p0-gentest/04-mobil-390-header.png`, `04-mobil-390-dash.png`, `04-mobil-390-grupper.png`

### G5 — Tysk, svensk og norsk

- **Påstand:** Kontrollen skal sige, hvilke flader der er oversat, og hvilke der bliver på dansk.
- **Resultat:** Delvist. Dashboard er ikke længere dansk brødtekst. Sprogene er ikke færdige.
- **Banner:** Alle tre sprog viser ærligt, at oversættelsen ikke er færdig.
- **Deutsch:** Dashboard, grupper, normalsider og tom tavle er oversat. Temaetiketter står stadig som «Playful · indskoling», «Studio · mellemtrin», «Focus · udskoling».
- **Svenska:** Dashboard og tom tavle er oversat. Grupper er overvejende svenske, men overskriften «Elever i dag» er dansk form. Temaetiketter er danske. Normalsider er overvejende svenske; «Din tekst» og «Uden titel» står tilbage.
- **Norsk:** Dashboard er oversat. Grupper har stadig «Bland grupper», «Elever i dag» og «Sammen». Normalsider har «Din tekst», «Nytt dokument» og «Valgt normalsideregel». Tavlen er overvejende norsk, men knappen hedder «Ny tavle». Temaetiketter er danske.
- **Screenshot:** `docs/screenshots/eduars-control-p0-gentest/05-sprog-de-dash.png`, `05-sprog-de-grupper.png`, `05-sprog-de-normalsider.png`, `05-sprog-de-tavle.png`, `05-sprog-sv-dash.png`, `05-sprog-sv-grupper.png`, `05-sprog-sv-normalsider.png`, `05-sprog-sv-tavle.png`, `05-sprog-nb-dash.png`, `05-sprog-nb-grupper.png`, `05-sprog-nb-normalsider.png`, `05-sprog-nb-tavle.png`

Dansk brødtekst på grupper og normalsider under norsk, og blandede svenske gruppeetiketter, er stadig ikke et færdigt sprog. Banneret gør manglen ærlig. Det lukker ikke sprogkravet.

### G6 — P0-datasti efter rettelserne

- **Resultat:** Holdt.
- Ny klasse `P0R-1798481220538` kom tilbage efter slettet lager og nyt login som E.
- Tidligere klasse `K28-1798480850765` med 28 elever, tavler og lektion kom tilbage efter slettet lager og nyt login som A.
- **Screenshot:** `docs/screenshots/eduars-control-p0-gentest/06-persist-ny-konto.png`, `06-persist-tidligere-klasse.png`

### Stadig åbne fund efter gentest

- Sprog: tysk, svensk og norsk er ikke færdige. Temaetiketter er danske. Norsk grupper og normalsider har danske strenge. Svensk grupper har «Elever i dag».
- Mobil: klasse og tema kan nås, men primære handlingsknapper klippes ved 390 px.
- Header klipper stadig e-mail og gæstens «Log ind», og dato kan stå tæt på menuen.
- Den gamle konto A bærer stadig den tidligere gemte «Godmorgen»-tavle.

## Samlet konklusion efter gentest

**Platformen godkendes ikke. Den er ikke release ready.**

På build `/assets/index-CgJzZfg2.js` holdt fire af de fem påståede rettelser i denne uafhængige gentest: gæsteklasse kræver valg og kan gemmes, tom konto opfinder ikke «Min klasse» eller «Godmorgen», normalsider skelner 2400 og 1300, og klasse plus tema kan nås ved 390 px. P0-datastien holdt stadig.

Sprogskiftet er forbedret, men tysk, svensk og norsk er ikke færdige sprog. Dansk brødtekst står stadig på flere flader.

Ingen kode er rettet. Ingen commit. Ingen produktionsændring.
