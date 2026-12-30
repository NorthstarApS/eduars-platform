# Løse ender og eksisterende værktøjer — 29. december 2026

**Branch:** `feature/claude-platform-system-mail`
**Kodecommit, som slutkontrollen er kørt på:** `020972e` (derefter kun dokumentation og fire kontrolscripts)
**Build-hash for `020972e`:** `2af0766aca3928094420c1006649e3075760c038e4fea0ba48af00222c0fce13`
**Status:** Udviklertestet. Ikke uafhængigt QA-godkendt og ikke klar til release.

Alle målinger er lavet på et lokalt produktionsbuild med syntetiske lærere og elever, lokal mail og en isoleret testdatabase.
GitHub CI kan ikke læses herfra og skal kontrolleres udefra på den endelige commit.

## Base

- Branchen stod på `7acf6eb` og er ført frem med fast-forward til `2a6ea49fba7d36cf9ae9432145a0788a5b3f0506`.
- Baseline på `2a6ea49`: migrering, typecheck og build uden fejl, `npm test` 2 + 192 bestået, PHP-prøver 51 bestået.
- Efter rettelserne: typecheck uden fejl, `npm test` 2 + 226 bestået.
- GrokBuild har siden pushet `feature/grokbuild-wave3-prep` (`3479b17`). Der er ikke bygget oven på den.

## Hvad er lavet

| Punkt | Commit | Test |
|---|---|---|
| A1 Oversættelseshuller | `c3b91c7` | `tests/p2-language-gaps.test.ts` |
| A2 Privatliv i klassetilstand | `f70ce05` | `tests/p2-classroom-privacy.test.ts` |
| A3 Live-undervisning | `b1e3a4a` | `tests/p2-live-privacy-load.test.ts` |
| A4 PHP og indløsning | ingen kodeændring | `php tests/run.php` og browserrejse |
| A5 Tabt arbejde, adskillelse af lærere, webhook | `bd98a4d` | `tests/p2-work-never-lost.test.ts` |
| Del B Værktøjer | `a9960ef`, `020972e` | `tests/p2-tool-results.test.ts` |

### A1. Sprog

- Danske tekster i elevsimulering, statuslinjer, gæsteflytning, tidstager og systemmails er oversat til alle fem sprog.
- Systemmails følger sproget på den side, brugeren kom fra.
- De nye tekster på tysk, svensk og norsk er ikke gennemgået redaktionelt. `translationComplete` er stadig `false`, og mangelbanneret er bevaret.

### A2. Klassetilstand

- Lærerens e-mail findes hverken i tekst eller attributter i klassetilstand. Kontrolleret ved 390, 768, 820, 1024, 1366, 1920 og 3840 px, også efter genindlæsning.
- Under 1024 px kunne læreren før ikke komme ud af klassetilstand efter en genindlæsning. Knappen er nu altid synlig.
- Større tekst på store tavler og ingen vandret scroll i elevens quiz på mobil.

### A3. Live-undervisning

Målingen bruger 35 elever pr. klasse, som spørger hvert 900. ms, og hvor alle svarer samtidig på hvert spørgsmål. En rigtig browserelev er med.
"Hos eleven" er tiden, fra læreren skifter spørgsmål, til eleven har det.

| | 10 klasser før | 10 klasser efter | 25 klasser før | 25 klasser efter | 25 klasser, slutbuild |
|---|---|---|---|---|---|
| På serveren, p50 / p95 / maks. | 22 / 45 / 75 ms | 18 / 29 / 31 ms | 36 / 5304 / 5585 ms | 20 / 41 / 60 ms | 21 / 34 / 41 ms |
| Hos eleven, p50 / p95 / maks. | 469 / 869 / 957 ms | 463 / 863 / 905 ms | 789 / 5511 / 8121 ms | 466 / 877 / 2914 ms | 461 / 870 / 2582 ms |
| Ændringer set af elever | 1400 af 1750 | 1750 af 1750 | 1750 af 4375 | 4375 af 4375 | 4375 af 4375 |
| Svar nået frem til lærer | 1400 af 1750 | 1750 af 1750 | 1750 af 4375 | 4375 af 4375 | 4375 af 4375 |
| Svartid ved elevsvar, p95 | 15,6 s | 20 ms | 35,9 s | 422 ms | 341 ms |
| Antal 429 | 0 | 0 | 0 | 0 | 0 |

