# SkoleABC: indløsningsside og udkast til afsender

**Dato:** 29. december 2026
**Branch:** `feature/claude-platform-system-mail`, efter `e430bc4`
**Status:** Eduars-siden og indløsningssiden er udviklertestet. Pluginet er et udkast, som ikke er installeret, og PHP-koden er ikke kørt.

`e430bc4` er allerede flettet til `develop`. Arbejdet her er delt, så Eduars-rettelsen (`a77d063`) kan integreres uden pluginet.

## Eduars-siden

- **Tabt svar:** Koden udledes med HMAC af hændelsens id. Sendes købet igen, kommer samme kode. Kun dens hash er gemt, og den har nu 256 bit i stedet for 40.
- **Refunderet eller annulleret:** Gensendelse giver ingen kode, og koden kan ikke indløses.
- **Refundering før køb:** Købet registreres som lukket. Et senere køb på samme ordre giver stadig adgang.
- **Bagudkompatibelt:** Gamle koder virker fortsat. Ingen migration. Svaret har fået et ekstra felt, `revoked`, når købet er lukket.

## Indløsningssiden

Adressen er `/{sprog}/konto/indloes/`, og der er et link på kontosiden.

- **Login:** Er læreren ikke logget ind, går vejen over kontosiden og tilbage igen. Kun navnet `indloes` accepteres som returmål, så et link kan ikke føre væk fra Eduars.
- **Koden** ligger kun i sidens hukommelse, højst 30 minutter under login. Den overlever ikke genindlæsning. Åbnes bekræftelsesmailen i et nyt vindue, er koden kun bevaret i det oprindelige.
- **Link med kode:** `#kode=…` udfylder feltet og fjernes fra adressen med det samme.
- **Ugyldig kode:** Brugt af en anden, refunderet, annulleret og ukendt giver nøjagtig samme svar.
- **Importfejl:** Adgangen er gemt, og siden siger det. Samme kode henter materialet uden dubletter.
- **Åbent klasserum i en anden fane:** Gemmer det bagefter, kommer den eksisterende konfliktdialog. Vælger læreren "Flet", bevares begge dele. Vælges "Behold mine lokale ændringer", forsvinder materialet, men samme kode kan hente det igen.

Svaret fra `POST /api/skoleabc/claim` har fået feltet `alreadyClaimed` og fejlen `import-failed` (503). De øvrige svar er uændrede.

`konto/index.tsx` er ændret minimalt: linket, retur efter login og en kort besked. `state.tsx`, `storage.ts` og `i18n.ts` er ikke ændret.

### Integration

| Commit | Indhold | Afhænger af |
|---|---|---|
| `a77d063` | Samme kode ved gensendelse | `e430bc4` |
| `2cd7aba` | Indløsningssiden | `ac089aa` på `develop`. Kan flettes uden `a77d063`, men bør følge efter den |
| `36487ea`, `52b15f7` | Plugin-udkast | Kan udelades |

`ac089aa` er nødvendig, fordi det første gem i et helt nyt arbejdsrum ellers kan overskrive materialet uden konflikt. Rettelsen er på `develop`, men ikke på denne branch.

Branchen kan flettes med `develop` (`04ff730`) uden konflikter. Det er prøvet i en midlertidig kopi. Ingen branch er flettet.

## Pluginet

Ligger i `integrations/skoleabc-woocommerce/`. Det er slået fra, har en tom produktliste og ingen indbygget hemmelighed. Opførsel, opsætning og tilbagerulning står i README.

## Afprøvet

| Kontrol | Resultat |
|---|---|
| `npm test` | 120 + 2 bestået. Flettet med `develop`: 134 + 2 bestået |
| Typecheck og production-build | Bestået, også flettet med `develop` |
| Browserrejse på 4688 | Bestået på branchen og flettet med `develop`: login og retur, indløsning, samme kode igen, anden lærer, refunderet og ukendt kode, udløbet session, konfliktdialog, 360 px, engelsk og tysk |
| Koden i URL, Referer, browserlagring eller serverlog | Ikke fundet |
| Syntetiske hændelser mod egen instans på 4688 | 10 scenarier bestået: køb, gensendelse, tabt svar, fuld og delvis refundering, annullering, genåbning, refundering før køb, forkert signatur, Eduars nede |
| Koder eller hemmelighed i serverloggen | Ingen |

Hændelserne blev sendt af et Node-script, ikke af pluginet.

## Ikke afprøvet

- **Al PHP-kode, også PHP-testene.** PHP findes ikke på maskinen. Kun tegn og parenteser er kontrolleret med et Python-værktøj, som ikke er et syntakstjek.
- WooCommerce, HPOS, Action Scheduler, databaselås og visning på ordresiden.
- Om webshoppen allerede har webhooks.
- Indløsningssiden med en rigtig skærmlæser og i andre browsere end Chromium.
- Visningen af importfejl, manglende svar og for mange forsøg er prøvet med simulerede svar. Selve importfejlen og grænsen er prøvet i `npm test`.

## Mangler og beslutninger

1. Svensk og norsk kan ikke nås: `/sv-se/` og `/nb-no/` findes ikke i Eduars endnu. Teksterne er klar. Tysk, svensk og norsk mangler redaktionel gennemgang.
2. Alle produktkoder giver adgang til den samme pakke. Vælges flere produkter, skal Eduars kunne skelne.
3. Ejeren skal vælge produkter og afgøre, om flere eksemplarer giver flere koder.
4. Lækker hemmeligheden, kan koder til uindløste køb beregnes. Se kontrakten.
