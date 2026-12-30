# GrokBuild RC3 freeze — 30 December 2026

**Status:** `NOT_RELEASE_READY`  
**This RC is a TEST_CANDIDATE for isolated testing of later verified fixes. It is not release-ready.**  
**Do not merge to `develop` or `main`. Do not replace frozen staging. Do not touch production.**

Secrets, passwords, connection strings, and `.env` values are omitted.

## Identity

| Item | Value |
|---|---|
| RC branch | `release/2026-12-30-rc3` |
| RC freeze-docs commit with first CI | `d64ce4afc1c1b8a60fd6fa5d6aeae76733b48d5e` |
| Source / code commit | `6035b48d4b52d8fdd771502fce6bb3240eff346b` |
| Source branch | `fix/grokbuild-live-samekind-cap` |
| Implementation commit | `20908d597958c275ac9e29007fe7117fe1e05b63` |
| Worktree | `/mnt/ai-data2/eduars/worktrees/release-2026-12-30-rc3` |
| Director QA verification of source | `/mnt/ai-data2/eduars/reports/command-center/eduars-director-live-samekind-cap-qa-verify-2026-12-30.json` |
| Director verdict on source | `VERIFIED_QA_PASS` on the feature branch only |
| Independent QA of this RC3 freeze | not run; comes after Director verifies this freeze |
| RC2 (untouched) | `release/2026-12-29-rc2` @ `a1ceee0d31fb08b98dadb92f76bb636db13397c0` |
| RC1 (untouched) | `release/2026-12-28-rc1` @ `99f3f5275cfe70586c4bdb35bf86339e4dc778dd` |
| Main repo | remained on `main` @ `eac36a8c69e26df6e2e73c0d6bcaa6884e92c153` |
| develop | remained @ `04ff730833cd24611d1c8087bc0447796108a236` |
| Node | `v20.20.2` |
| Build hash (SHA-256, 284 files) | `ce151776a1569d340b7fc566f5500191069eced933ca2d68a26c1521cef619c3` |
| Client entry | `/assets/index-r-YQg-nB.js` `dcf7172d352e9a6f923abc935ffeef5383faa5175ffca6708ceea1dc1be1f015` |
| Server entry | `server/index.mjs` `7dc5b2241662b27110dd5e520f5898ead000b75c08be99f60b3b7f8ddac2eca6` |
| Frozen `.output` copy | `/mnt/ai-data2/eduars/reports/rc-2026-12-30/frozen-output` |

Fetch was done first. After fetch, `origin/fix/grokbuild-live-samekind-cap` was still `6035b48d4b52d8fdd771502fce6bb3240eff346b`. No newer independently verified tip existed. `6035b48` is a descendant of RC2 `a1ceee0` and of the later Director-verified wave tips through Wave 4 remaining defects.

The production build hash is from source commit `6035b48`. Later RC commits, if any, are freeze documentation only.

## Isolation

| Item | Value |
|---|---|
| Database | `eduars_rc3_20261230` |
| Restore database | `eduars_rc3_restore_20261230` |
| Port | `127.0.0.1:5327` (confirmed free before start) |
| Mail | `EDUARS_MAIL_TRANSPORT=local` |
| Staging env | `EDUARS_NO_STAGING_ENV=1` |
| Env file | `/home/grokbot/.eduars/rc3-20261230.env`, mode 600, outside the repo |
| Users | synthetic `@example.test` |
| Migrations | `001`–`008` plus Better Auth; 46 public tables |
| QA baseline | `127.0.0.1:4391` remained listening, `/api/health` 200 |
| Numio ports | `4390` / `5180` / `4295` / `4297` / `4298` untouched |
| `orchestration.db` and viniko-director state | untouched |
| Heartbeat files | `eduars-qa-independent.json`, `eduars-status.json`, `eduars-orchestration.json` not overwritten |

## Staging investigation (observe only)

`eduars-platform-staging.service` was **not** started, restarted, enabled, or overwritten.

| Observation | Evidence |
|---|---|
| Unit | `/etc/systemd/system/eduars-platform-staging.service`; enabled; `Restart=on-failure` |
| Working directory | `/opt/eduars-platform-staging` |
| Last known port | `4188` |
| Current state | `inactive (dead)` since Mon 2026-12-28 22:26:47 UTC |
| Last run | started 2026-12-28 19:19:38 UTC |
| Exit | `status=0/SUCCESS`; `Result=success`; `NRestarts=0` |
| Port 4188 now | not listening |
| Host reboot | none; boot 2026-12-19 |

Last Node stdout at stop:

```text
Stopping server gracefully (5s)... Press Ctrl+C again to force close.
Server closed successfully.
```

Cause supported by evidence: the Node process shut down gracefully and exited 0. Because the unit uses `Restart=on-failure`, systemd left the service inactive. Who or what sent the interrupt is **unknown**. Staging remains frozen and was left inactive.

## Automated checks on this RC worktree

