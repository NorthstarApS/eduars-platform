# Eduars Product Maturity Registry

28. december 2026. Dette register sætter kun et niveau, når en kontrolrapport eller et testartefakt dokumenterer det. Manglende dokumentation står som **UNVERIFIED**.

Ejerens foreløbige 1–6-vurdering er ikke brugt som målt fakta. Den vurdering byggede ikke på ejerens egen staging-gennemgang.

Der er ingen samlet færdiggørelsesprocent. Platformen er **ikke** release ready. `docs/EDUARS_CONTROL_P0.md` godkender ikke platformen.

## Niveauer, kumulative

| Niveau | Navn | Krav i dette register |
|---|---|---|
| 1 | Eksisterer | Et kontrol- eller testartefakt har åbnet eller navngivet modulet |
| 2 | Fungerer | Komplet brugerhandling med faktiske data, dokumenteret for en autentificeret lærer. Gæst «Kun lokalt» tæller ikke |
| 3 | Husker | Reload, browserlukning, slettet lager, anden profil og staging-genstart er alle dokumenteret for modulets data |
| 4 | Beskytter | Ejerskab og adgangskontrol er dokumenteret for modulets data |
| 5 | Professionelt | Professionel kvalitet er dokumenteret som opfyldt. Åbne sprog-, mobil- eller visuelle fund blokerer |
| 6 | Releaseklart | Kun efter uafhængig QA, der godkender release |

Et højere niveau tildeles kun, når alle lavere niveauer også er dokumenteret.

Kontrolrapport og testartefakt tæller begge. Gæst «Kun lokalt» kan dokumentere niveau 1. Niveau 2 kræver autentificeret lærer og faktiske data. Niveau 3 kræver alle fem huske-punkter. Reload må gerne stå i et testartefakt. Niveau 6 kræver uafhængig QA-godkendelse. Den findes ikke.

## Tælling

| Niveau | Antal moduler |
|---|---|
| 1 Eksisterer | 14 |
| 2 Fungerer | 18 |
| 3 Husker | 0 |
| 4 Beskytter | 7 |
| 5 Professionelt | 0 |
| 6 Releaseklart | 0 |
| UNVERIFIED | 1 |
| Moduler i alt | 40 |

Ingen modul står på 5 eller 6. Ingen samlet procent.

## Fælles QA-status

Seneste uafhængige kontrol: `docs/EDUARS_CONTROL_P0.md`, 28. december 2026, inkl. gentest samme aften. Konklusion: platformen godkendes ikke og er ikke release ready. Ingen modul er QA-godkendt til niveau 6.

## Register

### konto — Konto og login

- **Niveau:** 4
- **Manglende kriterier:** Professionelt. Releaseklart efter uafhængig QA.
- **Datakilde:** `docs/EDUARS_CONTROL_P0.md` (ny lærer, bekræftet e-mail, login, browserlukning, separat profil, staging-genstart). `docs/EDUARS_CONTROL_BASELINE.md` (ubekræftet login afvist). `EDUARS_FUNCTIONAL_AUDIT.md` (reload og logout/login).
- **Kendte fejl:** Baseline F8: loginfejl `Email not verified` var ikke dansk. Entitlement-udløb er ikke kørt som selvstændig rejse (`EDUARS_FUNCTIONAL_AUDIT.md`).
- **Seneste test:** 28. december 2026, uafhængig P0-kontrol og gentest.
- **QA-status:** Ikke godkendt.
- **Næste opgave:** Luk professionelle kontomangler, og lad uafhængig QA godkende før niveau 6.

### klasser — Klasser og elever

- **Niveau:** 4
- **Manglende kriterier:** Professionelt. Releaseklart efter uafhængig QA.
- **Datakilde:** `docs/EDUARS_CONTROL_P0.md`: klasse `K28-1798480850765` med 28 elever; data kom tilbage efter slettet lager, separat profil og staging-genstart. Lærer B så tomt rum. `EDUARS_FUNCTIONAL_AUDIT.md`: reload holdt. `docs/p0-regression-staging.json`: logout/login bevarede klassen.
- **Kendte fejl:** Ingen ny klassetabsfejl i gentesten. Gæsteklasse er et andet modul.
- **Seneste test:** 28. december 2026, P0-kontrol.
- **QA-status:** Ikke godkendt.
- **Næste opgave:** Uafhængig QA gentager klasse-rejsen på aktuel build før niveau 6.

