# SkoleABC-afsender: udkast

**Dato:** 29. december 2026
**Branch:** `feature/claude-platform-system-mail`, efter `e430bc4`
**Status:** Udkast. Ikke installeret, og PHP-koden er ikke kørt.

`e430bc4` er allerede flettet til `develop`. Arbejdet her er delt, så Eduars-rettelsen (`a77d063`) kan integreres uden pluginet.

## Eduars-siden

- **Tabt svar:** Koden udledes med HMAC af hændelsens id. Sendes købet igen, kommer samme kode. Kun dens hash er gemt, og den har nu 256 bit i stedet for 40.
- **Refunderet eller annulleret:** Gensendelse giver ingen kode, og koden kan ikke indløses.
- **Refundering før køb:** Købet registreres som lukket. Et senere køb på samme ordre giver stadig adgang.
- **Bagudkompatibelt:** Gamle koder virker fortsat. Ingen migration. Svaret har fået et ekstra felt, `revoked`, når købet er lukket.

## Pluginet

Ligger i `integrations/skoleabc-woocommerce/`. Det er slået fra, har en tom produktliste og ingen indbygget hemmelighed. Opførsel, opsætning og tilbagerulning står i README.

## Afprøvet

| Kontrol | Resultat |
|---|---|
| `npm test` | 111 + 2 bestået, heraf 5 nye |
| Typecheck og production-build | Bestået |
| Syntetiske hændelser mod egen instans på 4688 | 10 scenarier bestået: køb, gensendelse, tabt svar, fuld og delvis refundering, annullering, genåbning, refundering før køb, forkert signatur, Eduars nede |
| Koder eller hemmelighed i serverloggen | Ingen |

Hændelserne blev sendt af et Node-script, ikke af pluginet.

## Ikke afprøvet

- **Al PHP-kode, også PHP-testene.** PHP findes ikke på maskinen. Kun tegn og parenteser er kontrolleret med et Python-værktøj, som ikke er et syntakstjek.
- WooCommerce, HPOS, Action Scheduler, databaselås og visning på ordresiden.
- Om webshoppen allerede har webhooks.

## Mangler og beslutninger

1. **Køberen kan ikke indløse koden i dag.** Eduars har kun `POST /api/skoleabc/claim` og ingen side til at indtaste koden.
2. Alle produktkoder giver adgang til den samme pakke. Vælges flere produkter, skal Eduars kunne skelne.
3. Ejeren skal vælge produkter og afgøre, om flere eksemplarer giver flere koder.
4. Lækker hemmeligheden, kan koder til uindløste køb beregnes. Se kontrakten.
