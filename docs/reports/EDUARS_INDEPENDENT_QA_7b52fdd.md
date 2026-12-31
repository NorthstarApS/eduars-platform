# Uafhængig Eduars QA — 7b52fdd

Dato: 2026-12-31  
Rolle: uafhængig QA. Ingen kodeændring, intet commit, intet merge, ingen releasegodkendelse.  
Udviklerrapporter er ikke brugt som bevis. HTTP 200 alene er ikke brugt som bevis.

## Commit og CI

| Felt | Værdi |
|---|---|
| Repo | NorthstarApS/eduars-platform |
| Branch | integrate/eduars-20261231-director |
| Forventet commit | 7b52fdd |
| Worktree HEAD | `7b52fdd63cc4965331aac271e7eff18d1f164469` |
| Faktisk testet commit | `7b52fdd63cc4965331aac271e7eff18d1f164469` |
| Worktree | `/mnt/ai-data2/eduars/worktrees/integrate-eduars-20261231-director` |

HEAD matchede den krævede commit. Ingen anden branch blev testet.

CI for den commit:

- GitHub Actions **Eduars CI**, run `52868525243`: **success**
- Check **Typecheck, Unit Tests & Production Build**: **success**
- Combined commit status API: `pending` med `total_count: 0` (ingen separate commit statuses; Actions-checket er grønt)

## Isoleret miljø

- Arkiv af `7b52fdd` bygget og kørt isoleret på `127.0.0.1:4717`
- Egen testdatabase: `eduars_qa_indep_7b52fdd`
- Kun syntetiske konti på `@example.test`
- Lokal mail-sink
- Produktion, frossen staging, RC1–RC3, SkoleABC checkout, betaling og DNS blev ikke rørt
- Secrets blev ikke læst eller printet i denne rapport

Playwright Chromium blev brugt til klik, synlige skærme og netværkssvar.

## Resultat pr. punkt

| Punkt | Resultat |
|---|---|
| 1. Live-rum: elever ser kun egne navne/svar; lærer ser klassen; quizløsning når ikke eleven | **PASS** |
| 2. Samtidig join med 35 rigtige browserkontekster | **PASS** |
| 3. Lærer B ser ikke lærer A's klasse eller gemte værktøjsarbejde | **PASS** |
| 4. Tidstager, grupper, stationer, pladsplan, tavletegning, quiz, navnehjul husker efter genindlæsning | **PASS** |
| 5. Trafiklys husker niveau efter genindlæsning | **PASS** |
| 6. Numio 18×3+6 = 60; 1/x tegner ikke hen over singulariteten | **PASS** |
| 7. Klasse- og præsentationstilstand viser ikke lærerens e-mail | **PASS** |
| 8. de-de, sv-se og nb-no er noindex; intet sprog erklæret færdigt uden gennemgang | **PASS** |

**Blokerende fund:** ingen i de otte punkter.  
**Release:** ikke godkendt.

## Punkt 1 — live-rum og netværkssvar

Rum `MPFCHS`. To elever i hver sin browserkontekst: `ElevAlfaQA` og `ElevBetaQA`. Lærer A startede quizzen.

Synligt:

- Elev A så kun eget navn og sendte svar på Bøg. Skærm: `p1-student-a-answered.png`
- Elev B så kun eget navn og sendte svar på Eg. Skærm: `p1-student-b-answered.png`
- Læreren så begge navne og `Svar: 1` på både Bøg og Eg. Skærm: `p1-teacher-answers.png`

Netværkssvar fra browseren (`/_serverFn/`, seroval):

- Elev A: `students` indeholdt kun `ElevAlfaQA`. Efter svar fandtes ét `answer`-event med `option: 0`. `ElevBetaQA` fandtes 0 gange. Nøglen `correct` fandtes 0 gange. Spørgsmålsnøgler: `id`, `prompt`, `options`, `seconds`.
- Elev B: `students` indeholdt kun `ElevBetaQA`. Efter svar fandtes ét `answer`-event med `option: 1`. `ElevAlfaQA` fandtes 0 gange. Nøglen `correct` fandtes 0 gange.
- Lærer: `students` indeholdt både `ElevAlfaQA` og `ElevBetaQA`. Begge svar-events (`option` 0 og 1) var til stede. Spørgsmål indeholdt `correct`.

Quizløsningen nåede ikke eleven. Læreren så klassen.

## Punkt 2 — 35 samtidige joins

Første kørsel genbrugte et rum med gamle deltagere og blev kasseret som bevis.

Ren gentest: lærer B, nyt rum `DPKQ4T`, lobby 0. 35 separate browserkontekster joinede samtidigt (`Frisk01`–`Frisk35`), join-vindue 183 ms.

Synligt:

- `Frisk01` inde i rummet med koden `DPKQ4T`
- `Frisk35` inde i rummet med koden `DPKQ4T`
- Lærerskærm: `Elever i rummet (35)` med alle 35 navne