### gaest — Gæsteklasse ved login

- **Niveau:** 2
- **Manglende kriterier:** Fuld huske-rejse efter gemt gæsteklasse. Professionelt. Releaseklart.
- **Datakilde:** `docs/EDUARS_CONTROL_P0.md` gentest G1: dialog, status `Ikke gemt — vælg først`, gem og kassér. `docs/screenshots/kontrol-aabne-fund-staging/report.json`.
- **Kendte fejl:** Første P0-kørsel F1 tabte gæsteklassen på build `index-C7_RFR1V.js`. Gentesten på `index-CgJzZfg2.js` genskabte ikke det tab uden valg.
- **Seneste test:** 28. december 2026, P0-gentest.
- **QA-status:** Ikke godkendt.
- **Næste opgave:** Uafhængig QA gentager gæst til eksisterende konto med to bevarede datasæt.

### i18n — Sprog de/sv/nb

- **Niveau:** 2
- **Manglende kriterier:** Færdige oversættelser. Professionelt. Releaseklart.
- **Datakilde:** `docs/EDUARS_CONTROL_P0.md` G5. `EDUARS_I18N_COVERAGE.md`.
- **Kendte fejl:** Tysk, svensk og norsk er ikke færdige. Temaetiketter er danske. Norsk grupper og normalsider har danske strenge. Svensk grupper har «Elever i dag». Banneret gør manglen ærlig og lukker ikke sprogkravet.
- **Seneste test:** 28. december 2026, P0-gentest.
- **QA-status:** Ikke godkendt.
- **Næste opgave:** Færdiggør de/sv/nb uden dansk fallback på de flader, kontrollen stadig finder.

### hub — Værktøjshub

- **Niveau:** 1
- **Manglende kriterier:** Autentificeret komplet hub-handling med faktiske data. Husker. Beskytter. Professionelt. Releaseklart.
- **Datakilde:** `MODULE_REGISTRY.md` og `docs/screenshots/audit-hub-bibliotek.png`. Beviset er gæstesession «Kun lokalt» på `127.0.0.1:4177`.
- **Kendte fejl:** Gæstebevis tæller ikke som permanent produktfunktion (`EDUARS_PRODUCT_MATRIX.md`).
- **Seneste test:** 28. december 2026, gæsteaudit i modulregistret.
- **QA-status:** Ikke godkendt.
- **Næste opgave:** Åbn hubben som autentificeret lærer på staging og dokumentér listen mod lærerens egne data.

### shell — Klasseskal, tema, sprog, klasse

- **Niveau:** 4
- **Manglende kriterier:** Professionelt: mobilklip, headerklip og ufærdige sprog. Releaseklart.
- **Datakilde:** `docs/EDUARS_CONTROL_P0.md` og gentest G4. `docs/screenshots/kontrol-aabne-fund-staging/report.json`.
- **Kendte fejl:** Primære handlingsknapper klippes ved 390 px. Header klipper e-mail og gæstens «Log ind». Temaetiketter forbliver danske ved sprogskift.
- **Seneste test:** 28. december 2026, P0-gentest.
- **QA-status:** Ikke godkendt.
- **Næste opgave:** Luk mobilklip og headerklip, og gentest 390 px uafhængigt.

### numio — Numio-indgang

- **Niveau:** 2
- **Manglende kriterier:** Husker for Numio-konfiguration. Beskytter. Professionelt. Releaseklart.
- **Datakilde:** `docs/control-independent.json`: lommeregner viste `20`, pen aktiv. HTTP 200 alene er ikke brugt som bevis. `docs/acceptance-ak.json` K for Numio er kun status 200 og tæller ikke.
- **Kendte fejl:** Produktmatricen: Numio er bevaret, ikke udvidet i P0.
- **Seneste test:** 28. december 2026, `docs/control-independent.json`.
- **QA-status:** Ikke godkendt.
- **Næste opgave:** Dokumentér Numio-handling, huske og læreradskillelse på staging.

