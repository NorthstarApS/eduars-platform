# GrokBuild: gennemgang af Claude-platformsporet

**Dato:** 29. december 2026
**Branch:** `feature/grokbuild-claude-integration`
**Udgangspunkt:** `origin/develop` `04ff730`, plus merge af `origin/feature/claude-platform-system-mail` (`7acf6eb`) som `44da721`
**Rettelse:** `f322e68`
**Status:** Udviklertestet. Ikke uafhængigt QA-godkendt og ikke releaseklar. Pluginet er ikke installeret.

## Hvad der er ændret og hvorfor

Claude-sporet var allerede flettet ind uden konflikter. Gennemgangen fandt tre reelle fejl i webhook-modtagelsen:

1. **Ugyldig JSON efter gyldig signatur** kunne give 500, fordi `JSON.parse` ikke var fanget. Afsenderen ville så sende den samme ugyldige krop igen.
2. **Manglende felter** kunne også give 500 via databasekrav, og et tomt `id` blev accepteret.
3. **Ukendt hændelsestype** blev gemt som kvittering. En senere gyldig købshændelse med samme `id` blev derfor behandlet som dublet, og der blev ikke oprettet noget køb.

`f322e68` afviser ugyldig JSON og manglende felter med 400, gemmer intet i de tilfælde, lader ukendte typer være uden at bruge `id`, og sammenligner signaturen som HMAC-bytes. Regressionstest er tilføjet.

## Det, der blev efterprøvet og ikke ændret

- **Signatur før rettelsen:** Hex-sammenligning med `timingSafeEqual` afviste allerede forkert længde. Ikke-hex og UTF-8 med samme bytelængde matchede ikke. Sammenligningen sker nu på de afkodede 32 bytes, og store bogstaver i hex accepteres.
- **Indløsning og refundering:** Samtidig indløsning og refundering efterlod i 12 gentagne forsøg ingen aktiv adgang. Rækkelåsen på købet og den atomare `UPDATE ... WHERE status = 'pending'` holdt. En regressionstest dækker kapløbet.
- **Refundering før køb og gensendelse:** Den eksisterende logik og de eksisterende tests holdt, også når tidspunktet ikke kan læses.
- **Indløsningssiden:** Koden læses kun fra `#kode=`. Efter login accepteres kun navnet `indloes`. Der blev ikke fundet et åbent viderestillingsmål.
- **Plugin-udkastet:** Signaturen matcher kontrakten. Koden vises kun for køberen eller med ordrenøglen, og den skjules ved refundering. `php tests/run.php` bestod 51 kontroller med stand-ins. Pluginet er ikke installeret.

## Afprøvet på denne branch

Isoleret database `eduars_grokbuild`. Lokal mail. Ingen rigtige elevdata.

| Kontrol | Resultat |
|---|---|
| `npm run typecheck` | Bestået |
| `npm test` | 2 + 139 bestået, 0 fejlet |
| `NODE_ENV=production npm run build` | Bestået |
| `npm run build:hash` | `7990cc456d70e24aeba9cc2f4ddfeeaf1e3c69455faaa1d1d7994e1fd6b6e04c` |
| `php tests/run.php` | 51 af 51 bestået |
| GitHub CI | Kunne ikke aflæses. `gh` findes ikke, og GitHub API svarer 404 uden token. Repoet er privat. |

## Kendte begrænsninger

- Alle produktkoder giver stadig den samme pakke.
- `occurredAt` skal være udfyldt, men et ulæseligt tidspunkt afvises ikke. Ved refundering før køb lukkes købet, hvis et tidspunkt ikke kan læses.
- Uden `orderId` virker refundering-før-køb ikke.
- Pluginet er kun kørt med stand-ins, ikke i WooCommerce.
- Svensk og norsk har tekster, men `/sv-se/` og `/nb-no/` findes ikke endnu.
- Lækker webhook-hemmeligheden, kan koder til uindløste køb beregnes.

## Ejerbeslutninger

Stadig åbne: hvilke SkoleABC-produkter der giver adgang, om pluginet må afprøves på en testkopi, kontosletningens omfang, separat Brevo-konto, DNS/DMARC og `EDUARS_TRUST_PROXY` i produktion.

## Næste skridt

1. Uafhængig gennemgang af denne branch. Ikke flette til `develop` uden GO.
2. Live-undervisning: `fix/grokbuild-live-delivery`.
3. Sprog: `feature/grokbuild-i18n`.
4. Numio trin 1: `feature/grokbuild-numio-documents`.

`main`, `develop`, staging, RC1 og produktion er ikke ændret.