Alle 35 kom ind. Dette var en samtidig kørsel, ikke kun en sekventiel kø.

## Punkt 3 — lærerisolation

Lærer A gemte klassen `Klasse Alfa QA 7b52`, quizzen `QuizHemmeligA7b52` og tavlen `TavleHemmeligA7b52`.

Lærer B, efter login:

- Forside viste kun `Klasse Beta QA 7b52` med 2 elever
- Quizlisten viste `Du har ingen egne quizzer endnu` og ikke `QuizHemmeligA7b52`
- Tavle viste `Ingen tavle endnu`
- Grupper viste kun `ElevEpsilonQA` og `ElevZetaQA`

Lærer B så ikke A's klasse eller A's gemte værktøjsarbejde.

## Punkt 4 — persistens efter genindlæsning

Udført som lærer A på `Klasse Alfa QA 7b52`. Handling, genindlæs, synligt resultat:

| Værktøj | Handling | Efter genindlæsning |
|---|---|---|
| Tidstager | Sat 7:13, startet | Løbende nedtælling `07:09`, teksten `Gendannet tid. Uret fortsætter fra den gemte tilstand og starter ikke forfra.` |
| Grupper | Blandet 4 grupper | Samme fordeling: Gruppe 1 `ElevGammaQA`, Gruppe 2 `ElevBetaQA`, Gruppe 3 `ElevDeltaQA`, Gruppe 4 `ElevAlfaQA` |
| Stationer | Station 1 navngivet `Station Persist 7b52` | Samme navn og holdfordeling |
| Pladsplan | 4/4 placeret | `4/4 placeret`, `Alle elever er placeret.` |
| Tavletegning | Tekstwidget `TavlePersist7b52` | Widgetten synlig på tavlen |
| Quiz | Gemt `QuizHemmeligA7b52` | Quizzen stod stadig under Mine quizzer |
| Navnehjul | Trukket `ElevAlfaQA` | Hjul, navne og `1 · ElevAlfaQA` / `1/4` var der |

Residual, ikke vurderet som brud på kravet om gemt arbejde: en **ikke-startet** varighed `07:13` faldt tilbage til `05:00` efter genindlæsning. Efter Start huskede tidstageren den kørende tilstand.

## Punkt 5 — trafiklys

Niveau sat til gul / `Hvisk`. Efter genindlæsning stod `Hvisk` stadig, og den gule lampe var valgt.

## Punkt 6 — Numio

- Regner: `18×3+6` gav synligt `60`
- Matematikværksted → 3D → flade `z=1/x`
- Synlig flade havde et hul ved `x=0`; de to grene mødtes ikke hen over singulariteten
- Objektlisten: `sf1 · z=1/x · 80×80 · huller=81`

## Punkt 7 — e-mail i klasse- og præsentationstilstand

Lærer A var logget ind. Almindelig lærervisning indeholdt konto-e-mailen.

- Klassetilstand: header uden e-mail; synlig tekst og HTML uden `qa.teacher.a`, `@example.test` eller den fulde adresse
- Præsentation `/da-dk/klasse/vis/`: `Præsentation · Klasse Alfa QA 7b52` uden e-mail

## Punkt 8 — sprog og noindex

Uafhængigt hentet fra den isolerede server:

| Sti | robots | html lang |
|---|---|---|
| `/de-de/` og øvrige `/de-de/*` inkl. `/de-de/klasse/` | `noindex, nofollow` | `de-DE` |
| `/sv-se/` og `/sv-se/klasse/` m.fl. | `noindex, nofollow` | `sv-SE` |
| `/nb-no/` og `/nb-no/klasse/` m.fl. | `noindex, nofollow` | `nb-NO` |
| `/da-dk/` | `index, follow` | `da-DK` |
| `/en-gb/` | `index, follow` | `en-GB` |

Sitemap indeholdt ikke `/de-de/`, `/sv-se/` eller `/nb-no/`.

Synlige ufuldstændighedsbannere:

- de-de klasse: `Die Übersetzung ist nicht fertig. Einige Texte stehen noch auf Dänisch.`
- sv-se klasse: `Översättningen är inte klar. Vissa texter visas fortfarande på danska.`
- nb-no klasse: `Oversettelsen er ikke ferdig. Noen tekster vises fortsatt på dansk.`

`/sv-se/` og `/nb-no/` viste engelsk fallback-tekst. Ingen af de tjekkede sider erklærede sproget færdigt.

## Konklusion

Faktisk testet commit: `7b52fdd63cc4965331aac271e7eff18d1f164469`.

Alle otte punkter: **PASS**.  
Blokerende fund: **ingen**.  
Residual: ikke-startet tidstager-varighed huskes ikke efter genindlæsning.

**Release er ikke godkendt.**