### timer — Tidstager

- **Niveau:** 2
- **Manglende kriterier:** Husker. Beskytter. Professionelt. Releaseklart.
- **Datakilde:** `docs/p0-regression-staging.json`: stationer viste Elev01–Elev28. `docs/acceptance-ak.json` K: Start og Pause.
- **Kendte fejl:** `MODULE_REGISTRY.md` testede kun gæst. Timer-gendannelse efter afbrydelse er ikke dokumenteret som selvstændig rejse.
- **Seneste test:** 28. december 2026, staging-regression og accept K.
- **QA-status:** Ikke godkendt.
- **Næste opgave:** Dokumentér timerens faktiske tilstand efter reload, slettet lager og staging-genstart.

### brainbreak — Brain Break

- **Niveau:** 2
- **Manglende kriterier:** Alle fem huske-punkter. Beskytter. Professionelt. Releaseklart.
- **Datakilde:** `docs/p0-regression-staging.json`: 114 i listen. `docs/control-persist-retest.json`: favorit overlevede. `docs/acceptance-ak.json` K: drej.
- **Kendte fejl:** Første `docs/control-independent.json` persistens noterede video og tjekliste som tabt; senere persist-retest fandt favorit igen. Fuld fempunkts huske mangler.
- **Seneste test:** 28. december 2026, persist-retest og staging-regression.
- **QA-status:** Ikke godkendt.
- **Næste opgave:** Kør de fem huske-punkter for favoritter som autentificeret lærer.

### groups — Grupper

- **Niveau:** 4
- **Manglende kriterier:** Professionelt. Releaseklart. Baseline F5 er ikke lukket som selvstændigt gentestpunkt.
- **Datakilde:** `docs/EDUARS_CONTROL_P0.md`: regler, gemt hold, slettet lager, separat profil, staging-genstart, lærer B afvist. `docs/p0-regression-staging.json`: 10/20/35 og umulige regler. `docs/control-persist-retest.json`: grupper overlevede.
- **Kendte fejl:** Baseline F5: umærket afkrydsning og tavs gem-knap. Gentesten lukkede ikke F5 som selvstændigt punkt. En tidligere samling-kørsel, `docs/screenshots/samling-20261228/staging-report-2.json`, havde `rules-survive-storage-clear: false`. Senere uafhængig P0-kontrol fandt reglerne igen efter slettet lager.
- **Seneste test:** 28. december 2026, P0-kontrol.
- **QA-status:** Ikke godkendt.
- **Næste opgave:** Uafhængig QA gentager grupperegler efter slettet lager på aktuel build.

### seating — Pladsplan

- **Niveau:** 2
- **Manglende kriterier:** Husker. Beskytter. Professionelt. Releaseklart.
- **Datakilde:** `docs/acceptance-ak.json` K: gitter og fordel efter regler, 20 borde. Gæsteaudit i `MODULE_REGISTRY.md` tæller ikke alene.
- **Kendte fejl:** Persistens af pladsplan på tværs af slettet lager og staging-genstart er ikke dokumenteret i P0-kontrollen.
- **Seneste test:** 28. december 2026, accept K.
- **QA-status:** Ikke godkendt.
- **Næste opgave:** Dokumentér gemt pladsplan efter de fem huske-punkter og lærer B-afvisning.

### bookshelf — Boghylden

- **Niveau:** 2
- **Manglende kriterier:** Husker. Beskytter. Professionelt. Releaseklart.
- **Datakilde:** `docs/acceptance-ak.json` K: bog «Den blå bog» tilføjet.
- **Kendte fejl:** Ingen P0-kontrol af boghylde efter staging-genstart.
- **Seneste test:** 28. december 2026, accept K.
- **QA-status:** Ikke godkendt.
- **Næste opgave:** Dokumentér gemt bog og læsemål efter huske-rejsen.

### typing — Skriveræs

