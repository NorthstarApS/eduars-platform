# Kontrol af den samlede kode — 31. december 2026

**Kontrolleret:** `integrate/eduars-20261231-director` på `c320fe0` (enkelte prøver også på `8c8c89d`)
**Udført af:** Claude, sporet for systemmail og sikkerhed. Udviklertest, ikke uafhængig QA og ikke en godkendelse til release.
**Metode:** Lokalt produktionsbuild af en midlertidig kopi, rigtig browser og syntetiske lærere og elever. Integrationsbranchen er ikke ændret.
**Opdateret samme dag:** Patchen er udvidet med menulinjen og ejerens beslutning om live-rum. Den passer nu til `7b52fdd`. Med alle rettelser: typecheck uden fejl, `npm test` 2 + 331 bestået, og browserprøverne er kørt igen. Belastningen er ikke målt igen.

## Resultat

Den samlede kode består typecheck og `npm test` (2 + 325), men browserprøverne fandt tre fejl, som testene ikke fanger. Rettelserne ligger i `CLAUDE_INTEGRATION_CHECK_2026-12-31.patch`. De er prøvet på `c320fe0` sammen med rettelsen af exitbilletten nedenfor: typecheck uden fejl og `npm test` 2 + 327 bestået.

| Nr. | Fejl | Alvor | Rettet i |
|---|---|---|---|
| 1 | Lærer B's klasser vises i lærer A's åbne fane i samme browser | Høj, persondata | patch |
| 2 | Klassevæggen sender opdateringer uden stop | Middel | patch |
| 3 | Knappen Klassetilstand vises dobbelt, og den ene kan være dækket | Middel | patch |
| 4 | En exitbillet kan komme to gange, hvis svaret går tabt | Lav | `feature/claude-platform-system-mail` |

### 1. Klasser i den forkerte lærers fane

Fjernbetjeningen henter nyt arbejde i åbne faner hvert sekund, men kontrollerede ikke, hvem der var logget ind. Lærer A's fane viste derfor lærer B's klasser. En ændring, som A bagefter lavede i den fane, blev ikke gemt. B's klasser kom ikke ind på A's konto på serveren.

Serveren oplyser nu, hvem arbejdet tilhører, og fanen afviser andres. Efter rettelsen ses intet fra B, og A's ændring bliver gemt.

### 2. Klassevæggen

En stille væg uden elever sendte 44 opdateringer på 20 sekunder. Listerne var nye ved hver visning og blev derfor sendt igen. Efter rettelsen er tallet 0. Belastningsmålingen nedenfor bruger ikke vægværktøjet og viser derfor ikke fejlen.

### 3. Knappen Klassetilstand

To rettelser af samme problem blev begge beholdt ved sammenfletningen. Patchen beholder GrokBuilds knap.

**Menulinjen er også rettet.** Knapper dækkede hinanden fra 1023 px til og med 1140 px på dansk og 1220 px på tysk.

- **961–1279 px:** Tema, sprog, konto og fjernbetjening ligger bag den menuknap, som mindre skærme allerede har. Gemt-status er altid synlig.
- **Fra 1280 px:** Alt er i linjen som før. E-mailen forkortes først. Er der stadig ikke plads, bruges en række mere. Det sker især på tysk.

Prøvet på fem sprog ved 15 bredder fra 390 til 1920 px, på forsiden og et værktøj, med åben og lukket menu, lang e-mail og langt klassenavn. Ingen knapper dækker hinanden.

### 4. Exitbillet, ordsky og klassevæg

Gik serverens svar tabt, og eleven sendte igen, kunne læreren få teksten to gange. Den første gælder nu.

### 5. Live-rum åbner først, når læreren starter dem

Ejerens beslutning 31. december 2026. En lærer må have fire åbne rum, og de blev før brugt alene ved at besøge siderne.

- Klassevæg, exitbillet, ordsky og skriveræs viser nu knappen "Åbn elevrum".
- Quiz, lektion og afstemning åbner fortsat rummet, når læreren starter dem.
- En afstemning, der stod åben fra tidligere, åbner ikke længere selv et nyt rum.
- Et rum, der er i gang, kommer stadig tilbage efter genindlæsning.
- Grænsen er stadig fire. Det femte rum afvises med en besked, og der er plads igen, når et rum lukkes.

`acceptance-a-k.mjs` og `control-independent.mjs` trykker nu selv på knappen. De er kun syntakstjekket. Andre QA-scripts, der venter på en kode ved besøg, skal ændres på samme måde.

## Det, der holder

- **Elevers data:** I quiz, væg, lektion, skriveræs, afstemning og ordsky får en elev hverken andres navne, andres svar eller de rigtige quizsvar. Forkert nøgle giver heller ikke adgang.
- **Klassetilstand:** Ingen e-mail og altid en vej ud ved 390, 768, 1024, 1366 og 3840 px med rettelserne, og ved 820 og 1920 px på `8c8c89d`.
- **Tabt arbejde:** Alle ni forløb med tabt net, serverfejl, udløbet session, anden enhed og delt computer er korrekte.
- **Indløsning:** 16 kontroller består. Den 17. ventede en konfliktdialog. Den kommer ikke længere, fordi en åben fane selv henter det nye. Materialet er bevaret.
- **Værktøjer:** Grupper, navnehjul, stationer, nedtælling, væg, exitbillet, ordsky og afstemning virker, og resultaterne er der efter nyt login. En anden lærer ser intet. Ingen vandret scroll i ti værktøjer ved 390, 820, 1366 og 1920 px.

## Belastning med rettelse 1–4

35 elever pr. klasse, som alle svarer samtidig. Én kørsel af hver.

| | 10 klasser | 25 klasser |
|---|---|---|
| På serveren, p50 / p95 / maks. | 19 / 28 / 29 ms | 25 / 53 / 593 ms |
| Hos eleven, p50 / p95 / maks. | 462 / 867 / 907 ms | 470 / 902 / 3541 ms |
| Svar nået frem til lærer | 1750 af 1750 | 4375 af 4375 |
| Svartid ved elevsvar, p95 | 21 ms | 1469 ms |
| Antal 429 | 0 | 0 |

Svartiden på 1469 ms ved 25 klasser er højere end i tidligere kørsler (186 ms på `8c8c89d` og 341 ms på Claude-sporet). Årsagen er ikke undersøgt. Målingen bør gentages på den endelige kandidat.

## Bør afgøres

- **Indløsningskode ved Google- eller Microsoft-login:** Koden gemmes i fanen, mens læreren er væk. Afbrydes login, kan den ligge der i op til 30 minutter. Det er set i koden, ikke prøvet.
- **Afviste vægsedler** gemmes igen med tekst og navn. Claude-sporet gemte dem uden.

## Ikke prøvet

Google- og Microsoft-login, træk og slip, Numio, fjernbetjening, 13-trins-rejsen på denne kode, PHP 7.4, drift bag proxy og flere serverprocesser.

## Sådan bruges det

1. Flet `feature/claude-platform-system-mail` for at få rettelse 4.
2. Læg patchen på med `git apply docs/reports/CLAUDE_INTEGRATION_CHECK_2026-12-31.patch`.
3. Kør typecheck, `npm test` og GitHub CI.
