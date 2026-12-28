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
| `f94d05c` | Første udgave af dokumentationen |
| `557ebba` | Opdateret brief: proxykæde, skole-IP, testlinks, maillog og snævrere SkoleABC-ændring |
| Seneste commit på branchen | Denne rapport, mail- og webhookdokumentation og modenhedsregister |

## De seks fund

### 1. IP kunne forfalskes
Better Auth brugte `x-forwarded-for`, selv om proxytillid var slået fra. Nu fjerner serveren klientens egen værdi og sætter selv en intern header efter reglerne i `rate-limit.server.ts`. Indstillingen vælger præcis én kilde:

| `EDUARS_TRUST_PROXY` | Kilde | Krav til proxyen |
|---|---|---|
| Tom (standard) | Ingen. Klienten er ukendt | – |
| `cloudflare` | Kun `CF-Connecting-IP` | Serveren må kun kunne nås gennem Cloudflare |
| `x-real-ip` | Kun `X-Real-IP` | Proxyen skal overskrive headeren |
| `x-forwarded-for` | Kun den sidste adresse i `X-Forwarded-For` | Proxyen skal tilføje klientens adresse sidst |
| `1` / `true` (ældre) | `X-Real-IP` og `X-Forwarded-For` | Er begge sat, skal de være ens; ellers er klienten ukendt |

Der er ikke længere fald tilbage til andre headere i `cloudflare`. Live-ruterne bruger samme funktion og får samme regler.

### 2. Én klient kunne spærre login for alle
Fejlen fandtes to steder: i ruten og i Better Auths egen fælles grænse. Better Auths grænse er slået fra og erstattet af `src/server/auth-guard.server.ts`, som bruger tre nøgler:

| Nøgle | Login | Oprettelse, magic link, nulstilling og gensend bekræftelse |
|---|---|---|
| IP + konto | 10 pr. 5 min. | 5 pr. 15 min. |
| Konto på tværs af IP'er | 50 pr. 5 min. | 15 pr. 15 min. |
| IP alene | 120 pr. min. | 60 pr. min. for hver |

- Alle POST-kald til auth fra én IP har desuden et loft på 300 pr. minut. En skole bag én IP bliver derfor ikke spærret, fordi mange logger ind samtidig.
- Uden kendt IP bruges kun kontoen, med den strenge grænse. Der er ingen fælles spand for ukendte klienter.
- Kontoen er e-mailen med små bogstaver, gemt som SHA-256. IPv6 tælles pr. /64-netværk.
- Tjek af adgangskode i en åben session (skift kode, slet konto) er begrænset til 10 pr. 15 minutter pr. bruger.

### 3. Der var ingen side til ny adgangskode
`/{sprog}/konto/nulstil/` er en separat rute, der kalder `resetPassword`. Serveren kontrollerer tokenet, når der gemmes: ugyldigt, udløbet og brugt giver samme klare besked og en knap til et nyt link. Fejltekster findes på dansk, engelsk, tysk, svensk og norsk. Tokenet står efter `#` i linket og kommer derfor ikke i URL'er, serverlogs eller Referer.

### 4. Sessioner og tokens
- `revokeSessionsOnPasswordReset` er slået til. Nulstilling lukker alle brugerens sessioner og sletter andre ventende nulstillings- og loginlinks.
- Magic link bruger Better Auths `storeToken: "hashed"`.
- Nulstillingstokens bruger Better Auths `verification.storeIdentifier: "hashed"`.
- Bekræftelseslinks er signerede og gemmes ikke. De virker i 1 time, og gentagen brug ændrer intet.

### 5. Mail
Linket gemmes ikke i `mail_outbox.body`. Testtransporten skriver det i en fil i `EDUARS_MAIL_OUTBOX` med rettighed `0600`, og filen skrives aldrig på et rigtigt produktionssite. `/api/mail/preview` læser filen, så repoets E2E-scripts, der bruger preview, skal ikke ændres. Alle mailfejl skrives også maskeret i serverloggen. Status, genforsøg, dubletter og grænser er beskrevet i `docs/P0_3_SYSTEM_MAIL.md`, afsnit 5–7.

### 6. SkoleABC-refundering
En refundering eller annullering lukker kun købet med samme produkt og ordre. Uden ordrenummer bruges e-mail, men kun ved præcis ét køb. Ellers lukkes intet. Testen viser, at andre købere af samme produkt beholder adgangen. Svaret til afsenderen og webhook-ruten er uændret. Hændelsen behandles nu i én transaktion, så en refundering ikke kan blive markeret som behandlet, mens adgangen stadig er åben. Se `docs/SKOLEABC_WEBHOOK_CONTRACT.md`.

**Øvrig gennemgang fra første brief:** Samtidige `claimGrant`-kald giver nu kun én bruger adgang, og materialet hentes igen, hvis læreren gemmer imens. `addMemberByEmail` opretter altid en invitation uden at slå adressen op, så hverken svar eller medlemsgrænse afslører, om kontoen findes.

