# Uafhængig Eduars QA — 642cf21

Dato: 2026-12-31  
Rolle: uafhængig QA. Ingen kodeændring, intet commit, intet merge, ingen releasegodkendelse.  
Tidligere QA af `7b52fdd` er ikke brugt som bevis for denne head. HTTP 200 alene er ikke brugt som bevis.

## Commit og CI

| Felt | Værdi |
|---|---|
| Repo | NorthstarApS/eduars-platform |
| Branch | integrate/eduars-20261231-director |
| Forventet commit | 642cf21 |
| Worktree HEAD | `642cf21ec685686b4e0ae75bf247747623ce799b` |
| Faktisk testet commit | `642cf21ec685686b4e0ae75bf247747623ce799b` |
| Worktree | `/mnt/ai-data2/eduars/worktrees/integrate-eduars-20261231-director` |

HEAD matchede den krævede commit. Worktree var ren før denne rapport. Ingen anden branch blev testet.

CI for den commit, selv kontrolleret:

- GitHub Actions **Eduars CI**, run `52871527373`: **success**
- Check **Typecheck, Unit Tests & Production Build**: **success**
- Combined commit status API: `pending` med `total_count: 0` (ingen separate commit statuses; Actions-checket er grønt)

`7b52fdd` er ancestor. Diff `7b52fdd..642cf21` indeholder timer-rettelsen `c311ffd` plus docs. Kvalitet er efterprøvet på `642cf21`, ikke arvet.

## Isoleret miljø

- Arkiv af `642cf21` bygget og kørt isoleret på `127.0.0.1:4721`
- Egen testdatabase: `eduars_qa_indep_642cf21`
- Kun syntetiske konti på `@example.test`
- Lokal mail-sink
- Produktion, frossen staging (`127.0.0.1:4188`), RC1–RC3, checkout og DNS blev ikke brugt
- Secrets blev ikke læst eller printet i denne rapport

Playwright Chromium blev brugt til klik, synlige skærme og netværkssvar. `/api/health` blev kun brugt som livstegn for den isolerede proces.

## Resultat pr. punkt

| Punkt | Resultat |
|---|---|
| 1. Ikke-startet tidstager sat til 07:13 huskes efter genindlæsning | **PASS** |
| 2. Startet tidstager husker kørende tilstand efter genindlæsning | **PASS** |
| 3. To elever ser kun egne data i netværkssvar | **PASS** |
| 4. Samtidig join med 35 browserkontekster | **PASS** |
| 5. Lærer B ser ikke lærer A's arbejde | **PASS** |
| 6. Trafiklys husker niveau | **PASS** |
| 7. Numio 18×3+6 = 60 | **PASS** |
| 8. Klassevisning viser ikke lærerens e-mail | **PASS** |
| 9. de-de, sv-se og nb-no er noindex | **PASS** |

**Samlet QA-resultat for de krævede punkter: PASS**  
**Blokerende fund: ingen**  
**Release: ikke godkendt**

## Punkt 1 — ikke-startet tidstager 07:13

Lærer A, `/da-dk/klasse/tidstager/`. Minutter sat til 7, sekunder til 13. Uret viste `07:13` og `Klar`. Efter genindlæsning viste uret stadig `07:13`, felterne `7` og `13`, og knappen `Start`. `05:00` kom ikke frem.

## Punkt 2 — kørende tidstager huskes

Samme tidstager blev startet. Før genindlæsning: `07:10`, `Nedtælling`, knap `Pause`. Efter genindlæsning: `07:08`, `Nedtælling`, knap `Pause`, teksten `Gendannet tid. Uret fortsætter fra den gemte tilstand og starter ikke forfra.` Senere måling: `07:07`, stadig kørende.

Residual, ikke vurderet som brud på kravet om husket kørende tilstand: efter genindlæsning af den kørende tidstager viste min/sek-felterne `5` og `0`, mens selve uret fortsatte fra den gemte kørende tid.

## Punkt 3 — to elever, kun egne data i netværkssvar

Første kørsel brugte en tom gemt quiz og blev kasseret som bevis for svarisolation.

Ren gentest: quiz `På tur i naturen`, rum `VTZLLY`. To elever i hver sin browserkontekst: `ElevAlfaQA` og `ElevBetaQA`.

