# Kontrol af den samlede kode — 31. december 2026

**Kontrolleret:** `integrate/eduars-20261231-director` på `c320fe0` (enkelte prøver også på `8c8c89d`)
**Udført af:** Claude, sporet for systemmail og sikkerhed. Udviklertest, ikke uafhængig QA og ikke en godkendelse til release.
**Metode:** Lokalt produktionsbuild af en midlertidig kopi, rigtig browser og syntetiske lærere og elever. Integrationsbranchen er ikke ændret.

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

**Ikke løst:** Menulinjen er for trang fra 1023 px. På dansk dækker knapper delvist hinanden til og med 1140 px og på tysk til og med 1220 px. I én prøve ved 1024 px kunne Klassetilstand slet ikke trykkes, heller ikke efter patchen. Det kræver et valg om, hvad der skal ind i menuen.

### 4. Exitbillet, ordsky og klassevæg

Gik serverens svar tabt, og eleven sendte igen, kunne læreren få teksten to gange. Den første gælder nu.

## Det, der holder

- **Elevers data:** I quiz, væg, lektion, skriveræs, afstemning og ordsky får en elev hverken andres navne, andres svar eller de rigtige quizsvar. Forkert nøgle giver heller ikke adgang.
- **Klassetilstand:** Ingen e-mail ved 390, 1366 og 3840 px på `c320fe0` og ved 768, 820 og 1920 px på `8c8c89d`. 1024 px kunne ikke prøves færdig på grund af fejl 3.
- **Tabt arbejde:** Alle ni forløb med tabt net, serverfejl, udløbet session, anden enhed og delt computer er korrekte.
- **Indløsning:** 16 kontroller består. Den 17. ventede en konfliktdialog. Den kommer ikke længere, fordi en åben fane selv henter det nye. Materialet er bevaret.
- **Værktøjer:** Grupper, navnehjul, stationer, nedtælling, væg, exitbillet, ordsky og afstemning virker, og resultaterne er der efter nyt login. En anden lærer ser intet. Ingen vandret scroll i ti værktøjer ved 390, 820, 1366 og 1920 px.

## Belastning med rettelserne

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

- **Fire live-rum pr. lærer:** Klassevæg, exitbillet og ordsky åbner et rum, så snart siden besøges. Efter fire værktøjer inden for en halv time blev skriveræset afvist. Skal grænsen hæves, eller skal et rum først åbne, når læreren starter det?
- **Indløsningskode ved Google- eller Microsoft-login:** Koden gemmes i fanen, mens læreren er væk. Afbrydes login, kan den ligge der i op til 30 minutter. Det er set i koden, ikke prøvet.
- **Afviste vægsedler** gemmes igen med tekst og navn. Claude-sporet gemte dem uden.

## Ikke prøvet

Google- og Microsoft-login, træk og slip, Numio, fjernbetjening, 13-trins-rejsen på denne kode, PHP 7.4, drift bag proxy og flere serverprocesser.

## Sådan bruges det

1. Flet `feature/claude-platform-system-mail` for at få rettelse 4.
2. Læg patchen på med `git apply docs/reports/CLAUDE_INTEGRATION_CHECK_2026-12-31.patch`.
3. Kør typecheck, `npm test` og GitHub CI.
