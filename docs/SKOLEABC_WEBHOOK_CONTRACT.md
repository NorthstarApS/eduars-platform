# SkoleABC → Eduars: kontrakt for købshændelser

**Dato:** 28. december 2026
**Gælder:** `POST /api/skoleabc/webhook`. SkoleABC-checkout er ikke rørt. Et udkast til afsenderen, som ikke er installeret, ligger i `integrations/skoleabc-woocommerce/`.

## Hændelsen

| Felt | Krav | Betydning |
|---|---|---|
| `id` | Påkrævet, unik pr. hændelse | Samme `id` behandles kun én gang |
| `type` | Påkrævet | `purchase.completed`, `purchase.refunded` eller `purchase.cancelled` |
| `productCode` | Påkrævet | Produktets kode |
| `orderId` | **Bør altid sendes** (tekst) | Ordrenummeret. Skal være det samme ved køb og refundering |
| `email` | Valgfri | Køberens e-mail. Bruges kun, når `orderId` mangler |
| `occurredAt` | Påkrævet, ISO 8601 i UTC | Hvornår købet eller refunderingen skete. Afgør, om en refundering, der kom først, gælder købet |

Signaturen er uændret: HMAC-SHA256 af `<timestamp>.<rå body>` i `x-eduars-signature`, med tidspunktet i millisekunder i `x-eduars-timestamp`.

## Sådan findes købet ved en refundering

1. Er der et `orderId`, tæller kun produkt og ordre. Alle køb af produktet på ordren refunderes. Delvis refundering af flere eksemplarer understøttes ikke.
2. Mangler `orderId`, bruges `email`, men kun hvis køberen har præcis ét registreret køb af produktet nogensinde.
3. Ellers tilbagekaldes ingen adgang. Hændelsen gemmes med `outcome = 'unmatched'`.

Et `orderId` uden match falder ikke tilbage til e-mail.

## Refundering før købet

Når et køb med `orderId` modtages, ser Eduars efter en refundering eller annullering af samme produkt og ordre, som er modtaget tidligere, men har samme eller senere `occurredAt`. Findes den, registreres købet som lukket, og der gives ingen kode. Kan et af tidspunkterne ikke læses, lukkes købet også.

Et nyt køb på samme ordre med senere `occurredAt` og nyt `id` giver adgang. Afsenderen skal sende en ordres hændelser i rækkefølge: En refundering, der modtages efter et nyere køb på samme ordre, lukker også det nyere køb.

Uden `orderId` virker denne beskyttelse ikke.

## Svar og opfølgning

| Situation | Svar (200) |
|---|---|
| Nyt køb | `{ ok: true, duplicate: false, claimToken }` |
| Samme køb sendt igen | `{ ok: true, duplicate: true, claimToken }` med **samme** kode |
| Køb, der er refunderet eller annulleret, også ved gensendelse | `{ ok: true, duplicate, revoked: true }` uden kode |
| Refundering eller annullering | `{ ok: true, duplicate }` |
| Ukendt type | `{ ok: false, error: "unknown-event" }` |

Forkert signatur giver 401, og for mange kald giver 429. Ugyldig JSON eller manglende felter giver 400. Ved 400, 429 og 5xx er intet gemt. Ved 429 og 5xx skal hændelsen sendes igen med samme `id`, men med nyt tidspunkt og ny signatur. En ukendt type bruger ikke hændelsens `id`, så en senere gyldig hændelse med samme `id` stadig tæller.

## Indløsningskoden

Koden er `claim_` + HMAC-SHA256 af hændelsens `id` med webhook-hemmeligheden (256 bit). Eduars gemmer kun dens SHA-256. Derfor kan den gives igen, uden at den står i databasen.

- Køb fra før denne ændring har en tilfældig kode, der stadig kan indløses. Den kan ikke gives igen; gensendelse svarer `{ ok: true, duplicate: true }`.
- Skiftes hemmeligheden, kan ældre koder stadig indløses, men ikke gives igen.
- **Lækker hemmeligheden, kan koder til uindløste køb beregnes ud fra hændelsernes id.** Skift den, og annullér uindløste køb.

Resultatet af en refundering gemmes i `webhook_receipts.outcome`:

| `outcome` | Betydning |
|---|---|
| `revoked` | Det matchende køb er lukket |
| `already-revoked` | Købet var lukket i forvejen |
| `unmatched` | Intet sikkert match. Kræver manuel opfølgning og skrives også i serverloggen |

```sql
select received_at, payload from webhook_receipts
where source = 'skoleabc' and outcome = 'unmatched' order by received_at;
```

## Kendte begrænsninger

- `occurredAt` skal være udfyldt, men et ulæseligt tidspunkt afvises ikke. Ved refundering før køb lukkes købet, hvis et tidspunkt ikke kan læses.
- Alle produktkoder giver adgang til den samme pakke.

## Ældre køb

Køb fra før migration 007 har hverken ordrenummer eller link til hændelsen. En refundering af dem bliver altid `unmatched` og skal håndteres manuelt.

## Afsenderen

Der er ikke fundet en eksisterende afsender. Webhooks i WooCommerce-databasen er ikke kontrolleret. Ejeren har godkendt, at `orderId` sendes, og at der bygges et udkast. Installation kræver et særskilt GO.