- **Niveau:** 2
- **Manglende kriterier:** Husker. Beskytter. Professionelt. Releaseklart.
- **Datakilde:** `docs/p0-regression-staging.json`: 1 køretøj uden elever. `docs/acceptance-ak.json` K: skrev «Vinden».
- **Kendte fejl:** Ingen dokumenteret persistens af skriveræs-fremgang efter staging-genstart.
- **Seneste test:** 28. december 2026, staging-regression.
- **QA-status:** Ikke godkendt.
- **Næste opgave:** Dokumentér klasseræs med faktiske elever og huske efter genstart.

### video — Videovisning

- **Niveau:** 2
- **Manglende kriterier:** Alle fem huske-punkter. Beskytter. Professionelt. Releaseklart.
- **Datakilde:** `docs/acceptance-ak.json` K: demoklip afspillet. `docs/control-persist-retest.json`: titel og link overlevede.
- **Kendte fejl:** Første `docs/control-independent.json` persistens: video overlevede ikke. Spørgsmål før/under/efter er ikke dokumenteret i P0-kontrollen.
- **Seneste test:** 28. december 2026, persist-retest.
- **QA-status:** Ikke godkendt.
- **Næste opgave:** Gentest videospørgsmål og de fem huske-punkter.

### namewheel — Navnehjul

- **Niveau:** 2
- **Manglende kriterier:** Husker. Beskytter. Professionelt. Releaseklart.
- **Datakilde:** `docs/control-independent.json`: drej gav «Cille», 1/5.
- **Kendte fejl:** Accept K viste hjul-labels; det er ikke et huske-bevis.
- **Seneste test:** 28. december 2026, control-independent.
- **QA-status:** Ikke godkendt.
- **Næste opgave:** Dokumentér udeladelse af trukne navne og huske, hvis værktøjet gemmer træk.

### board — Tavle

- **Niveau:** 4
- **Manglende kriterier:** Professionelt: 1920-bredde. Releaseklart.
- **Datakilde:** `docs/EDUARS_CONTROL_P0.md`: tavle oprettet; tavler kom tilbage efter slettet lager og staging-genstart. `docs/p0-regression-staging.json`: dashboard åbner rigtig tavle, synlig tegning. `MODULE_REGISTRY.md` gæstereload tæller ikke alene; P0-kontrollen er kilden.
- **Kendte fejl:** `EDUARS_FUNCTIONAL_AUDIT.md`: tavlen fylder ikke 1920 i bredden. `EDUARS_RELEASE_READINESS.md`: 1920-tavle og lektionsklip er uløste. Gentest G2: tom konto opfinder ikke længere «Godmorgen».
- **Seneste test:** 28. december 2026, P0-kontrol.
- **QA-status:** Ikke godkendt.
- **Næste opgave:** Luk 1920-layoutet, og lad uafhængig QA genteste tavlen.

### quiz — Klassequiz

- **Niveau:** 2
- **Manglende kriterier:** Alle fem huske-punkter. Fuld beskyttelse af quizdata. Professionelt. Releaseklart.
- **Datakilde:** `docs/EDUARS_CONTROL_P0.md`: elev `ElevQuizCtrl` sendte svar; læreren så `Svar: 1`. `docs/control-independent.json`.
- **Kendte fejl:** P0-kontrollen genfandt workspace-data efter genstart; quizrapport efter de fem huske-punkter er ikke et selvstændigt uafhængigt punkt.
- **Seneste test:** 28. december 2026, P0-kontrol.
- **QA-status:** Ikke godkendt.
- **Næste opgave:** Dokumentér gemt quiz og elevsvar efter reload, slettet lager, anden profil og staging-genstart.

### wall — Klassevæg

- **Niveau:** 2
- **Manglende kriterier:** Alle fem huske-punkter som ét uafhængigt sæt. Professionelt. Releaseklart.
- **Datakilde:** `docs/EDUARS_CONTROL_P0.md`: elevseddel under Afventer. `docs/p0-regression-staging.json`: væg overlever reload. `docs/p1-staging.json`: realtime overlever procesgenstart, samme kode, seddel synlig.
- **Kendte fejl:** Reload og procesgenstart står i udviklerartefakter. Browserlukning, slettet lager og anden profil for vægsedlen er ikke samlet i den uafhængige P0-rapport.
- **Seneste test:** 28. december 2026, P0-kontrol og p1-staging.
- **QA-status:** Ikke godkendt.
- **Næste opgave:** Uafhængig huske-rejse for vægsedlen gennem alle fem punkter.

