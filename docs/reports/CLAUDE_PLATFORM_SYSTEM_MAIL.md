# Systemmail og sikkerhed — afleveringsrapport

**Dato:** 28. december 2026
**Branch:** `feature/claude-platform-system-mail`, udgået fra `develop` på `f30e148`
**Status:** Udviklertestet. Ikke uafhængigt QA-godkendt og ikke releaseklar. Rigtig mail er ikke sendt.

## Commits

| Commit | Indhold |
|---|---|
| `7e3b2f5` | Mail: genforsøg, dubletter, grænser, maskering og migration 007 |
| `3ab4c94` | Auth: IP-regler, kontogrænser, nulstilling og hashede tokens |
| `742791b` | Adgang: refundering pr. ordre, indløsning og invitationer |
| Seneste commit på branchen | Denne rapport, mail- og webhookdokumentation og modenhedsregister |

## Fund og rettelser

| # | Fund | Bekræftet | Rettelse |
|---|---|---|---|
| 1 | Better Auth stolede på `x-forwarded-for` uden proxytillid | Ja | Better Auth læser kun en intern header. Klientens egen værdi fjernes, og serveren sætter den efter reglerne i `rate-limit.server.ts` |
| 2 | Én klient kunne spærre login for alle | Ja, to steder: ruten og Better Auths egen fælles grænse | Uden kendt IP bruges grænser pr. konto i stedet for én fælles. Med kendt IP gælder begge |
| 3 | Ingen side til ny adgangskode | Ja | Ny side `/{sprog}/konto/nulstil/`. Tokenet ligger efter `#` i linket og sendes derfor ikke i URL'er eller Referer |
| 4 | Gamle sessioner overlevede nulstilling, og magic link lå i klartekst | Ja | Nulstilling lukker alle sessioner og andre ventende links. Magic link- og nulstillingstokens gemmes kun som hash |
| 5 | En refundering ramte alle købere | Ja | Kun købet med samme ordre og produkt lukkes. Uden sikkert match sker intet. Se `docs/SKOLEABC_WEBHOOK_CONTRACT.md` |
| 6 | Samtidige `claimGrant`-kald kunne give flere adgang | Ja | Databasen vælger én vinder. Materialet hentes igen, hvis læreren gemmer imens |
| 6 | `addMemberByEmail` afslørede konti | Ja, også via medlemsgrænsen | Der oprettes altid en invitation, uden at adressen slås op |

Bekræftelseslinks er signerede og gemmes ikke i databasen. De virker i 1 time, og gentagen brug ændrer intet.

### Fundet undervejs og rettet

- Skift af adgangskode lukker nu altid andre enheder og sender en sikkerhedsmail.
- Oprettelse med en eksisterende adresse gav intet spor til ejeren. Ejeren får nu en mail; skærmen viser det samme som før.
- Samtidige første kald kunne oprette flere arbejdsrum til samme lærer.
- En webhook, der fejlede halvvejs, blev regnet som behandlet. Nu gemmes alt eller intet.
- Indløsningstokenet havde kun 40 bit tilfældighed. Det er nu en 256-bit værdi afledt af webhookhemmeligheden.
- Fremmede kald kunne bruge webhookens fælles grænse op og blokere ægte refunderinger.
- Rate limit-lageret kunne slette grænser med langt vindue for tidligt og vokse uden loft.
- Loginfejl vises nu på brugerens sprog, og bekræftelsen kan sendes igen (F8).

## Test

| Kontrol | Resultat |
|---|---|
| `npm run typecheck` | Bestået |
| `npm test` | Bestået: 103 + 2 (før opgaven: 69 + 2) |
| `NODE_ENV=production npm run build` | Bestået |
| Browserrejse mod production-build på `127.0.0.1:4688` | Bestået: 15 kontroller |
| Migration 007 ned, op og op igen | Bestået i en transaktion, der blev rullet tilbage |