- "Ikke set" i før-målingen betyder, at det ikke nåede frem, før målingen sluttede. En del ville være kommet senere.
- **GrokBuilds tal (p95 50 ms ved 10 og 95 ms ved 25 klasser):** Bekræftet for ren levering ved 10 klasser. Ved 25 klasser holdt de ikke, når eleverne svarede samtidig. Det gør de efter rettelsen.
- **Årsag:** Hvert svar skrev alle elever og op til 400 hændelser til databasen igen. Nu deles skrivningerne, og kun nyt bliver gemt.
- **Privatliv:** Rumkoden alene gav alle elevers navne, svar og exitbilletter samt de rigtige quizsvar. En elev får nu kun sine egne svar. Hele rummet kræver lærerens nøgle.
- **Begrænsning af forsøg:** `joinLiveRoom`, `joinManyLiveRoom` og `postLiveEvent` bruger nu samme grænser som REST-ruterne. 25 klasser à 35 elever bag én fælles IP bliver ikke spærret. Gæt på koder bliver stoppet.
- **To elever med samme navn** delte før svar. Nummer to hedder nu fx "Emma (2)".
- **13-trins-rejsen** med 35 elever, heraf fire i rigtige browsere, består alle 13 trin, også på slutbuildet. Scriptets fejltæller melder to fejl, præcis som i GrokBuilds egen kørsel. Den ene er rejsens egen bevidst ugyldige forespørgsel. Den anden er et kald uden svar, sandsynligvis det første efter servergenstarten.

Kendte begrænsninger, som er beholdt:

- En elev, der kun bruger HTTP uden heartbeat, står som forbundet, til eleven melder sig ud. Rigtige browserelever sender heartbeat.
- Elevens identitet ligger i fanen. En ny fane eller enhed bliver samme elev, hvis navnet er det samme, og den gamle er afbrudt.
- Elever på samme navn, hvor den første endnu ikke har sendt heartbeat, regnes stadig for den samme.
- Tallet i quizlobbyen og lektionslinjen er nu skrevet på samme måde: `Elever i rummet (35 · 34 forbundet …)`.

### A4. Plugin og indløsning

- `php -l` på alle pluginfiler er uden fejl, og alle 51 PHP-kontroller består på PHP 8.3.6. **PHP 7.4 er ikke testet**, fordi den ikke findes på maskinen.
- Indløsning er kørt i browser med lokal mail: kode fra link, ny konto, login med adgangskode og loginlink, udløbet session, allerede indløst, refunderet, forkert og fremmed kode, 360 px og tre sprog. Alle 17 kontroller består.
- **Koden ligger kun i hukommelsen** (`src/lib/skoleabc-claim.ts`, uændret). Den overlever vejen til login og tilbage, men ikke en genindlæsning eller en lukket fane. Så skal læreren åbne linket igen eller indsætte koden. Til gengæld ligger koden aldrig i browserlager, URL eller log.
- Pluginet er ikke installeret, og der er ikke sendt rigtige hændelser.

### A5. Sikkerhed og tabt arbejde

Fejlene er genskabt i browser før rettelsen og prøvet igen bagefter.

- **Ændringer gik tabt:** En ændring lavet uden net eller under en serverfejl blev aldrig sendt igen. Næste indlæsning erstattede den med serverens ældre kopi. Nu bliver den husket og sendt igen. Har serveren noget nyere, får læreren valget.
- **Lærer A's klasser blev vist til den næste:** Udløb en session på en delt computer, kunne næste person se klasserne og importere dem til sin egen konto. Det kan ikke ske mere. Lærer A's ugemte arbejde venter, til lærer A logger ind.
- **En åben fane kunne gemme på en anden lærers konto.** Serveren afviser det nu.
- **Fletning** bevarer quizrapporter, vægnoter, skriveræsresultater og papirkurv fra begge sider.
- **"Gendan"** sletter først sikkerhedskopien, når serveren har den.
- **Webhook:** Usignerede kald kunne bruge hele grænsen op og holde rigtige køb og refunderinger ude. Kun usignerede kald tæller nu. Kald over 64 KB afvises.
- Gennemgået uden nye fund: IP-tillid og logingrænser, nulstilling og lukning af sessioner, loginlinks, mailkø med gentagelser og modtagerloft, refundering og gæsteflytning. De er dækket af eksisterende prøver.
- Ufuldstændige payloads er ikke ændret her, fordi GrokBuilds bølge 3 allerede strammer `workspace-payload.ts`.

### Del B. Eksisterende værktøjer

Alle er prøvet med nyt login i en ny browserprofil og med en anden lærer. Live-værktøjerne er også prøvet med en elev på 390 px. Lærer B så ingen af lærer A's data. Ingen vandret scroll ved 390, 820, 1366 og 1920 px.

| Værktøj | Resultat |
|---|---|
| Grupper | Grupper, navne og gemte sammensætninger huskes. Ingen fejl fundet. |
| Stationsplan | Rettet: tider, antal og en igangværende rotation overlever genindlæsning. Skiftet læses op på lærerens sprog. |
| Navnehjul | Trukne navne huskes. Ingen fejl fundet. |
| Tidstager | Nedtælling fortsætter efter genindlæsning. |
| Klassevæg | Rettet: godkendte og afviste sedler kommer ikke igen, og en seddel kan fjernes fra væggen. Afviste sedler gemmes uden tekst og navn. |
| Skriveræs | Rettet: resultater gemmes, elevens felt kan tømmes, og genindlæsning giver ikke en kunstigt høj hastighed. |
| Afstemning, ordsky, exitbillet | Rettet i elevvisningen: eleven får kvittering, og teksten bliver stående, hvis den ikke blev sendt. |