### normalsider — Normalsider

- **Niveau:** 4
- **Manglende kriterier:** Professionelt. Releaseklart. PDF med CID-fonte.
- **Datakilde:** `docs/EDUARS_CONTROL_P0.md`: normalsidetekst gemt; 2400-regel; efter lager-slet og genstart. Lærer B så ikke A’s normalsider. Gentest G3: 2400 og 1300 skifter facit. `docs/p0-regression-staging.json`: eksport, slet, gendan. `EDUARS_FUNCTIONAL_AUDIT.md`: reload holdt.
- **Kendte fejl:** `MODULE_REGISTRY.md`: CID-fonte mangler. Accept K viste stadig `39 ÷ 1.300` i ét artefakt; senere gentest dokumenterede 2400 som standard.
- **Seneste test:** 28. december 2026, P0-gentest.
- **QA-status:** Ikke godkendt.
- **Næste opgave:** Tilføj CID-fonte, og lad uafhængig QA genteste normalsider.

### lessons — Lektionsflow

- **Niveau:** 4
- **Manglende kriterier:** Professionelt. Releaseklart.
- **Datakilde:** `docs/EDUARS_CONTROL_P0.md`: lektion oprettet og startet; lektion kom tilbage efter slettet lager og staging-genstart. `docs/p1-staging.json`: «P0 lektion» genfundet efter staging-genstart. `docs/acceptance-c-j.json` C: lektioner efter staging-genstart.
- **Kendte fejl:** Lektionsvisning og 1920-klip står som uløste i release-readiness.
- **Seneste test:** 28. december 2026, P0-kontrol.
- **QA-status:** Ikke godkendt.
- **Næste opgave:** Luk lektionsklip, og lad uafhængig QA genteste lektionsflow.

### week — Ugeplan

- **Niveau:** 1
- **Manglende kriterier:** Autentificeret komplet handling. Husker. Beskytter. Professionelt. Releaseklart.
- **Datakilde:** `MODULE_REGISTRY.md` og `docs/screenshots/audit-ugeplan-start.png`. Gæstesession «Kun lokalt».
- **Kendte fejl:** Gæstebevis tæller ikke som permanent funktion.
- **Seneste test:** 28. december 2026, gæsteaudit.
- **QA-status:** Ikke godkendt.
- **Næste opgave:** Tildel og start en uge som autentificeret lærer på staging.

### join — Elev-join

- **Niveau:** 2
- **Manglende kriterier:** Husker. Beskytter ud over kode-join. Professionelt. Releaseklart.
- **Datakilde:** `docs/EDUARS_CONTROL_P0.md`: elever deltog i quiz og væg i separat browser. `docs/acceptance-ak.json` H: 35 elever, reconnect.
- **Kendte fejl:** `DEVELOPMENT_BACKLOG.md`: elev-join følger ikke andet sprog end dansk. 35-klienttesten er et udviklerartefakt, ikke uafhængig QA-godkendelse.
- **Seneste test:** 28. december 2026, P0-kontrol.
- **QA-status:** Ikke godkendt.
- **Næste opgave:** Uafhængig join-test med reconnect og afvisning af fremmed rum.

### rooms — Live-rum persistens

- **Niveau:** 1
- **Manglende kriterier:** Autentificeret komplet rum-rejse ud over enkelte værktøjer. Fuldt huske-sæt. Beskytter. Professionelt. Releaseklart.
- **Datakilde:** `MODULE_REGISTRY.md`: afstemning genoptaget efter navigation; lager lokalt på én maskine. `EDUARS_PERSISTENCE_MATRIX.md` beskriver Postgres live-tabeller, men det er arkitektur, ikke en modul-test.
- **Kendte fejl:** Flersproces-realtime er ikke kørt (`EDUARS_FUNCTIONAL_AUDIT.md`). Gæst uden rum-håndtag får ikke serverens seneste rum.
- **Seneste test:** 28. december 2026, modulregister og persistensmatrix.
- **QA-status:** Ikke godkendt.
- **Næste opgave:** Dokumentér live-rum efter staging-genstart for mere end ét værktøj, uafhængigt.