Browserrejsen dækkede oprettelse, bekræftelse, login på to enheder, nulstilling fra en tredje, lukning af begge gamle sessioner, afvisning af gammel kode og brugt link samt køb og refundering over HTTP. Den fandt en fejl, som enhedstestene ikke kunne se: serverens `Request`-objekt kunne ikke kopieres. Den er rettet og har fået en regressionstest. Browserscriptet ligger ikke i repoet.

Regressionstests: `tests/p2-mail-delivery.test.ts`, `tests/p2-auth-recovery.test.ts` og `tests/p2-access-integrity.test.ts`. I `tests/p0-3-system-mail.test.ts` er testadresserne gjort unikke pr. kørsel, ellers rammer gentagne kørsler den nye modtagergrænse.

## Til integrationen

- Kør migration 007 **før** den nye kode startes. Mail, webhook og invitationer bruger de nye kolonner.
- `state.tsx`, `storage.ts`, `i18n.ts`, styles, live- og drag and drop-kode er ikke rørt. `src/routeTree.gen.ts` er autogenereret; ved konflikt genskabes den med et build.
- De nye kontotekster ligger i `src/lib/account-texts.ts`. Tysk, svensk og norsk mangler redaktionel gennemgang (spor 5). Mails findes kun på dansk.
- QA skal læse links i `EDUARS_MAIL_OUTBOX` eller via preview, ikke i `mail_outbox.body`.
- En inviteret lærer bliver først medlem, når personen næste gang åbner sin kontoside.

## DNS-forslag

Står i `docs/P0_3_SYSTEM_MAIL.md`, afsnit 8. Intet er ændret. Brevos hjælpeside svarede 403, så Brevos krav til SPF, DKIM og DMARC er **ikke verificeret**.

## Restrisici

1. **`EDUARS_TRUST_PROXY` er afgørende i produktion.** Uden den er der ingen grænse pr. klient, kun pr. konto. Et angreb spredt over mange adresser bremses ikke. Slå den kun til, når serveren kun kan nås gennem proxyen.
2. **En bestemt konto kan stadig spærres midlertidigt.** 10 forsøg på 5 minutter mod én adresse blokerer login for den. Ejeren kan bruge magic link eller nulstilling, som har egne grænser.
3. **Skoler bag én IP** deler 10 login og 30 auth-kald i minuttet, når proxytillid er slået til. Tallene er uændrede, men kan være for lave.
4. **Live-ruterne** bruger stadig en fælles grænse uden proxytillid. De var uden for opgaven (spor 4).
5. **Grænserne for login ligger i hukommelsen** og nulstilles ved genstart. Mailgrænserne ligger i databasen.
6. **Magic link kan blive brugt af en mailscanner**, før læreren klikker. Tokenet står også i URL'en og kan havne i proxylogs. Det virker én gang og i 5 minutter.
7. **`sent` betyder accepteret af Brevo**, ikke leveret. Bounces kræver en webhook fra Brevo, som ikke er bygget.
8. **Skiftes `BETTER_AUTH_SECRET`**, kan ventende mails ikke læses og bliver `failed`.
9. **Gamle rækker i `mail_outbox`** kan stadig indeholde udløbne links. De er ikke ændret, fordi migrationen skal være additiv.
10. **Outbox-filerne slettes ikke automatisk.**
11. **Sletning af konto** fjerner brugeren, men koden sletter ikke arbejdsrum og undervisningsdata, selv om dialogen lover det. Set i koden, ikke rettet.
12. **Allerførste gemning:** To faner på en helt ny konto kan ud fra koden overskrive hinanden uden konfliktbesked, fordi begge starter på revision 1. Ikke testet eller rettet.
13. **Ældre SkoleABC-køb** uden ordrenummer skal refunderes manuelt.

## Ejeren skal godkende eller levere

1. Separat Brevo-konto og API-nøgle til Eduars.
2. DNS-ændringer på eduars.com, og eventuelt rapportposten på zebiza.com.
3. En testmodtager til den første rigtige mail.
4. Værdien af `EDUARS_TRUST_PROXY` i produktion.
5. At SkoleABC-afsenderen må ændres til at sende `orderId`.
6. Hvad der skal slettes, når en konto slettes (restrisiko 11).