| Check | Result |
|---|---|
| `npm ci --include=dev` | PASS (Node 20 EBADENGINE warnings) |
| `npm run migrate` | PASS (`001`–`008` + auth tables) |
| `npm run typecheck` | PASS |
| `npm test` | PASS (2 + 223, 0 failed) |
| `NODE_ENV=production npm run build` | PASS |
| Short smoke | PASS: `/api/health` 200 `db:true`; `/da-dk/konto/` 200 with `Konto`; `/sv-se/klasse/` 200 `lang="sv-SE"` |
| GitHub CI on `d64ce4a` | PASS: https://github.com/NorthstarApS/eduars-platform/actions/runs/52648837068 |

## Backup and restore (this RC database)

The RC2 dump was **not** used.

1. Migrated `eduars_rc3_20261230`.
2. Created synthetic teacher `rc3-teacher-20261230@example.test` through the running app (sign-up, local mail verify, sign-in).
3. Saved labelled class `RC3-SYNTH-KLASSE-20261230` with student `RC3 Elev A` through `/api/workspace`.
4. `pg_dump -Fc` of `eduars_rc3_20261230`.
5. Restored into separate database `eduars_rc3_restore_20261230`.
6. Compared row counts and the synthetic class/teacher/student names.

Dump (mode 600, not in Git): `/mnt/ai-data2/eduars/reports/rc-2026-12-30/eduars_rc3_20261230.dump`  
Dump SHA-256: `fd98272a06cb7acc4687e5cb4ff95007c5a2f37655936078108dd7ba24128297`

| Relation | Source | Restore |
|---|---|---|
| `user` | 5 | 5 |
| `session` | 1 | 1 |
| `account` | 1 | 1 |
| `verification` | 1 | 1 |
| `schema_migrations` | 8 | 8 |
| `organizations` | 60 | 60 |
| `memberships` | 62 | 62 |
| `workspaces` | 50 | 50 |
| `classes` | 14 | 14 |
| `students` | 21 | 21 |
| `boards` | 3 | 3 |
| `lessons` | 25 | 25 |
| `workspace_snapshots` | 39 | 39 |
| `mail_outbox` | 10 | 10 |
| Synthetic class | `RC3-SYNTH-KLASSE-20261230` | same |
| Synthetic teacher | present | present |
| Synthetic student | `RC3 Elev A` | present |

**Result:** `BACKUP_RESTORE_PASS`

`npm test` wrote extra synthetic rows into the isolated RC3 database before the dump. Those rows are included in the counts above. Staging, RC1, RC2, and baseline databases were not used. The labelled RC3 class is absent from `eduars_qa_indep_20261229` and `eduars_rc2_20261229`.

## Rollback of the isolated RC process

This rollback applies only to the isolated RC3 process and RC3 databases. It does not start, stop, or replace staging or production.

1. Stop the isolated RC3 Node process on `127.0.0.1:5327` only. Do not run `systemctl` against `eduars-platform-staging.service`.
2. To return the isolated process to this frozen build, restore `/mnt/ai-data2/eduars/reports/rc-2026-12-30/frozen-output` over the RC3 worktree `.output` directory, then start `node .output/server/index.mjs` with the RC3 env file (`EDUARS_NO_STAGING_ENV=1`, port 5327). Confirm `npm run build:hash` equals `ce151776a1569d340b7fc566f5500191069eced933ca2d68a26c1521cef619c3`.
3. To return the isolated RC3 database to the post-seed dump, restore `/mnt/ai-data2/eduars/reports/rc-2026-12-30/eduars_rc3_20261230.dump` into `eduars_rc3_20261230` only. Do not restore into `eduars_staging`, `eduars_rc1`, `eduars_rc2_20261229`, or `eduars_qa_indep_20261229`.
4. RC2 remains `release/2026-12-29-rc2` @ `a1ceee0`. Do not rewrite that branch.
5. Frozen staging files under `/opt/eduars-platform-staging` stay unchanged.

There is no earlier RC3 build. “Previous build” for this candidate is this frozen `.output` snapshot of source commit `6035b48`.

## Secret scan

Tracked files on the RC worktree: `.env.example` only among env files, no private keys, no dump files, no live database URLs with passwords. `.env.example` and CI use labelled placeholders / ephemeral CI credentials. Test files contain labelled mock Brevo keys only. RC3 env and dump stay outside Git, mode 600.

## OIDC

OIDC remains **BLOCKED** pending secrets and owner scope. Google/Microsoft OAuth credentials are absent from grokbot env files. They were not invented. `feature/phase2-oidc-login` is not in this RC.

## Continuous QA versus this candidate

Continuous independent QA still tracks develop `04ff730833cd24611d1c8087bc0447796108a236` and still lists the original QA-P1/P2 bugs open on that baseline. Later feature-branch independent QA passes, including same-kind live-room cap `VERIFIED_QA_PASS` at `6035b48`, do not close those baseline bugs and do not make this RC release-ready.

No module is independently approved at maturity 5. `ai_session_autostart=false` remains a resume blocker for GrokBuild AI sessions.

## Release assessment

**RC3 is a TEST_CANDIDATE. RC3 is not release-ready.**

This freeze records an isolated test candidate from the latest Director-verified tip. Independent QA of RC3 has not been run. Maturity is not raised. Staging was not restarted. Do not merge to `develop` or `main`.