### Fundet undervejs og rettet

- Skift af adgangskode lukker nu altid andre enheder og sender en sikkerhedsmail.
- Oprettelse med en eksisterende adresse gav intet spor til ejeren. Ejeren får nu en mail; skærmen viser det samme som før.
- Samtidige første kald kunne oprette flere arbejdsrum til samme lærer.
- Rate limit-lageret kunne slette grænser med langt vindue for tidligt og vokse uden loft.
- Indløsning af køb begrænses pr. bruger i stedet for i én fælles spand.
- Loginfejl vises nu på brugerens sprog, og bekræftelsen kan sendes igen (F8).

## Test

| Kontrol | Resultat |
|---|---|
| `npm run typecheck` | Bestået |
| `npm test` | Bestået: 106 + 2 (før opgaven: 69 + 2) |
| `NODE_ENV=production npm run build` | Bestået |
| Browserrejse mod production-build på `127.0.0.1:4688` | Bestået: 15 kontroller |
| Migration 007 ned, op og op igen | Bestået i en transaktion, der blev rullet tilbage |

Browserrejsen dækkede oprettelse, bekræftelse, login på to enheder, nulstilling fra en tredje, lukning af begge gamle sessioner, afvisning af gammel kode og brugt link samt køb og refundering over HTTP. Den fandt en fejl, som enhedstestene ikke kunne se: serverens `Request`-objekt kunne ikke kopieres. Den er rettet og har fået en regressionstest. Browserscriptet ligger ikke i repoet.

Regressionstests: `tests/p2-mail-delivery.test.ts`, `tests/p2-auth-recovery.test.ts` og `tests/p2-access-integrity.test.ts`. I `tests/p0-3-system-mail.test.ts` er testadresserne gjort unikke pr. kørsel, ellers rammer gentagne kørsler den nye modtagergrænse.

## Til integrationen

- Kør migration 007 **før** den nye kode startes. Mail, webhook og invitationer bruger de nye kolonner.
- **Ændret fælles fil:** `src/routes/$locale/konto/index.tsx` (ca. 80 linjer): oversatte fejl, gensend bekræftelse, besked efter bekræftelse og svar på invitation.
- `state.tsx`, `storage.ts`, `i18n.ts`, `TimerStudio.tsx`, `WorkspaceConflictDialog.tsx`, `FREEZE_REGISTER.md`, styles, live- og drag and drop-kode er ikke rørt. `src/routeTree.gen.ts` er autogenereret; ved konflikt genskabes den med et build.
- De nye kontotekster ligger i `src/lib/account-texts.ts`. Tysk, svensk og norsk mangler redaktionel gennemgang (spor 5). Mails findes kun på dansk.
- QA skal læse links i `EDUARS_MAIL_OUTBOX` eller via preview, ikke i `mail_outbox.body`.
- En inviteret lærer bliver først medlem, når personen næste gang åbner sin kontoside.

## DNS-forslag

Står i `docs/P0_3_SYSTEM_MAIL.md`, afsnit 8. Intet er ændret.

- Brevos API-dokumentation bekræfter, at der kræves Brevo-kode, DKIM og DMARC. Værdierne kommer fra Eduars' egen konto.
- SPF-kravet er **ikke verificeret**. Den nuværende post foreslås uændret, medmindre Brevo-kontoen beder om en `include`. Den skal i så fald ind i den samme post.
- zebiza.com har ikke godkendt at modtage DMARC-rapporter for eduars.com. Forslag: brug en rapportadresse på eduars.com.

## Restrisici

1. **`EDUARS_TRUST_PROXY` er afgørende i produktion.** Uden den er der ingen grænse pr. klient, kun pr. konto. Et angreb spredt over mange adresser bremses ikke. Slå den kun til, når serveren kun kan nås gennem proxyen.
2. **En bestemt konto kan stadig spærres midlertidigt.** Uden kendt IP kræver det 10 forsøg på 5 minutter, med kendt IP 50 fra mindst fem adresser. Ejeren kan bruge magic link eller nulstilling, som har egne grænser.
3. **SkoleABC-webhooken** er bevidst uændret ud over tilbagekaldelsen: Fremmede kald kan bruge dens fælles grænse på 60 pr. minut op, når proxytillid er slået fra, indløsningskoden har kun 40 bit tilfældighed, og en refundering, der kommer før købet, lukker ikke adgangen.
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
4. Værdien af `EDUARS_TRUST_PROXY` i produktion. `cloudflare` passer, hvis trafikken kun kan komme gennem Cloudflare.
5. At SkoleABC-afsenderen må ændres til at sende `orderId`.
6. Hvad der skal slettes, når en konto slettes (restrisiko 11).
