# Eduars RC-plan 2026-12-31

Release er ikke godkendt. Der er ikke merget til `develop`, `main` eller `release`. Produktion, frossen staging, checkout og DNS er ikke rørt.

## QA-godkendt commit og RC-branch

Uafhængig QA af `642cf21ec685686b4e0ae75bf247747623ce799b` er PASS uden blokerende fund. Rapport: `docs/reports/EDUARS_INDEPENDENT_QA_642cf21.md`.

RC-branchen `release/2026-12-31-director-rc` peger på den QA-godkendte commit `642cf21ec685686b4e0ae75bf247747623ce799b`.

Senere docs-commits på `integrate/eduars-20261231-director` ændrer ikke RC-branchens commit. En ny produktcommit kræver ny uafhængig QA. Tidligere QA arves ikke.

QA noterede en residual, der ikke blev vurderet som blokerende: efter genindlæsning af en kørende tidstager fortsatte uret fra den gemte tid, mens min/sek-felterne viste `5` og `0`.

## Hvad der stadig er åbent

Sproggennemgang og originalt ikonsæt er stadig åbne. Intet sprog er erklæret færdigt. Lucide er midlertidig. Afsnit 9 er derfor ikke fuldt opfyldt.

## Backup før release

Når ejeren senere giver GO til en faktisk release, og først da:

1. Notér den kørende produktionscommit, build-hash og database-migrationsniveau.
2. Tag en databasebackup og en filbackup af den kørende app, og gem dem uden for den offentlige kode.
3. Bekræft at backup kan læses, før noget skiftes.
4. Rør ikke frossen staging, RC1, RC2, RC3, checkout, betaling eller DNS som del af denne plan.

## Rollback

1. Stop den nye proces.
2. Sæt den forrige kendte build tilbage.
3. Gendan databasen kun, hvis en migration er kørt og den nye kode ikke kan køre på den gamle database. Migrationer i dette spor skal forblive additive.
4. Bekræft login, klasse, live-rum og gemt lærerarbejde på den gendannede build.
5. Skriv hvilken commit der kører efter rollback.

## Stadig kræver ejerens GO

- Merge af RC-branchen til `develop`
- Merge til `main` eller `release`
- Produktion
- Om sproggennemgang og originalt ikonsæt skal være færdige før release, eller accepteres som åbne
- Envato-køb, hvis det originale ikonsæt skal bruge licenserede filer
