# Eduars Control — undervisningsværktøjer

28. december 2026. Uafhængig kontrol. Platformen er **ikke godkendt**. Release er **ikke** godkendt.

Kontrollen har ikke rettet kode, ikke committet og ikke læst secrets. Produktion (`eduars.com`, port 3051) er ikke brugt. Udviklerens klasser, scripts og tidligere PASS-rapporter er ikke brugt som bevis.

## Hvad der blev testet

| Felt | Værdi |
|---|---|
| Miljø | Isoleret staging `http://127.0.0.1:4188/` via lokal tunnel |
| Stagingstatus | `/api/health` svarede `ok` og `db: true` før og efter kørslen |
| Build ved start | `/assets/index-DvGvdsvR.js` |
| Build efter skift | `/assets/index-RfwwLIZP.js` |
| Godkendelsesgrundlag | Kun den aktuelle build `/assets/index-RfwwLIZP.js` |
| Login | Ny syntetisk lærer på `@example.test`. Bekræftet e-mail via staging-link |
| Browser | Isoleret Chrome-profil. Ikke den fælles Cursor-browser |
| Lærer | `control.tools.t.1798483808498@example.test` |
| Klasse | `KTOOLS-1798483808498` med Alma, Bertil, Carla, Dina, Emil og Freja Kontrol |
| Elever i live-rum | Separate isolerede profiler. Kaldenavn uden konto |
| Kode | Ingen rettelser |

HTTP 200 er ikke brugt som bevis. Bevis er klik, reload, elevhandling i separat profil og synlig tekst på skærmen.

Staging skiftede build under navnehjulet: forbindelsen blev nulstillet, og `/assets/index-DvGvdsvR.js` blev til `/assets/index-RfwwLIZP.js`. Navnehjulet blev gentaget på den nye build. Øvrige trin er kørt på `/assets/index-RfwwLIZP.js`. Health og build var uændret ved afslutning.

## Samlet resultat

| Trin | Krav | Resultat |
|---|---|---|
| 1. Navnehjul | Pilen står på det viste navn. Andet træk gentager ikke, når udeladelse er slået til | **PASS** |
| 2. Pladsplan | Elev sættes, bord flyttes, eleven sidder efter reload | **PASS** |
| 3. Grupper | Gem hold, åbn stationer, stationerne viser de gemte navne | **FAIL** |
| 4. Quiz | Ét elevsvar tælles som 1 efter genåbning | **PASS** |
| 5. Video | Filmen pauser faktisk ved spørgsmålet | **PASS** |
| 6. Afstemning | Én elevstemme tælles én gang, også efter elevens reload | **PASS** |
| 7. Skriveræs | Kendt tekst over ca. 30 sekunder. Vist ord/min sammenlignes med tegn/5 pr. minut | **PASS** |
| 8. Numio | `18×3+6` giver `60` | **PASS** |

Syv trin holdt på den aktuelle build. Grupper/stationer holdt ikke. Det er nok til at afvise release.

## 1. Navnehjul — PASS

Forudsætning: logget ind lærer, klasse med 6 elever, **Udelad trukne** slået til.

På `/assets/index-RfwwLIZP.js`:

1. Første drej viste **Carla Kontrol**. Pilen stod på Carla.
2. Andet drej viste **Alma Kontrol**. Pilen stod på Alma. Carla blev ikke gentaget og var fjernet fra hjulet.
3. Tredje drej viste **Emil Kontrol**. Pilen stod på Emil. Hverken Carla eller Alma blev gentaget.

Den første kørsel på den gamle build viste også Carla under pilen, men det tæller ikke efter buildskiftet.

Screenshot: `docs/screenshots/eduars-control-tools/01-navnehjul-spin1.png`, `01-navnehjul-spin2.png`, `01-navnehjul-spin3.png`

## 2. Pladsplan — PASS

Alma blev sat på øverste venstre bord og var synlig. Da Almas bord blev trukket ind over gitteret, blev navnet dækket af andre borde. Det er et selvstændigt fund, se F2.

Det krævede forløb blev derfor gentaget med et frit bord:

1. Nyt bord blev tilføjet.
2. **Bertil Kontrol** blev sat på bordet. Navnet var synligt.
3. Bordet blev flyttet til ledig plads nederst til højre. Bertil blev siddende.
4. Layout blev gemt. Efter reload sad Bertil stadig på det flyttede bord, og navnet var synligt. Bertil stod ikke under Ikke sat.

Screenshot: `docs/screenshots/eduars-control-tools/02-pladsplan-bertil-sat.png`, `02-pladsplan-bertil-flyttet.png`, `02-pladsplan-bertil-reload.png`

## 3. Grupper og stationer — FAIL

Gemt sammensætning `Hold KONTROL-1798483808498`:

- Gruppe 1: Freja Kontrol, Dina Kontrol
- Gruppe 2: Emil Kontrol, Carla Kontrol
- Gruppe 3: Bertil Kontrol
- Gruppe 4: Alma Kontrol

Stationer ligger under Tidstager → Stationer.

- Da Stationer blev åbnet, viste de **ikke** de gemte navne. De viste andre hold, og station 4 gentog Carla Kontrol og Dina Kontrol.
- Først efter klik på **Brug grupper** viste stationerne de gemte navne.
- Efter reload var de gemte navne væk. Stationerne viste igen Carla/Dina, Emil/Freja, Alma/Bertil, og station 4 gentog Carla/Dina.

Kravet er, at stationerne viser de gemte navne, når holdet er gemt og stationerne åbnes. Det skete ikke. Reload gjorde det værre.

