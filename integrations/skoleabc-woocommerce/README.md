# SkoleABC → Eduars: WooCommerce-plugin (udkast)

> **Må ikke installeres endnu.** PHP-koden er aldrig kørt, fordi PHP og WooCommerce ikke findes på udviklingsmaskinen. Installation kræver ejerens særskilte GO.

Pluginet fortæller Eduars, når et udvalgt produkt er betalt, refunderet eller annulleret. Eduars svarer med en indløsningskode, som køberen kan se på sin ordreside. Køberen indløser den på Eduars under `/da-dk/konto/indloes/`. Kontrakten står i [docs/SKOLEABC_WEBHOOK_CONTRACT.md](../../docs/SKOLEABC_WEBHOOK_CONTRACT.md).

## Sådan virker det

1. En ordreændring lægger et job i WooCommerces baggrundskø (Action Scheduler). Checkout kontakter aldrig Eduars.
2. Jobbet sammenligner ordren med det, Eduars har fået besked om, gemmer nye hændelser på ordren og sender dem i rækkefølge.
3. Fejler det, prøver jobbet igen efter 1 min, 5 min, 15 min, 1 t, 3 t, 12 t og 24 t, i alt 8 forsøg med samme hændelses-id. Derefter får ordren en privat note.
4. Koden gemmes krypteret på ordren og vises kun for køberen, mens ordren er betalt og produktet ikke er refunderet.
5. Ved koden står et link til indløsningssiden. Adressen bygges af `SKOLEABC_EDUARS_URL`. Koden står efter `#`, som browseren ikke sender til serveren, og siden fjerner den fra adressen med det samme.

| Situation | Resultat |
|---|---|
| Betalt ordre | `purchase.completed`. Efterkrav tæller først som betalt ved status "Gennemført" |
| Ordren refunderes eller annulleres | `purchase.refunded` eller `purchase.cancelled` for hvert tilknyttet produkt |
| Delvis refundering | Kun produkter, hvor alle eksemplarer eller hele linjens beløb er refunderet, lukkes |
| Beløb refunderet uden valgt varelinje | Lukker intet, medmindre hele ordren får status "Refunderet" |
| Ordren åbnes igen | Nyt køb med nyt id og ny kode |
| Ordren slettes eller lægges i papirkurven | Eduars får ikke besked. Annullér eller refundér først |

Der sendes kun hændelses-id, type, produktkode, ordrenummer og tidspunkt. E-mail sendes ikke, fordi ordrenummeret alene finder købet.

Én ordre giver én kode pr. produktkode, også hvis der er købt flere eksemplarer.

## Opsætning

Alt læses fra `wp-config.php` eller miljøvariabler. Intet gemmes i databasen eller i koden. Mangler noget, gør pluginet ingenting.

```php
define( 'SKOLEABC_EDUARS_ENABLED', false );  // Sæt først til true efter GO.
define( 'SKOLEABC_EDUARS_URL', 'https://…' ); // Kun adressen, uden sti. Kræver https.
define( 'SKOLEABC_EDUARS_SECRET', '…' );      // Mindst 32 tegn. Samme værdi som EDUARS_SKOLEABC_WEBHOOK_SECRET i Eduars.
define( 'SKOLEABC_EDUARS_PRODUCTS', array() );
```

- Lav hemmeligheden med `openssl rand -hex 32`. Del den ikke i mail eller chat.
- **Kopiér ikke værdierne til en testkopi af webshoppen.** Den ville sende rigtige hændelser med de samme ordrenumre.
- Skiftes hemmeligheden, kan gemte koder ikke længere vises. Koder, der allerede er udleveret, kan stadig indløses.

### Produktkobling

Listen er tom, indtil ejeren har valgt produkter. Den kobler WooCommerces produkt-id eller variations-id til Eduars' produktkode:

```php
define( 'SKOLEABC_EDUARS_PRODUCTS', array(
	123 => 'test-pakke', // Eksempel, ikke et rigtigt produkt.
) );
```

En variation går forud for sit hovedprodukt. En produktkode må indeholde bogstaver, tal, punktum, bindestreg og understreg. **I dag giver alle koder adgang til den samme pakke i Eduars**, så produktkoden vælger ikke indholdet.

## Installation (kun efter GO)

1. Kør `php -l` på alle filer og `php tests/run.php` med samme PHP-version som webshoppen.
2. Installér på en testkopi med testbetaling og en test-instans af Eduars. Afprøv tjeklisten nedenfor.
3. Tag backup af webshoppens database og filer.
4. Læg mappen i `wp-content/plugins/skoleabc-eduars/` uden `tests/`.
5. Sæt konstanterne med `ENABLED` = `false`, og aktivér pluginet.
6. Kontrollér, at WooCommerce → Status → Planlagte handlinger kører.
7. Tilføj ét produkt, sæt `ENABLED` til `true`, og gennemfør et aftalt testkøb og en refundering.

Ordrer fra før installationen sendes, hvis de senere skifter status og indeholder et tilknyttet produkt.

## Fejlsøgning

- Log: WooCommerce → Status → Logs, kilde `skoleabc-eduars`. Den viser hændelses-id og fejlkode, aldrig koder eller hemmeligheden.
- Ordrehandlingen **Synkronisér med Eduars igen** sender mislykkede hændelser igen og henter en manglende kode.
- Brug ikke et plugin, der logger alle HTTP-svar. Svaret fra Eduars indeholder koden.

## Tilbagerulning

1. Sæt `SKOLEABC_EDUARS_ENABLED` til `false`. Så sendes intet, og koder vises ikke. Udleverede koder og åbne adgange i Eduars er uændrede.
2. Deaktivér eventuelt pluginet. Det fjerner ventende baggrundsjob.
3. Ændringer på ordrer, mens det er slået fra, sendes ikke automatisk. Brug ordrehandlingen bagefter. **Især refunderinger skal følges op.**

Afinstallation fjerner ventende job, men ingen ordredata. Pluginets egne oplysninger bliver på ordrerne i det skjulte metafelt `_skoleabc_eduars`.

## Tjekliste: kræver ejerens GO

- [ ] Hvilke produkter der giver adgang, og deres koder
- [ ] Om flere eksemplarer på én ordre skal give flere koder
- [ ] Kontrol af, om webshoppen allerede har webhooks til Eduars
- [ ] Indløsningssiden (`/da-dk/konto/indloes/`) udgivet på den Eduars-adresse, webshoppen bruger
- [ ] PHP-tests og afprøvning på en testkopi: køb, efterkrav, fuld og delvis refundering, annullering, gæstekøb, Eduars nede, HPOS slået til
- [ ] Hemmeligheden oprettet og sat i begge systemer
- [ ] Installation i webshoppen og tidspunktet for den
- [ ] Om køberen skal have en mail. `templates/email-code-ready-draft.php` er kun et forslag og bruges ikke
- [ ] Tekst i handelsbetingelser og privatlivspolitik, hvis det er nødvendigt

## Tests

```bash
php tests/run.php
```

Bruger syntetiske ordrer og efterligninger af WordPress, WooCommerce og Eduars. **Ikke kørt endnu.**

```bash
EDUARS_SKOLEABC_WEBHOOK_SECRET=<testværdi> node tests/send-synthetic-events.mjs http://127.0.0.1:4688
```

Sender samme slags hændelser til en lokal Eduars. Den afprøver kontrakten, ikke pluginet.
