# GitHub Governance, Deploy Keys & Teknisk vs. Procesmæssig Håndhævelse

**Dato:** 28. december 2026 (CET)
**GitHub-konto:** `NorthstarApS` (private repositories: `NorthstarApS/eduars-platform`, `NorthstarApS/numio`)

## 1. Status for GitHub-adgang fra evo

- **Registreret 28. dec 2026 kl. 23:12 (CET) efter ejerens udtrykkelige godkendelse** ("Ja, registrer begge med skriveadgang"). Begge offentlige nøgler er registreret som repository-specifikke Deploy Keys med skriveadgang via `gh` fra ejerens Mac. De offentlige nøglers fingerprints blev verificeret på evo før registrering; kun de offentlige nøgler forlod evo.

| Repository | Nøglesti på evo (chmod 600) | SSH Host-alias | SHA-256 Fingerprint (ED25519) | GitHub deploy key ID | Status |
|---|---|---|---|---|---|
| `NorthstarApS/eduars-platform` | `/root/.ssh/deploy-keys/eduars-platform-deploy` | `github-eduars-platform` | `SHA256:xNmVN03LeWtvH+cntIRYgnMXKlZRmLVWuJjOYSi6Jqk` | `174804784` ("evo deploy") | Registreret med skriveadgang (`read_only=false`) |
| `NorthstarApS/numio` | `/root/.ssh/deploy-keys/numio-deploy` | `github-numio` | `SHA256:ulBLY/mUy+7Hb58kgpkNp28cocAClHKBBgYZDwla0tk` | `174804083` ("evo deploy") | Registreret med skriveadgang (`read_only=false`) |

- Nøglerne ligger **uden for** alle Git-repositories under `/root/.ssh/deploy-keys/` (`chmod 700`), private nøgler har `chmod 600`, og `/root/.ssh/config` (`chmod 600`) anvender `IdentitiesOnly yes` pr. host-alias. Ingen almindelige GitHub-kodeord, personlige tokens eller token-i-URL-remotes anvendes.
- **Remotes på evo:** Tidligere `origin` var `https://github.com/NorthstarApS/eduars-platform.git` og `https://github.com/NorthstarApS/numio.git`. Nu: `git@github-eduars-platform:NorthstarApS/eduars-platform.git` og `git@github-numio:NorthstarApS/numio.git`.
- **GitHubs host key:** Den ED25519-nøgle, evo har gemt for `github.com`, har fingerprint `SHA256:+DiY3wvvV6TuJJhbpZisF/zLDA0zPMSvHdkr4UvCOqU`, som matcher GitHubs publicerede nøgle (`https://api.github.com/meta`).
- **Verifikation:** `git fetch origin` lykkedes fra evo for begge repositories. `ssh -T github-eduars-platform` svarede "Hi NorthstarApS/eduars-platform! You've successfully authenticated".
- **Genregistrering 28. dec 2026 kl. 23:21 (CET):** De første push-forsøg fra evo blev afvist, fordi GitHub krævede `workflow`-scope for at oprette `.github/workflows/ci.yml`. Ejeren tilføjede derefter `workflow`-scope til `gh` på Mac'en. Den tidligere eduars-platform-nøgle `174804082` blev slettet, og den samme offentlige nøgle blev registreret igen som `174804784` efter verifikation af fingerprint. Numio har ingen `.github/workflows`, så numio-nøglen `174804083` er uændret.
- **Vigtigt om skriveadgang:** En deploy key med skriveadgang giver teknisk skriveadgang til **alle** branches i repositoryet, **også `main`**. GitHub håndhæver ikke branch-beskyttelse for deploy keys på den nuværende plan. Beskyttelsen af `main` mod push fra evo er derfor kun den lokale `/mnt/ai-data2/eduars/dev/githooks/pre-push` (som kan omgås med `--no-verify`) og agentprocesser.

## 2. Hvad der er teknisk håndhævet vs. kun procesregler

| Kontrol | Type | Hvad det faktisk håndhæver | Kendt begrænsning |
|---|---|---|---|
| **`/mnt/ai-data2/eduars/dev/githooks/pre-push` + `core.hooksPath /mnt/ai-data2/eduars/dev/githooks` på evo** | **Teknisk (lokalt på evo)** | Blokerer ethvert `git push` til `refs/heads/main` samt alle `--force` / non-fast-forward pushes fra evo. Gælder alle worktrees i både `eduars-platform` og `numio`, også `main`-checkoutene. Verificeret med simuleret input uden faktisk push: `main` afvises (exit 1), og en ny/fast-forward `develop`-ref tillades (exit 0). `.githooks/pre-push` i repoet er den versionsstyrede kopi; ændringer skal kopieres manuelt til den stabile placering. | Kan omgås med `git push --no-verify` eller fra en maskine, hvor `core.hooksPath` ikke er sat. |
| **`.github/workflows/ci.yml` (GitHub Actions)** | **Teknisk (verifikation i CI)** | Kører `npm ci`, `npm run typecheck`, `npm test` (enhedstests uden DB) og `NODE_ENV=production npm run build` ved push og PR på `develop`, `main`, `release/*`, `feature/*`, `fix/*`, `design/*`, `qa/*`. | På GitHub Free-planen for private repositories kan CI **ikke** teknisk blokere en merge til `main` uden opgradering til GitHub Pro/Team (branch protection rulesets). |
| **GitHub Branch Protection på `main`** | **Ikke teknisk aktiv (GitHub Free)** | Ikke tilgængelig for private repositories på gratis konto. | Beskyttelse af `main` på server-siden er derfor **procesbaseret** indtil GitHub-planen opgraderes eller repoet flyttes til en organisation med branch protection. |
| **`AGENTS.md` & `docs/BRANCH_STRATEGY.md`** | **Procesregel** | Kræver isolerede worktrees, `--no-ff` merges til `develop`, ingen force-push, ingen direkte commits til `main`, og uafhængig QA før release. | Kræver disciplin hos agenter og udviklere; håndhæves ikke af GitHub-serveren. |
