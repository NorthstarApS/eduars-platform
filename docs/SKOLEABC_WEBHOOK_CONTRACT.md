# SkoleABC → Eduars: kontrakt for købshændelser

**Dato:** 28. december 2026
**Gælder:** `POST /api/skoleabc/webhook`. Kun Eduars-siden er ændret. SkoleABC-checkout og afsenderen er ikke rørt.

## Hændelsen

| Felt | Krav | Betydning |
|---|---|---|
| `id` | Påkrævet, unik pr. hændelse | Samme `id` behandles kun én gang |
| `type` | Påkrævet | `purchase.completed`, `purchase.refunded` eller `purchase.cancelled` |
| `productCode` | Påkrævet | Produktets kode |
| `orderId` | **Bør altid sendes** (tekst) | Ordrenummeret. Skal være det samme ved køb og refundering |
| `email` | Valgfri | Køberens e-mail. Bruges kun, når `orderId` mangler |
| `occurredAt` | Tidspunkt | Gemmes, men styrer ikke behandlingen |

Signaturen er uændret: HMAC-SHA256 af `<timestamp>.<rå body>` i `x-eduars-signature`, med tidspunktet i millisekunder i `x-eduars-timestamp`.

## Sådan findes købet ved en refundering

1. Er der et `orderId`, tæller kun produkt og ordre. Alle køb af produktet på ordren refunderes. Delvis refundering af flere eksemplarer understøttes ikke.
2. Mangler `orderId`, bruges `email`, men kun hvis køberen har præcis ét registreret køb af produktet nogensinde.
3. Ellers tilbagekaldes ingen adgang. Hændelsen gemmes med `outcome = 'unmatched'`.

Et `orderId` uden match falder ikke tilbage til e-mail.

## Svar og opfølgning

Svaret til afsenderen er uændret: `{ ok, duplicate }`, og ved køb også `claimToken`. Ved 5xx er intet gemt, og hændelsen skal sendes igen.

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

## Kendte begrænsninger (uændret adfærd)

- Kommer refunderingen før købet, bliver den `unmatched`, og købet giver stadig adgang.
- Går svaret på et køb tabt, får afsenderen ikke `claimToken` igen ved gensendelse.
- Hændelsens felter valideres ikke ud over signaturen.

## Ældre køb

Køb fra før migration 007 har hverken ordrenummer eller link til hændelsen. En refundering af dem bliver altid `unmatched` og skal håndteres manuelt.

## Mangler hos afsenderen

Det er ikke undersøgt, om SkoleABC sender `orderId`. Det kræver en ændring i afsenderen og ejerens særskilte GO.