### noise — Lydmåler

- **Niveau:** 2
- **Manglende kriterier:** Husker gælder ikke måleværdi, fordi målingen efter dokumentationen ikke gemmes. Beskytter. Professionelt. Releaseklart.
- **Datakilde:** `docs/p1-staging.json`: idle, measuring, stop, uden optagelse. `docs/control-independent.json`: måleren viste Roligt, ingen audio-requests.
- **Kendte fejl:** Gæsteaudit fik mikrofon nægtet. Senere staging-artefakter målte niveau.
- **Seneste test:** 28. december 2026, p1-staging og control-independent.
- **QA-status:** Ikke godkendt.
- **Næste opgave:** Gentest at ingen lyd gemmes eller sendes, som autentificeret lærer.

### traffic — Trafiklys

- **Niveau:** 1
- **Manglende kriterier:** Autentificeret komplet handling. Husker. Beskytter. Professionelt. Releaseklart.
- **Datakilde:** `MODULE_REGISTRY.md` og `docs/screenshots/audit-trafiklys.png`. Gæst «Kun lokalt».
- **Kendte fejl:** Ingen staging-kontrol med autentificeret lærer i de læste rapporter.
- **Seneste test:** 28. december 2026, gæsteaudit.
- **QA-status:** Ikke godkendt.
- **Næste opgave:** Sæt trafiklys som autentificeret lærer og dokumentér huske, hvis tilstanden gemmes.

### checklist — Tjekliste

- **Niveau:** 2
- **Manglende kriterier:** Alle fem huske-punkter. Beskytter. Professionelt. Releaseklart.
- **Datakilde:** `docs/control-persist-retest.json`: `checklistSurvived: true`.
- **Kendte fejl:** Første `docs/control-independent.json`: `checklistSurvived: false`. Gæsteaudit reload tæller ikke alene.
- **Seneste test:** 28. december 2026, persist-retest.
- **QA-status:** Ikke godkendt.
- **Næste opgave:** Kør de fem huske-punkter for tjeklisten efter den tidligere tabte persistens.

### talk — Taleliste

- **Niveau:** 1
- **Manglende kriterier:** Autentificeret komplet handling. Husker. Beskytter. Professionelt. Releaseklart.
- **Datakilde:** `MODULE_REGISTRY.md`: Alma → Næste → Bertil. Gæst «Kun lokalt». Intet screenshot navngivet i registret.
- **Kendte fejl:** Ingen staging-kontrolartefakt i de læste JSON-rapporter.
- **Seneste test:** 28. december 2026, gæsteaudit.
- **QA-status:** Ikke godkendt.
- **Næste opgave:** Kør talelisten som autentificeret lærer med klassens navne.

### poll — Afstemning

- **Niveau:** 2
- **Manglende kriterier:** Alle fem huske-punkter. Professionelt. Releaseklart.
- **Datakilde:** `docs/control-independent.json`: lærer så 1 stemme. `docs/p0-regression-staging.json`: samme kode efter navigation. `docs/EDUARS_CONTROL_BASELINE.md`: E genoptog ikke D’s rum.
- **Kendte fejl:** Genoptagelse efter navigation er ikke de fem huske-punkter.
- **Seneste test:** 28. december 2026, staging-regression og control-independent.
- **QA-status:** Ikke godkendt.
- **Næste opgave:** Dokumentér stemmer efter slettet lager, anden profil og staging-genstart.

### cloud — Ordsky

- **Niveau:** 2
- **Manglende kriterier:** Husker. Beskytter. Professionelt. Releaseklart.
- **Datakilde:** `docs/control-independent.json`: lærer så ordet «modigt» og eleven.
- **Kendte fejl:** Ingen dokumenteret huske-rejse for ordskyen.
- **Seneste test:** 28. december 2026, control-independent.
- **QA-status:** Ikke godkendt.
- **Næste opgave:** Dokumentér ordsky efter de fem huske-punkter.

