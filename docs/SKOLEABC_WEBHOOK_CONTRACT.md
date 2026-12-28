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

Tekstfelter må være på højst 200 tegn og hele beskeden på højst 64 KB. Signaturen er uændret: HMAC-SHA256 af `<timestamp>.<rå body>` i `x-eduars-signature`, med tidspunktet i millisekunder i `x-eduars-timestamp`.

## Sådan findes købet ved en refundering

1. Er der et `orderId`, tæller kun produkt og ordre. Alle køb af produktet på ordren refunderes. Delvis refundering af flere eksemplarer understøttes ikke.
2. Mangler `orderId`, bruges `email`, men kun hvis køberen har præcis ét registreret køb af produktet nogensinde.
3. Ellers tilbagekaldes ingen adgang. Hændelsen gemmes med `outcome = 'unmatched'`.

Et `orderId` uden match falder ikke tilbage til e-mail.

## Svar

| `outcome` | Betydning |
|---|---|
| `granted` | Købet er registreret. Svaret indeholder `claimToken` |
| `revoked` | Det matchende køb er lukket |
| `already-revoked` | Købet var lukket i forvejen |
| `unmatched` | Intet sikkert match. Kræver manuel opfølgning |
| `refunded-before-purchase` | Refunderingen kom før købet. Der gives ingen adgang |

Status er 200 for alle rækker ovenfor. Gensendes hændelsen, svares der `duplicate: true`; er købet ikke indløst endnu, kommer samme `claimToken` igen. Ugyldig signatur giver 401, ugyldigt indhold 400. Ved 5xx er intet gemt, og hændelsen skal sendes igen.

Find hændelser til manuel opfølgning:

```sql
select received_at, payload from webhook_receipts
where source = 'skoleabc' and outcome = 'unmatched' order by received_at;
```

## Ældre køb

Køb fra før migration 007 har hverken ordrenummer eller link til hændelsen. En refundering af dem bliver altid `unmatched` og skal håndteres manuelt.

## Mangler hos afsenderen

Det er ikke undersøgt, om SkoleABC sender `orderId`. Det kræver en ændring i afsenderen og ejerens særskilte GO.
