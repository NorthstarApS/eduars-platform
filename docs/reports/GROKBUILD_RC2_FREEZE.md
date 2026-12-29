# GrokBuild RC2 freeze — 29 December 2026

**Status:** `NOT_RELEASE_READY`  
**This RC is for testing fixes. It is not release-ready.**  
**Do not merge to `develop` or `main`. Do not replace frozen staging. Do not touch production.**

Secrets, passwords, connection strings, and `.env` values are omitted.

## Identity

| Item | Value |
|---|---|
| RC branch | `release/2026-12-29-rc2` |
| RC branch tip (freeze docs) | `a1b283fdaa817c404841b6b6bfea0fab36ad8316` |
| Source / code commit | `92d53721a943c8e6fd79e79e834b9287b40aca20` |
| Source branch | `integrate/grokbuild-qa-verified-20261229` |
| Worktree | `/mnt/ai-data2/eduars/worktrees/release-2026-12-29-rc2` |
| Independent QA report | `/mnt/ai-data2/eduars/reports/qa-grokbuild-qa-verified-20261229/INDEPENDENT_QA_REPORT.md` |
| Independent QA verdict | `COMBINED_CRITERIA_HOLD / NOT_RELEASE_READY` |
| Develop merge recommended by QA | No |
| RC1 (untouched) | `release/2026-12-28-rc1` @ `99f3f5275cfe70586c4bdb35bf86339e4dc778dd` |
| Main repo | remained on `main` @ `eac36a8c69e26df6e2e73c0d6bcaa6884e92c153` |
| Node | `v20.20.2` |
| Build hash (SHA-256, 281 files) | `eaaf548139e2db435a1629b71cb4183a05d900164f0ede1b85fc58406a350e57` |
| Client entry | `/assets/index-CXksHzZR.js` `72c750f208b76e16dc7b859f16a1cef002b5ae806346529b0d04dc6000bab314` |
| Server entry | `server/index.mjs` `0d7661c76668fe0baa789f098e8c52b6c164e344a8dcc2fd16b6d8bc4bb827d2` |
| Frozen `.output` copy | `/mnt/ai-data2/eduars/reports/rc-2026-12-29/frozen-output` |

Fetch was done first. After fetch, `origin/integrate/grokbuild-qa-verified-20261229` was still `92d53721a943c8e6fd79e79e834b9287b40aca20`.

## Isolation

| Item | Value |
|---|---|
| Database | `eduars_rc2_20261229` |
| Restore database | `eduars_rc2_restore_20261229` |
| Port | `127.0.0.1:5304` (confirmed free before start) |
| Mail | `EDUARS_MAIL_TRANSPORT=local` |
| Staging env | `EDUARS_NO_STAGING_ENV=1` |
| Env file | outside the repo, mode 600 |
| Users | synthetic `@example.test` |
| Migrations | `001`–`007` plus Better Auth; 45 public tables |
| QA baseline | `127.0.0.1:4391` remained listening, `/api/health` 200 |
| Numio ports | `4390` / `5180` / `4295` / `4297` / `4298` untouched |
| `orchestration.db` and viniko-director state | untouched |

## Staging investigation (observe only)

`eduars-platform-staging.service` was **not** started, restarted, enabled, or overwritten.

| Observation | Evidence |
|---|---|
| Unit | `/etc/systemd/system/eduars-platform-staging.service`; enabled; `Restart=on-failure` |
| Working directory | `/opt/eduars-platform-staging` |
| Last known port | `4188` (from staging env key `PORT`; value confirmed, other env values not printed) |
| Current state | `inactive (dead)` since Mon 2026-12-28 22:26:47 UTC |
| Last run | started 2026-12-28 19:19:38 UTC; duration 3h 7min |
| Exit | `status=0/SUCCESS`; `Result=success`; `NRestarts=0` |
| Port 4188 now | not listening |
| Host reboot | none; boot 2026-12-19 |

Last Node stdout at stop, decoded from the journal blob:

```text
Stopping server gracefully (5s)... Press Ctrl+C again to force close.
Server closed successfully.
```

Cause supported by evidence: the Node process shut down gracefully and exited 0. Because the unit uses `Restart=on-failure`, systemd left the service inactive. systemd did **not** log `Stopping eduars-platform-staging.service` at 22:26:47, unlike the documented restart at 19:19:38.

Who or what sent the interrupt is **unknown**. No matching `systemctl stop` / kill line was found in the journal around 22:26:47. Staging remains frozen and was left inactive.

## Automated checks on this RC worktree

