# Uafhængig Eduars QA — 50e4dd8

Dato: 2026-12-31, Europe/Copenhagen  
Rolle: uafhængig QA. Ingen kodeændring, intet commit, intet merge, ingen flytning af RC-branchen.  
Release er **ikke** godkendt.  
HTTP 200 alene er ikke brugt som bevis. Tidligere QA af `642cf21` er ikke brugt som bevis for denne head.

QA blev pauset ca. 02:06 og genoptaget samme dag. Ved genoptagelse stod branch og RC uændret.

## Commit og CI

| Felt | Værdi |
|---|---|
| Repo | NorthstarApS/eduars-platform |
| Branch | `fix/director-language-ui-20261231` |
| Forventet commit | `50e4dd8` |
| Worktree | `/mnt/ai-data2/eduars/worktrees/fix-director-language-ui-20261231` |
| Worktree HEAD | `50e4dd89ed272d684d6bca50ae75c456eba87fca` |
| Faktisk testet commit | `50e4dd89ed272d684d6bca50ae75c456eba87fca` |
| Worktree ved start og slut | ren, tracker `origin/fix/director-language-ui-20261231` |
| RC-branch | `release/2026-12-31-director-rc` |
| RC ved start, under test og ved slut | `642cf21ec685686b4e0ae75bf247747623ce799b` (lokalt og `origin`) |

HEAD matchede den krævede commit. RC-branchen var **ikke** flyttet.

CI for `50e4dd8`, selv kontrolleret:

- GitHub Actions **Eduars CI**, run `52875639865`: **success**
- Check **Typecheck, Unit Tests & Production Build**: **success**
- Combined commit status API: `pending` med `total_count: 0` (ingen separate commit statuses; Actions-checket er grønt)

## Isoleret miljø

- Arkiv af `50e4dd8` bygget og kørt isoleret på `127.0.0.1:4731`
- Egen testdatabase: `eduars_qa_indep_50e4dd8`
- Kun syntetiske konti på `@example.test`
- Lokal mail-sink
- Produktion, frossen staging (`127.0.0.1:4188`), checkout og DNS blev ikke brugt
- Secrets blev ikke læst fra staging/produktion og er ikke printet i denne rapport
- Browser: Cursor-browser mod `http://127.0.0.1:4731` via SSH-tunnel, plus isoleret Playwright til to elevkontekster
- `/api/health` blev kun brugt som livstegn for den isolerede proces (`ok: true`, `db: true`)

Første `npm ci` i arkivet manglede native Rolldown-binding. Build blev gentaget med `node_modules` fra samme commit-worktree. Den kørende proces er production-build af `50e4dd8`.

## Resultat pr. punkt

| Punkt | Resultat |
|---|---|
| 1. de-de, sv-se, nb-no: header-slogan, værktøjssider og rettede labels | **PASS** |
| 2. de-de, sv-se, nb-no stadig noindex,nofollow; `translationComplete` ikke sat | **PASS** |
| 3. da-dk og en-gb virker stadig | **PASS** |
| 4a. Ikke-startet tidstager 07:13 huskes efter genindlæsning | **PASS** |
| 4b. To elever ser kun egne data | **PASS** |
| 4c. Numio 18×3+6=60 | **PASS** |
| 4d. Klassevisning viser ikke lærerens e-mail | **PASS** |

**Samlet QA-resultat for de krævede punkter: PASS**  
**Blokerende fund: ingen**  
**Release: ikke godkendt**

## Punkt 1 — synlige strenge på de-de, sv-se og nb-no

Kravet er, at rettelsen ikke efterlader dansk eller engelsk fallback, hvor den påstår oversættelse.

### de-de

Header-slogan og H1: `Bessere Werkzeuge. Besserer Unterricht.`  
Engelsk `Better tools. Better teaching.` blev ikke set.

Om-siden: `Der Slogan lautet Bessere Werkzeuge. Besserer Unterricht.`

Numio: H1 `Mathematik, die man sehen, zeichnen und verstehen kann.` FAQ-overskrift `Häufige Fragen`. Alt-tekst `Numio-Mathematiktafel mit Geometriewerkzeugen`.