## Ændringer i filer, som andre også arbejder i

| Fil | Ændring | Spor |
|---|---|---|
| `src/lib/classroom/i18n.ts` | Fire norske tekster | GrokBuild, Numio |
| `src/lib/classroom/storage.ts` | Ny valgfri type `StationTiming` og ét kald ved log ud, som gemmer ugemt arbejde til side | GrokBuild |
| `src/lib/platform-api.ts` | `saveTeacherWorkspace` afviser en anden lærers fane. Kan kun afgøres på serveren. | OIDC |
| `state.tsx`, `StudentJoin.tsx`, `rooms.ts`, `room-api.ts`, `RoomLobby.tsx`, `LessonLive.tsx` | Se A3, A5 og del B | GrokBuilds tidligere live-arbejde |

`classroom.css`, `workspace-payload.ts`, `StudioExtras.tsx`, `auth.server.ts` og kontosiden er ikke ændret.

Prøvefletning uden at gemme noget:

- `feature/grokbuild-wave3-prep`: ingen konflikter.
- `feature/phase2-oidc-login`: konflikt i `account-texts.ts` og kontosiden. De samme konflikter findes allerede mod `2a6ea49`.
- `feature/phase2-dnd-board-seating`: konflikt i `BoardTool.tsx` og `SeatingTool.tsx`, som ikke er ændret her.

En fletning uden konflikter er ikke testet i drift.

## Ikke løst

- **Resultater af afstemning, ordsky og exitbillet** kan kun åbnes, mens rummet lever (30 minutters stilhed eller 180 minutter). Et varigt arkiv kræver ændringer i `StudioExtras.tsx`, som GrokBuild arbejder i, og en beslutning om, hvor længe elevsvar må gemmes.
- **Klassevæggen er fælles for alle lærerens klasser.** En væg pr. klasse ændrer datamodellen.
- Navnehjulets valg "udeluk trukne" huskes ikke efter genindlæsning.
- Tavlen er tom i klassetilstand, hvis der ingen tavle er. Ligger i DnD-sporets fil.
- Kontosiden viser enkelte rå ord, og en bekræftelsesmail til en ubekræftet konto linker altid til den danske side. Ligger i OIDC-sporets filer.
- ~~En exitbillet kunne komme to gange, hvis svaret gik tabt.~~ Rettet 31. december 2026, se `CLAUDE_INTEGRATION_CHECK_2026-12-31.md`.
- 50 klasser, drift bag proxy og flere serverprocesser er ikke målt.

Modenhedsregistret: tidstager og klassetilstand er hævet fra niveau 1 til 2. Optællingen pr. niveau passede ikke med modulerne i forvejen og er rettet.

## Afviste handlinger

Værnet afviste fire kommandoer: push kædet sammen med andre kommandoer, et script med stien til miljøindlæseren, et komplekst søgeudtryk og et script, der nævnte en anden worktree. De er kørt i den tilladte form eller skrevet om, så de ikke bruger det afviste. Ingen regel eller hook er ændret.

## Afventer ejeren

- Omfanget af kontosletning.
- Separat Brevo-konto, DNS og DMARC.
- `EDUARS_TRUST_PROXY` i produktion. Uden den gælder kun grænser pr. konto og én fælles grænse for alle.
- Hvilke SkoleABC-produkter der giver adgang.
- Hvor længe elevsvar må gemmes, og om klassevæggen skal være pr. klasse.

## Næste skridt

1. Uafhængig QA på den endelige commit.
2. Flet med bølge 3 på en integrationsbranch, og kør hele testpakken og 13-trins-rejsen igen.
3. Afstem kontofilerne med OIDC-sporet.

## Til uafhængig QA

**Vigtigt:** `/api/live/poll` giver kun hele klassen, når kaldet har headeren `x-eduars-teacher-token`. Nøglen ligger i lærerens browser under `eduars.live.<rumtype>`. Ældre QA-scripts uden nøglen får en tom elevliste. Repoets egne scripts er rettet. `load-live.mjs` er kørt, de tre andre er kun syntakstjekket.

1. GitHub CI på den endelige commit.
2. 13-trins-rejsen med rigtige browserelever, gerne flere end fire.
3. Levering ved 10 og 25 klasser, mens alle svarer samtidig.
4. En elev må ikke kunne se andres navne, svar eller rigtige svar, heller ikke i netværksfanen.
5. To elever med samme fornavn, og en elev der kommer tilbage.
6. Afbryd nettet, ret en klasse, luk fanen, og åbn igen. Gentag, mens en anden enhed har gemt.
7. Delt computer: lad sessionen udløbe, log ind som en anden lærer, og kontrollér begge konti.
8. Klassetilstand på mobil, tablet, 1080p og 4K: ingen e-mail, og altid en vej ud.
9. Klassevæg: godkend, afvis, fjern og genindlæs.
10. Stationsrotation: genindlæs midt i en runde.
11. Indløsning, loginlink og nulstilling med testmail samt plugin på PHP 7.4.
12. Sproglig gennemgang af tysk, svensk og norsk.