| Check | Result |
|---|---|
| `npm ci --include=dev` | PASS (Node 20 EBADENGINE warnings) |
| `npm run migrate` | PASS (`001`–`007` + auth tables) |
| `npm run typecheck` | PASS |
| `npm test` | PASS (2 + 172, 0 failed) |
| `NODE_ENV=production npm run build` | PASS |
| Short smoke | PASS: `/api/health` 200 `db:true`; `/da-dk/konto/` 200 with `Konto`; `/sv-se/klasse/` 200 `lang="sv-SE"` |
| Public GitHub CI | PASS: Eduars CI run `52580877394` on `a1b283f` — https://github.com/NorthstarApS/eduars-platform/actions/runs/52580877394 |

## Backup and restore (this RC database)

The 28 December backup was **not** used.

1. Migrated `eduars_rc2_20261229`.
2. Created synthetic teacher `rc2-teacher-20261229@example.test` through the running app (sign-up, local mail verify, sign-in).
3. Saved labelled class `RC2-SYNTH-KLASSE-20261229` with student `RC2 Elev A` through `/api/workspace`.
4. `pg_dump -Fc` of `eduars_rc2_20261229`.
5. Restored into separate database `eduars_rc2_restore_20261229`.
6. Compared row counts and the synthetic class/teacher/student names.

Dump (mode 600, not in Git): `/mnt/ai-data2/eduars/reports/rc-2026-12-29/eduars_rc2_20261229.dump`  
Dump SHA-256: `d394f99366422e5b4a308e80bc77e14e0cb33d909a86e2647a0f3bfb5e301edd`

| Relation | Source | Restore |
|---|---|---|
| `user` | 4 | 4 |
| `session` | 2 | 2 |
| `account` | 1 | 1 |
| `verification` | 1 | 1 |
| `schema_migrations` | 7 | 7 |
| `organizations` | 45 | 45 |
| `memberships` | 47 | 47 |
| `workspaces` | 35 | 35 |
| `classes` | 7 | 7 |
| `students` | 10 | 10 |
| `lessons` | 24 | 24 |
| `workspace_snapshots` | 31 | 31 |
| `mail_outbox` | 10 | 10 |
| Synthetic class | `RC2-SYNTH-KLASSE-20261229` | same |
| Synthetic teacher | present | present |
| Synthetic student | `RC2 Elev A` | present |

**Result:** `BACKUP_RESTORE_PASS`

`npm test` wrote extra synthetic rows into the isolated RC2 database before the dump. Those rows are included in the counts above. Staging, RC1, and baseline databases were not used.

## Rollback of the isolated RC process

This rollback applies only to the isolated RC2 process and RC2 databases. It does not start, stop, or replace staging or production.

The isolated RC2 server on `127.0.0.1:5304` is stopped after freeze unless independent QA needs it immediately. Prefer stop.

1. Stop the isolated RC2 Node process on `127.0.0.1:5304` only. Do not run `systemctl` against `eduars-platform-staging.service`.
2. To return the isolated process to this frozen build, restore `/mnt/ai-data2/eduars/reports/rc-2026-12-29/frozen-output` over the RC2 worktree `.output` directory, then start `node .output/server/index.mjs` with the RC2 env file (`EDUARS_NO_STAGING_ENV=1`, port 5304). Confirm `npm run build:hash` equals `eaaf548139e2db435a1629b71cb4183a05d900164f0ede1b85fc58406a350e57`.
3. To return the isolated RC2 database to the post-seed dump, restore `/mnt/ai-data2/eduars/reports/rc-2026-12-29/eduars_rc2_20261229.dump` into `eduars_rc2_20261229` only. Do not restore into `eduars_staging`, `eduars_rc1`, or `eduars_qa_indep_20261229`.
4. RC1 remains `release/2026-12-28-rc1` @ `99f3f52`. Do not rewrite that branch.
5. Frozen staging files under `/opt/eduars-platform-staging` stay unchanged.

There is no earlier RC2 build. “Previous build” for this candidate is this frozen `.output` snapshot of source commit `92d53721`.

## Secret scan

Tracked files on the RC worktree: no `.env` except `.env.example`, no private keys, no dump files, no live database URLs with passwords. Test files contain labelled mock Brevo keys only. RC2 env and dump stay outside Git, mode 600.

## OIDC

OIDC remains **BLOCKED** pending secrets and owner scope. OAuth credentials are absent from grokbot env files. They were not invented. `feature/phase2-oidc-login` is not in this RC.

## Release assessment

**RC2 is not release-ready.**

Independent QA of the source commit held combined criteria and did not recommend a `develop` merge. This freeze records an isolated test candidate only. Maturity is not raised. Staging was not restarted.
