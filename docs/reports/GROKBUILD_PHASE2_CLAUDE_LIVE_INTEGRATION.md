# GrokBuild: isoleret integration af Claude-adgang og live-levering

**Dato:** 29. december 2026
**Branch:** `integrate/grokbuild-phase2-claude-live`
**Udgangspunkt:** `origin/develop` `04ff730`
**Status:** Udviklertestet. Ikke uafhængigt QA-godkendt og ikke releaseklar. Ikke flettet til `develop`.

## Tips ved start

| Reference | Commit |
|---|---|
| `origin/develop` | `04ff730833cd24611d1c8087bc0447796108a236` |
| `origin/main` | `eac36a8c69e26df6e2e73c0d6bcaa6884e92c153` |
| `origin/feature/grokbuild-claude-integration` | `38b228f433985d9460c1dee8d01a7f91d331da6e` |
| `origin/fix/grokbuild-live-delivery` | `77f61c02ee3749e800d37337c9b6409afc76935a` |
| `origin/feature/phase2-oidc-login` (kun læst) | `aadad7fa07550fc4d43756f4f90b9b9154bd8149` |

Offentlig GitHub Actions: Eduars CI #19 på `38b228f` og #20 på `77f61c0` er completed successfully.

## Hvad hver branch faktisk ændrer

### `feature/grokbuild-claude-integration`

Ikke en Claude-modelintegration. Branchen merger `feature/claude-platform-system-mail` og retter SkoleABC-adgang:

- webhook afviser ugyldig JSON og manglende felter med 400
- ukendt hændelsestype bruger ikke event-id
- samme køb giver samme indløsningskode ved gensendelse
- refundering før køb lukker adgangen
- indløsningsside `/konto/indloes` og kontolink
- WooCommerce-afsender som udkast, ikke installeret

Ingen nye migrationer. Overlap med OIDC: `src/lib/account-texts.ts` og `src/routes/$locale/konto/index.tsx`.

### `fix/grokbuild-live-delivery`

Live-rum genindlæser kun det aktuelle rum. En ældre databasekopi må ikke overskrive en nyere lærerændring i hukommelsen. Join tælles pr. IP og rumkode, med højere loft pr. IP. Åbning af rum er hævet, så en skole bag én IP ikke blokeres. Ingen migrationer. Intet overlap med OIDC-kontofiler.

## Merge-rækkefølge

1. `origin/feature/grokbuild-claude-integration` → `04ce862`
2. `origin/fix/grokbuild-live-delivery` → `82f5414`

Kildekoden overlappede ikke. Eneste konflikt var metadata i `docs/maturity/product-maturity-register.json`. Begge faglige opdateringer er beholdt. Ingen eksisterende funktion er fjernet.

`c3710f0` tilføjer denne rapport, sikkerhedsscan, ærlig modenhedsopdatering og CI-trigger for `integrate/*`.

## Afprøvet på isoleret miljø

Database `eduars_grokbuild_integrate`. Port `127.0.0.1:5288`. Lokal mail. Syntetiske brugere. Env-fil uden for repo, mode 600. Migration 007 kørt før test.

| Kontrol | Resultat |
|---|---|
| `npm ci` | Bestået, med EBADENGINE-advarsler på Node 20 |
| `npm run migrate` | 001–007 + auth |
| `npm run typecheck` | Bestået |
| `npm test` | 2 + 143 bestået, 0 fejlet |
| `NODE_ENV=production npm run build` | Bestået |
| `npm run build:hash` | `a7a542361d09259c11b265f3f0788ede266835d28d4233ebf5d2c4d6286b0623` |
| `php integrations/skoleabc-woocommerce/tests/run.php` | 51 af 51 |
| Browser, Chromium på 127.0.0.1:5288 | 18 af 18 udviklertjek bestået |
| GitHub CI | Eduars CI #21 på `18c4c41` completed successfully |

Browser: to lærere oprettet med lokal mail, klasser med syntetiske elever, live-rum, elev-join, lærerens næste spørgsmål synligt for eleven, indløsningsside, 1920×1080 og 390 px smoke. To lærere kunne ikke læse hinandens klasser. Webhook uden signatur og med forældet signatur gav 401. Elev-poll og elevside lækkede ikke teacher token.

## Hvorfor `develop` ikke er flettet

Merge-kriterierne er ikke alle opfyldt:

- `feature/phase2-oidc-login` ændrer de samme kontofiler som SkoleABC-indløsningen: `src/lib/account-texts.ts` og `src/routes/$locale/konto/index.tsx`. Tidligere instruks er, at Grok Bot samler `develop`, fordi OIDC rører de filer.
- Integrationsbranchen er udviklertestet, ikke uafhængigt QA-godkendt.
- Sikkerhedsscan fandt ingen live secrets, der ville blive ny-eksponeret, men OIDC-konflikten er nok til at stoppe merge.

`develop`, `main`, staging, RC1 og produktion er ikke ændret i denne kørsel. Frossen staging-tjeneste var allerede inactive ved observation; den er ikke genstartet.

## Node.js 20

Vedligeholdelsesopgave, ikke udført her:

1. Installer Node 22 LTS på evo ved siden af den nuværende runtime, uden at røre staging/produktion i samme skridt.
2. Sæt CI `node-version` til 22.
3. Kør `npm ci`, typecheck, test, production build og isoleret browserrejse på Node 22.
4. Først derefter skift udviklingsruntime. Node 20 skal ikke blive på CI efter EOL.

## Næste konkrete opgave

Uafhængig gennemgang af `integrate/grokbuild-phase2-claude-live`. Grok Bot afslutter OIDC på `feature/phase2-oidc-login`. Først når OIDC og denne integrationsbranch er afstemt på kontofilerne, og uafhængig QA har set den konkrete build, kan merge til `develop` overvejes.