Screenshot: `docs/screenshots/eduars-control-tools/03-grupper-gemt.png`, `03-stationer-foer-brug-grupper.png`, `03-stationer-efter-brug-grupper.png`, `03-stationer-efter-reload.png`

## 4. Quiz — PASS

Læreren oprettede `Kontrolquiz 1798483808498` med ét spørgsmål. Live-kode `WFZWFY`. Eleven `ElevQuizCtrl` deltog i separat profil og svarede `60`. Eleven så «Svar sendt». Læreren så `Svar: 1` på 60 og `ElevQuizCtrl` i rummet.

Efter afslutning og genåbning, også efter reload, stod rapporten:

`Kontrolquiz 1798483808498: 1 spørgsmål · 1 svar`

En tidligere kørsel uden elevsvar står som `0 svar`. Den nye rapport tæller 1.

Screenshot: `docs/screenshots/eduars-control-tools/04-quiz-elev-svar.png`, `04-quiz-laerer-efter-svar.png`, `04-quiz-rapport-reload.png`

## 5. Video — PASS

Lokalt demoklip, 8 sekunder. Pause sat til 3 sekunder med spørgsmålet `PAUSESPOERGSMAAL KONTROL 3S`.

Filmen kørte, og `video.paused` blev `true` ved `currentTime` 2.858. Afspilleren viste `0:02 / 0:08` og pause-ikon. Spørgsmålet stod under filmen. Efter yderligere 1,6 sekunder var filmen stadig pauset på samme tid.

Screenshot: `docs/screenshots/eduars-control-tools/05-video-pause.png`, `05-video-pause-hold.png`

## 6. Afstemning — PASS

Læreren åbnede «Hvilken pause skal vi tage?» med koden `BP5DG3`. Eleven `ElevStemmeCtrl` stemte **Bevægelse**. Læreren så `Stemmer: 1`.

Efter elevens reload stod «Svar sendt», og svarknapperne var slået fra. Læreren så stadig `Stemmer: 1` efter egen reload. Samme elev kunne ikke stemme igen ved genåbning. Tællingen blev ved 1.

Screenshot: `docs/screenshots/eduars-control-tools/06-afstemning-elev-stemt.png`, `06-afstemning-laerer-efter-reload.png`, `06-afstemning-elev-genind.png`

## 7. Skriveræs — PASS

Kendt tekst, 60 tegn, skrevet tegn for tegn:

`Lyset falder mellem bøgene. Vi følger stien, hvor rødderne l`

Målt tid: 30 329 ms = 0,5055 minutter.  
Facit: `60 / 5 / 0,5055 = 23,74` ord/min.  
Vist: **23.0 ord/min** og 100% præcision.  
Afvigelse: 0,74 ord/min, foreneligt med afrunding.

Øjeblikkelig indsættelse af samme tekst viste `1434.3 ord/min`. Det tal er ikke brugt som bevis.

Screenshot: `docs/screenshots/eduars-control-tools/07-skriveraes-efter-skrivning.png`

## 8. Numio — PASS

Læreren åbnede Numio fra biblioteket. På den synlige lommeregner blev `18×3+6` tastet. Displayet viste **60**.

Screenshot: `docs/screenshots/eduars-control-tools/08-numio-18x3plus6.png`, `08-numio-regner-resultat.png`

## Fund

### F1 — Stationer viser ikke de gemte hold

- **Alvorlighed:** Høj. Kravet i denne kontrol fejler.
- **Forventet:** Gemte hold vises, når stationerne åbnes.
- **Faktisk:** Stationerne opfinder andre hold og gentager Carla/Dina på station 4. Gemte navne kommer først efter **Brug grupper** og forsvinder ved reload.
- **Screenshot:** `03-stationer-foer-brug-grupper.png`, `03-stationer-efter-reload.png`

### F2 — Flyttet bord med elev kan blive dækket

- **Alvorlighed:** Middel. Læreren kan ikke se, hvem der sidder.
- **Forløb:** Alma blev sat, bordet flyttet ind over gitteret, layout gemt, reload.
- **Faktisk:** Alma er stadig tildelt i data og står ikke under Ikke sat, men andre borde ligger ovenpå. Det synlige felt viser en streg.
- **Screenshot:** `02-pladsplan-alma-sat.png`, `02-pladsplan-alma-clip.png`, `02-pladsplan-reload-fuld.png`

### F3 — Quiz-svarknapper hos eleven har for lav kontrast

- **Alvorlighed:** Lav for denne kontrol, men eleven ser næsten tomme felter.
- **Faktisk:** Efter svar stod «Svar sendt». Tallene 60, 54, 24 og 18 var meget svage på elevens skærm. Lærerens visning var læsbar.
- **Screenshot:** `04-quiz-elev-svar.png`

### F4 — Stationer-knappen mangler i tilgængelighedstræet

- **Alvorlighed:** Middel for tastatur/skærmlæser. Knappen er synlig.
- **Faktisk:** Synlig knap med teksten Stationer. `getByRole('button', { name: 'Stationer' })` fandt 0 knapper, mens den synlige knap kunne klikkes via teksten.

## Konklusion

Kontrollen godkender **ikke** release.

Navnehjul, pladsplan, quiz, video, afstemning, skriveræs og Numio holdt på `/assets/index-RfwwLIZP.js` med egne konti og isolerede profiler. Grupper/stationer holdt ikke: gemte navne vises ikke, når stationerne åbnes, og de forsvinder ved reload.

Ingen produktionsændring. Ingen kodeændring. Ingen secrets.