### exit — Exit ticket

- **Niveau:** 2
- **Manglende kriterier:** Husker. Beskytter. Professionelt. Releaseklart.
- **Datakilde:** `docs/control-independent.json`: lærer så svaret «Jeg lærte at tjekke evidens».
- **Kendte fejl:** Ingen dokumenteret huske-rejse for exit ticket.
- **Seneste test:** 28. december 2026, control-independent.
- **QA-status:** Ikke godkendt.
- **Næste opgave:** Dokumentér exit-svar efter de fem huske-punkter.

### dice — Terninger

- **Niveau:** 1
- **Manglende kriterier:** Autentificeret komplet handling. Husker. Beskytter. Professionelt. Releaseklart.
- **Datakilde:** `MODULE_REGISTRY.md`: kast 4+3, sum 7. Gæst «Kun lokalt».
- **Kendte fejl:** Ingen staging-kontrolartefakt.
- **Seneste test:** 28. december 2026, gæsteaudit.
- **QA-status:** Ikke godkendt.
- **Næste opgave:** Kast som autentificeret lærer og dokumentér resultatet.

### dansk — Dansk

- **Niveau:** 1
- **Manglende kriterier:** Autentificeret komplet handling. Husker. Beskytter. Professionelt. Releaseklart.
- **Datakilde:** `MODULE_REGISTRY.md`: kat → navneord, 1/5. Gæst «Kun lokalt».
- **Kendte fejl:** Fagrum er øvelser, ikke lærebøger. Ingen autentificeret staging-kontrol.
- **Seneste test:** 28. december 2026, gæsteaudit.
- **QA-status:** Ikke godkendt.
- **Næste opgave:** Kør øvelsen som autentificeret lærer.

### sprog — Sprog

- **Niveau:** 1
- **Manglende kriterier:** Autentificeret komplet handling. Husker. Beskytter. Professionelt. Releaseklart.
- **Datakilde:** `MODULE_REGISTRY.md` og `docs/screenshots/audit-sprog-score.png`. Gæst «Kun lokalt».
- **Kendte fejl:** Ingen autentificeret staging-kontrol.
- **Seneste test:** 28. december 2026, gæsteaudit.
- **QA-status:** Ikke godkendt.
- **Næste opgave:** Kør øvelsen som autentificeret lærer.

### historie — Historie

- **Niveau:** 1
- **Manglende kriterier:** Autentificeret komplet handling. Husker. Beskytter. Professionelt. Releaseklart.
- **Datakilde:** `MODULE_REGISTRY.md` og `docs/screenshots/audit-historie-tjek.png`. Gæst «Kun lokalt».
- **Kendte fejl:** Ingen autentificeret staging-kontrol.
- **Seneste test:** 28. december 2026, gæsteaudit.
- **QA-status:** Ikke godkendt.
- **Næste opgave:** Kør øvelsen som autentificeret lærer.

### naturfag — Naturfag

- **Niveau:** 1
- **Manglende kriterier:** Autentificeret komplet handling. Husker. Beskytter. Professionelt. Releaseklart.
- **Datakilde:** `MODULE_REGISTRY.md` og `docs/screenshots/audit-naturfag-raev.png`. Gæst «Kun lokalt».
- **Kendte fejl:** Ingen autentificeret staging-kontrol.
- **Seneste test:** 28. december 2026, gæsteaudit.
- **QA-status:** Ikke godkendt.
- **Næste opgave:** Kør øvelsen som autentificeret lærer.

### geografi — Geografi

- **Niveau:** 1
- **Manglende kriterier:** Autentificeret komplet handling. Husker. Beskytter. Professionelt. Releaseklart.
- **Datakilde:** `MODULE_REGISTRY.md` og `docs/screenshots/audit-geografi-aalborg.png`. Gæst «Kun lokalt».
- **Kendte fejl:** Kortet er skematisk (`DEVELOPMENT_BACKLOG.md`).
- **Seneste test:** 28. december 2026, gæsteaudit.
- **QA-status:** Ikke godkendt.
- **Næste opgave:** Kør øvelsen som autentificeret lærer.