Synligt:

- Elev A så kun eget navn, spørgsmålet `Hvilket træ har agern?`, valgte `Bøg` og så `Svar sendt`
- Elev B så kun eget navn, samme spørgsmål, valgte `Eg` og så `Svar sendt`
- Læreren så begge navne og `Svar: 1` på både Bøg og Eg

Netværkssvar fra elevernes browsere (`/_serverFn/`, seroval):

- Elev A: `students` indeholdt kun `ElevAlfaQA`. Ét `answer`-event med `option: 0` og eget `studentId`. `ElevBetaQA` fandtes 0 gange. Den anden elevs id fandtes 0 gange. Nøglen `correct` fandtes 0 gange. Spørgsmålsnøgler: `id`, `prompt`, `options`, `seconds`.
- Elev B: `students` indeholdt kun `ElevBetaQA`. Ét `answer`-event med `option: 1` og eget `studentId`. `ElevAlfaQA` fandtes 0 gange. Nøglen `correct` fandtes 0 gange.
- Lærer: netværkssvar indeholdt begge elevnavne og `correct`.

## Punkt 4 — 35 samtidige joins

Lærer B, nyt rum `E6RG29`, lobby `Elever i rummet (0)`. 35 separate browserkontekster joinede samtidigt (`Frisk01`–`Frisk35`), join-vindue 190 ms.

Synligt:

- `Frisk01` inde i rummet med koden `E6RG29` og spørgsmålet `Hvilket træ har agern?`
- `Frisk35` inde i rummet med koden `E6RG29` og samme spørgsmål
- Lærerskærm: `Elever i rummet (35)` med alle 35 navne

Alle 35 kom ind. Dette var en samtidig kørsel.

## Punkt 5 — lærerisolation

Lærer A gemte klassen `Klasse Alfa QA 642cf21 …` med fire elever, quizzen `QuizHemmeligA642cf21` og tavlen `TavleHemmeligA642cf21`.

Lærer B, efter login:

- Forside viste kun `Klasse Beta QA 642cf21 …` med 2 elever
- Quizlisten viste `Du har ingen egne quizzer endnu` og ikke `QuizHemmeligA642cf21`
- Tavle viste `Ingen tavle endnu` og ikke `TavleHemmeligA642cf21`

Lærer B så ikke A's klasse, quiz eller tavle.

## Punkt 6 — trafiklys

Niveau sat til gul / `Hvisk`. Efter genindlæsning stod `Hvisk` stadig, og den gule lampe var valgt.

## Punkt 7 — Numio

På `/numio/` blev Regner åbnet. Tasterne `1 8 × 3 + 6 =` blev trykket på den synlige videnskabelige regner. Displayet viste `18×3+6` og resultatet `60`.

Et skjult `#calcOut`-felt alene blev ikke brugt som bevis.

## Punkt 8 — e-mail i klassevisning

Lærer A var logget ind. Almindelig lærervisning indeholdt konto-e-mailen.

- Klassetilstand: header uden e-mail; synlig tekst og HTML uden lærerens adresse
- Præsentation `/da-dk/klasse/vis/`: `Præsentation · Klasse Alfa QA 642cf21 …` uden e-mail

## Punkt 9 — sprog og noindex

Uafhængigt hentet HTML fra den isolerede server:

| Sti | robots | html lang |
|---|---|---|
| `/de-de/`, `/de-de/klasse/`, `/de-de/numio/`, `/de-de/software/` | `noindex, nofollow` | `de-DE` |
| `/sv-se/`, `/sv-se/klasse/`, `/sv-se/numio/` | `noindex, nofollow` | `sv-SE` |
| `/nb-no/`, `/nb-no/klasse/`, `/nb-no/numio/` | `noindex, nofollow` | `nb-NO` |
| `/da-dk/` | `index, follow` | `da-DK` |
| `/en-gb/` | `index, follow` | `en-GB` |

Sitemap indeholdt ikke `/de-de/`, `/sv-se/` eller `/nb-no/`.

## Konklusion

Faktisk testet commit: `642cf21ec685686b4e0ae75bf247747623ce799b`.

Alle krævede punkter: **PASS**.  
Blokerende fund: **ingen**.

**Release er ikke godkendt.**
