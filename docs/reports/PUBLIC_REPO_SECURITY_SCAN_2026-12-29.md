# Offentlig repository: sikkerhedsscan

**Dato:** 29. december 2026
**Branch for rapporten:** `integrate/grokbuild-phase2-claude-live`
**Repository:** `NorthstarApS/eduars-platform`
**Synlighed ved scanning:** public (`private: false`, `visibility: public`)
**Beskrivelse på GitHub:** stadig «private development repository»

Offentlig synlighed blev ønsket af ejeren i denne samtale. Denne kørsel har **ikke** ændret synlighed, og synlighed må ikke ændres herfra.

Ingen hemmelige værdier står i denne rapport.

## Omfang

- `git fetch --all` fra evo, derefter lokal scanning af alle 33 remote branches og 91 commits.
- 507 unikke stier og 623 tekst-blobs i historikken.
- Offentlig GitHub-side, Actions-oversigt og security-oversigt.
- Der blev søgt efter `.env`, nøgler, dumps, backups, OAuth-hemmeligheder, webhook-hemmeligheder, Better Auth-hemmeligheder, Brevo-nøgler og database-URL'er med adgangskode.

## Fund: legitimationsoplysninger

| Sti | Branch/commit | Type | Live eller placeholder | Handling |
|---|---|---|---|---|
| `.env` og andre rigtige env-filer | alle branches og historik | env-fil | ikke committed | Ingen rotation ud fra Git. |
| `*.pem`, `*.key`, `id_rsa`, `id_ed25519` | alle branches og historik | privat nøgle | ikke committed | Ingen rotation ud fra Git. |
| dumps, `*.sql.gz`, backups, `.data/` | alle branches og historik | database/backup | ikke committed | Ingen rotation ud fra Git. |
| `.env.example` | alle aktuelle branches | database-URL, Better Auth-placeholder | placeholder (`SKIFT_…`) | Ingen rotation. |
| `.github/workflows/ci.yml` | CI-branches | ephemeral CI-database og CI-testsecret | placeholder til engangs-CI | Ingen produktionsrotation. |
| `src/server/auth.server.ts` | hele den publicerede historik | Better Auth-fallback | den tidligere hardkodede fallback findes ikke i Git-historikken | Ingen rotation ud fra Git. |
| `src/server/env.server.ts` | flere branches | Better Auth | kode læser miljøvariabel; svage mønstre er regex, ikke hemmeligheder | Ingen rotation. |
| `tests/*.ts` | develop og feature-branches | Brevo-/webhook-testnøgler | tydelige mock-/syntetiske værdier | Ingen rotation. |
| `integrations/skoleabc-woocommerce/tests/vector.json` | `feature/claude-platform-system-mail`, `feature/grokbuild-claude-integration` | webhook-testvektor | syntetisk | Ingen rotation. |
| `tests/p2-oidc-login.test.ts` | `feature/phase2-oidc-login` | Google/Microsoft test client secret | syntetisk testværdi | Ingen rotation. Ingen rigtige OAuth-secrets i Git. |
| `docs/architecture/OIDC_LOGIN.md` | `feature/phase2-oidc-login` | OAuth-variabelnavne | kun navne og opsætningsvejledning | Ingen secrets at tilbagekalde. |

**Konklusion om credentials:** Scanningen fandt ingen live API-nøgler, private nøgler, OAuth client secrets, Better Auth-produktionshemmeligheder, Brevo-nøgler eller database-adgangskoder i det offentlige Git-indhold. Rotation af de produktionshemmeligheder er **ikke** påkrævet ud fra Git-indholdet.

GitHub Secret Scanning-alarmer kunne ikke læses uden token. Den offentlige security-side viste ingen publicerede advisories og ingen `SECURITY.md`.

## Fund: intern infrastruktur, nu offentligt synlig

Dette er ikke adgangskoder, men det er følsomt driftsstof, som nu kan læses af alle:

- interne værtsnavne og LAN-adresser for udviklings- og mailmiljø
- stier til staging, backups og worktrees på udviklingsserveren
- deploy-key-stier, fingerprints og GitHub deploy-key-id i governance-dokumentet
- staging-port og servicenavn

Private deploy-nøgler ligger ikke i Git. Fingerprints er ikke private nøgler. Alligevel bør ejeren vurdere, om governance-dokumentet skal slankes, og om deploy-keys med skriveadgang er acceptable, nu hvor repositoryet er offentligt. Branch protection på `main` er stadig kun proces/hook, ikke GitHub-håndhævet for deploy keys.

## Merge-vurdering

En merge af GrokBuild-integrationsbranchen til `develop` ville **ikke** ny-eksponere live secrets, fordi de ikke findes i de scannede commits. Merge til `develop` er alligevel blokeret af OIDC-overlap på kontofiler. Se integrationsrapporten.

## Node.js

CI og evo kører Node.js 20. Node 20 er ude af maintenance. Afhængigheder som TanStack Start, Nitro og Kysely kræver Node 22. Opgraderingen er en vedligeholdelsesopgave og er ikke udført i denne runde.