### musik — Musik

- **Niveau:** 1
- **Manglende kriterier:** Autentificeret komplet handling. Husker. Beskytter. Professionelt. Releaseklart.
- **Datakilde:** `MODULE_REGISTRY.md` og `docs/screenshots/audit-musik-helnode.png`. Gæst «Kun lokalt».
- **Kendte fejl:** Ingen autentificeret staging-kontrol.
- **Seneste test:** 28. december 2026, gæsteaudit.
- **QA-status:** Ikke godkendt.
- **Næste opgave:** Kør øvelsen som autentificeret lærer.

### skriv — Skriveværksted

- **Niveau:** 1
- **Manglende kriterier:** Autentificeret komplet handling. Husker ud over gæste-reload. Beskytter. Professionelt. Releaseklart.
- **Datakilde:** `MODULE_REGISTRY.md` og `docs/screenshots/audit-skriv-kladde.png`. Gæste-reload tæller ikke som niveau 3.
- **Kendte fejl:** Ingen autentificeret persistens dokumenteret i P0-kontrollen.
- **Seneste test:** 28. december 2026, gæsteaudit.
- **QA-status:** Ikke godkendt.
- **Næste opgave:** Gem en kladde som autentificeret lærer og kør de fem huske-punkter.

### landings — Offentlige værktøjssider

- **Niveau:** UNVERIFIED
- **Manglende kriterier:** Aktuel kontrol eller testartefakt. `MODULE_REGISTRY.md` siger, at canonical-tjek ikke blev genåbnet i den runde.
- **Datakilde:** `MODULE_REGISTRY.md`.
- **Kendte fejl:** Ikke genåbnet. Status kan ikke sættes.
- **Seneste test:** Ikke dokumenteret i denne runde.
- **QA-status:** Ikke godkendt. UNVERIFIED.
- **Næste opgave:** Genåbn landingssiderne og dokumentér canonical og indhold.

### subjects — Fagrum samlet

- **Niveau:** 1
- **Manglende kriterier:** Autentificeret samlet fagrumsrejse. Husker. Beskytter. Professionelt. Releaseklart.
- **Datakilde:** `MODULE_REGISTRY.md`: øvelserne virker i gæstesession; de er ikke fulde lærebøger.
- **Kendte fejl:** Samlet fagrum er ikke kørt som P0-rejse (`EDUARS_PRODUCT_MATRIX.md`: øvrige værktøjer delvist).
- **Seneste test:** 28. december 2026, gæsteaudit.
- **QA-status:** Ikke godkendt.
- **Næste opgave:** Kør hvert fagrum som autentificeret lærer; behold enkeltrækkerne ovenfor.

## Kilder læst

- `docs/EDUARS_CONTROL_P0.md`
- `docs/EDUARS_CONTROL_BASELINE.md`
- `EDUARS_RELEASE_READINESS.md`
- `EDUARS_PRODUCT_MATRIX.md`
- `EDUARS_PERSISTENCE_MATRIX.md`
- `EDUARS_FUNCTIONAL_AUDIT.md`
- `EDUARS_REGRESSION_TESTS.md`
- `MODULE_REGISTRY.md`
- `EDUARS_I18N_COVERAGE.md`
- `EDUARS_VISUAL_QA.md`
- `ACCEPTANCE_CRITERIA.md`
- `docs/p0-audit-staging.json`
- `docs/p0-regression-staging.json`
- `docs/p1-staging.json`
- `docs/control-independent.json`
- `docs/control-persist-retest.json`
- `docs/acceptance-ak.json`
- `docs/acceptance-c-j.json`
- `docs/screenshots/kontrol-aabne-fund-staging/report.json`

`PRIVACY_AND_SECURITY.md` beskriver stadig klassedata i browserlager. Den tekst er ældre end persistensmatricen og P0-kontrollen og er ikke brugt som målt niveau.
