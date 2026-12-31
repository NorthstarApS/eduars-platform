# Eduars RC-plan 2026-12-31

Dette er en plan. Der er ikke oprettet en RC-branch. Der er ikke merget til `develop`, `main` eller `release`. Release er ikke godkendt.

## Hvad der må releases senere

En releasekandidat må først pege på den commit, der skal releases, når den commit har uafhængig QA uden blokerende fund.

`7b52fdd63cc4965331aac271e7eff18d1f164469` har uafhængig QA med otte PASS og ingen blokerende fund. Den commit er ikke længere slutcommit. Tidstager-kladden er rettet i `c311ffd`. `c311ffd` skal have ny uafhængig QA. Tidligere QA arves ikke.

Sproggennemgang og originalt ikonsæt er stadig åbne. Intet sprog er erklæret færdigt. Lucide er midlertidig. Afsnit 9 er ikke opfyldt.

## Før en RC-branch

1. Ejeren giver GO til at fortsætte mod RC.
2. Uafhængig QA kører på den præcise slutcommit.
3. Sproggennemgang og ikonsæt er enten færdige eller udtrykkeligt accepteret som åbne af ejeren.
4. Først derefter må en `release/*`-branch oprettes fra den QA-godkendte commit.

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

## Stadig kræver QA eller ejerens GO

- Ny uafhængig QA på `c311ffd`
- Native sproggennemgang
- Originalt ikonsæt og eventuelle Envato-køb
- Ejerens GO før RC-branch, merge til `develop`, `main` eller `release`, og før produktion