Værktøjsoversigt H1: `Klassenwerkzeuge`. Synlige landing-H1:

- `Zeitmesser für die Klasse`
- `Namensrad`
- `Gruppen in der Klasse`
- `Sitzplan`
- `Klassenquiz`
- `Normseiten`
- `Dänisch: Wortarten und Rechtschreibung`
- `Zeitleiste in Geschichte`

Klassetidstager: reset-knap `Zurücksetzen`. Faner `Countdown`, `Stationen`, `Tagesplan`. Tom klasse: `Keine Klasse`.

### sv-se

Header-slogan og H1: `Bättre verktyg. Bättre undervisning.`  
Engelsk fallback blev ikke set. Chrome: `Startsida`, `Programvara`, `Öppna Numio`.

Om-siden: `Sloganen är Bättre verktyg. Bättre undervisning.`

Numio: H1 `Matematik du kan se, rita och förstå.` FAQ-overskrift `Vanliga frågor`.

Værktøjsoversigt H1: `Klassverktyg`. Synlige landing-H1:

- `Tidtagare för klassen`
- `Namnhjul`
- `Grupper i klassen` (samme stavning som dansk; brødteksten er svensk, fx `Gör grupper efter storlek eller antal`)
- `Sittplan`
- `Klassquiz`
- `Normalsidor`
- `Danska: ordklasser och stavning`
- `Tidslinje i historia`

Klassetidstager: faner `Stationer` og `Dagsplan`. Tom klasse: `Ingen klass`.

### nb-no

Header-slogan og H1: `Bedre verktøy. Bedre undervisning.`  
Dansk `Bedre værktøjer. Bedre undervisning.` og engelsk slogan blev ikke set. Chrome: `Forside`, `Programvare`, `Åpne Numio`.

Numio: H1 `Matematikk du kan se, tegne og forstå.` FAQ-overskrift `Vanlige spørsmål`.

Værktøjsoversigt H1: `Klasseverktøy`. Synlige landing-H1:

- `Tidtaker for klassen`
- `Navnehjul` (samme stavning som dansk; brødteksten er norsk, fx `Når klassen skal ha en tilfeldig tur`)
- `Grupper i klassen`
- `Plassplan`
- `Klassequiz`
- `Normalsider`
- `Dansk: ordklasser og staving`
- `Tidslinje i historie`

Klassetidstager: tom klasse `Ingen klasse`. Fane `Dagsplan`. Startknap `Begynn`.

Værktøjs-URL'er bruger stadig danske slugs som `/vaerktoejer/tidstager/`. Det er den dokumenterede rest, ikke et krav i denne QA.

## Punkt 2 — noindex og translationComplete

Uafhængigt set i browser og i HTML fra den isolerede server:

| Sti | robots | html lang |
|---|---|---|
| `/de-de/`, `/de-de/numio/`, `/de-de/vaerktoejer/`, `/de-de/klasse/` | `noindex, nofollow` | `de-DE` |
| `/sv-se/`, `/sv-se/numio/`, `/sv-se/vaerktoejer/`, `/sv-se/klasse/` | `noindex, nofollow` | `sv-SE` |
| `/nb-no/`, `/nb-no/numio/`, `/nb-no/vaerktoejer/`, `/nb-no/klasse/` | `noindex, nofollow` | `nb-NO` |
| `/da-dk/` | `index, follow` | `da-DK` |
| `/en-gb/` | `index, follow` | `en-GB` |
| `/da-dk/klasse/`, `/en-gb/klasse/` | `noindex, nofollow` | `da-DK` / `en-GB` |

Sitemap indeholdt `/da-dk/` og `/en-gb/`, ikke `/de-de/`, `/sv-se/` eller `/nb-no/`.

`translationComplete` i den testede kilde returnerer kun true for `da` og `en`. I browseren viste klassefladen oversættelsesbanner for de tre sprog:

- de: `Die Übersetzung ist nicht fertig. Einige Texte stehen noch auf Dänisch.`
- sv: `Översättningen är inte klar. Vissa texter visas fortfarande på danska.`
- nb: `Oversettelsen er ikke ferdig. Noen tekster vises fortsatt på dansk.`

Dansk og engelsk klasse viste ikke det banner.

## Punkt 3 — da-dk og en-gb

`/da-dk/`: title og H1 `Bedre værktøjer. Bedre undervisning.`, robots `index, follow`.  
`/en-gb/`: title og H1 `Better tools. Better teaching.`, robots `index, follow`.  
Engelsk klasserum: `My teaching room`, `No class` / senere `Classroom mode`, tidstager `Countdown` / `Ready` / `Start`.  
Dansk klassetidstager: `Nedtælling`, `Klar`, `Start`.

## Punkt 4 — regression på 50e4dd8

### Tidstager 07:13

På `/da-dk/klasse/tidstager/` blev minutter sat til `7` og sekunder til `13`. Uret viste `07:13` og `Klar`, knap `Start`. Efter genindlæsning: felterne `7` og `13`, uret `07:13`, `Klar`, knap `Start`. `05:00` kom ikke frem.

### To elever, kun egne data

Ren kørsel med quizzen `På tur i naturen`, rum `RXWFKQ`. To isolerede browserkontekster: `ElevAlfaQA` og `ElevBetaQA`.

Synligt:

- Elev A så kun `ElevAlfaQA`, spørgsmålet `Hvilket træ har agern?`, valgte `Bøg` og så `Svar sendt`
- Elev B så kun `ElevBetaQA`, samme spørgsmål, valgte `Eg` og så `Svar sendt`

Netværkssvar fra elevernes kontekster:

- Elev A: `ElevAlfaQA` fandtes, `ElevBetaQA` fandtes 0 gange
- Elev B: `ElevBetaQA` fandtes, `ElevAlfaQA` fandtes 0 gange

En første kørsel i rum `P7E3GP` isolerede også navnene i netværkssvar, men elev A fik ikke sendt svar, fordi den synlige opgave ikke var natur-quizzen. Den kørsel er ikke brugt som afsluttende bevis.

### Numio

På `/numio/` blev `Regner` åbnet. På den synlige videnskabelige regner blev tasterne `1 8 × 3 + 6 =` trykket. Displayet viste `18×3+6` og `60`.

### Klassevisning uden lærer-e-mail

Syntetisk lærer `qa.indep.a.50e4dd8.1798709954631@example.test` blev oprettet, bekræftet via lokal mail-sink og logget ind. Klasse `Klasse Alfa QA 50e4dd8 1798709954631` med 3 elever.

- Almindelig lærervisning viste e-mailen i headeren
- Klassetilstand: header `Lærerværksted`; synlig tekst og HTML uden lærerens adresse
- Præsentation `/da-dk/klasse/vis/`: `Præsentation · Klasse Alfa QA 50e4dd8 1798709954631` uden e-mail

## Ikke vurderet som kravbrud i denne QA

Disse rester er synlige, men rettelsen påstår ikke, at de er færdige:

- Oversættelsesbanner på de, sv og nb
- Marketing-sprogvælger viser kun da, en og de
- Danske værktøjsslugs
- Ingen native redaktionel gennemgang
- `translationComplete` er ikke sat for de, sv eller nb

## Afgrænsning

- Ingen kode er rettet. Ingen commit. Ingen merge. RC-branchen er ikke flyttet.
- Produktion, staging 4188, checkout og DNS er ikke brugt.
- 35 samtidige joins, lærerisolation og kørende tidstager efter reload var ikke krævet i denne opgave og er ikke gentaget her.

## Konklusion

Faktisk testet commit: `50e4dd89ed272d684d6bca50ae75c456eba87fca`.  
RC-branchen `release/2026-12-31-director-rc` står stadig på `642cf21ec685686b4e0ae75bf247747623ce799b`.

Alle krævede punkter: **PASS**.  
Blokerende fund: **ingen**.

**Release er ikke godkendt.**
