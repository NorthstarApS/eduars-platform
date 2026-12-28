# GitHub Governance, Deploy Keys & Teknisk vs. Procesmæssig Håndhævelse

**Dato:** 28. december 2026 (CET)
**GitHub-konto:** `NorthstarApS` (private repositories: `NorthstarApS/eduars-platform`, `NorthstarApS/numio`)

## 1. Status for GitHub-adgang fra evo

- **Re-tjek 28. dec 2026:** `gh` CLI er ikke installeret/autentificeret på evo, og `ssh -T git@github.com` returnerer `Permission denied (publickey)`.
- **Forberedte deploy-nøgler på evo (IKKE registreret på GitHub endnu — afventer ejerens godkendelse):**

| Repository | Nøglesti på evo (chmod 600) | SSH Host-alias | SHA-256 Fingerprint (ED25519) | Status |
|---|---|---|---|---|
| `NorthstarApS/eduars-platform` | `/root/.ssh/deploy-keys/eduars-platform-deploy` | `github-eduars-platform` | `SHA256:xNmVN03LeWtvH+cntIRYgnMXKlZRmLVWuJjOYSi6Jqk` | Forberedt lokalt — afventer registrering på GitHub |
| `NorthstarApS/numio` | `/root/.ssh/deploy-keys/numio-deploy` | `github-numio` | `SHA256:ulBLY/mUy+7Hb58kgpkNp28cocAClHKBBgYZDwla0tk` | Forberedt lokalt — afventer registrering på GitHub |

- Nøglerne ligger **uden for** alle Git-repositories under `/root/.ssh/deploy-keys/` (`chmod 700`), private nøgler har `chmod 600`, og `/root/.ssh/config` (`chmod 600`) anvender `IdentitiesOnly yes` pr. host-alias.
- **Næste trin efter ejerens godkendelse:** Registrer de to offentlige nøgler som repository-specifikke Deploy Keys med skriveadgang (`Allow write access`) på hhv. `NorthstarApS/eduars-platform` og `NorthstarApS/numio`, og opdater derefter `origin` på evo til `git@github-eduars-platform:NorthstarApS/eduars-platform.git` og `git@github-numio:NorthstarApS/numio.git`.

## 2. Hvad der er teknisk håndhævet vs. kun procesregler

| Kontrol | Type | Hvad det faktisk håndhæver | Kendt begrænsning |
|---|---|---|---|
| **`.githooks/pre-push` + `core.hooksPath .githooks` på evo** | **Teknisk (lokalt på evo)** | Blokerer ethvert `git push` til `refs/heads/main` samt alle `--force` / non-fast-forward pushes fra evo. | Kan omgås med `git push --no-verify` eller fra en maskine, hvor `core.hooksPath` ikke er sat. |
| **`.github/workflows/ci.yml` (GitHub Actions)** | **Teknisk (verifikation i CI)** | Kører `npm ci`, `npm run typecheck`, `npm test` (enhedstests uden DB) og `NODE_ENV=production npm run build` ved push og PR på `develop`, `main`, `release/*`, `feature/*`, `fix/*`, `design/*`, `qa/*`. | På GitHub Free-planen for private repositories kan CI **ikke** teknisk blokere en merge til `main` uden opgradering til GitHub Pro/Team (branch protection rulesets). |
| **GitHub Branch Protection på `main`** | **Ikke teknisk aktiv (GitHub Free)** | Ikke tilgængelig for private repositories på gratis konto. | Beskyttelse af `main` på server-siden er derfor **procesbaseret** indtil GitHub-planen opgraderes eller repoet flyttes til en organisation med branch protection. |
| **`AGENTS.md` & `docs/BRANCH_STRATEGY.md`** | **Procesregel** | Kræver isolerede worktrees, `--no-ff` merges til `develop`, ingen force-push, ingen direkte commits til `main`, og uafhængig QA før release. | Kræver disciplin hos agenter og udviklere; håndhæves ikke af GitHub-serveren. |
