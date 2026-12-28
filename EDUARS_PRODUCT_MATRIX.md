# Eduars produktmatrix

28. december 2026. P0-dataintegritet. Platformen er **ikke** release ready.

Gæstelærer i «Kun lokalt» godkender ikke permanent funktionalitet. Primært scenarie er en autentificeret lærer med syntetisk `@example.test`-konto.

| Modul | Indlogget lærer | Gemmes på konto | Evidens 28.12 | Status |
|---|---|---|---|---|
| Konto / login | Ja | Better Auth + mail preview for `@example.test` | Staging: lærer A, lærer B, institutionsadmin | Testet, ikke færdigt |
| Klasser og elever | Ja | PostgreSQL snapshot + `classes`/`students` | 7.P0 med 28 elever efter lager-slet og staging-genstart | Testet, ikke færdigt |
| Grupper | Ja | `group_sets.rules/settings` + snapshot | Regler, lås, gemt hold, 10/20/35, umulige regler | Testet, ikke færdigt |
| Normalsider | Ja | `normal_page_docs` + snapshot | 2400-regel synlig, eksport/import/slet/gendan | Testet, ikke færdigt |
| Tavle | Ja | snapshot + `boards` | Dashboard åbner valgt tavle; tegning synlig | Testet, ikke færdigt |
| Lektionsflow | Ja | snapshot + `lessons` | P0 lektion genfundet efter genstart | Testet, ikke færdigt |
| Klassequiz | Ja | live Postgres + snapshot-rapporter | Elev deltog med kode | Testet, ikke færdigt |
| Klassevæg | Ja | live events + snapshot | Reload og procesgenstart bevarede sedler til godkendelse | Testet, ikke færdigt |
| Afstemning | Ja | live Postgres | Genoptaget med samme kode | Testet, ikke færdigt |
| Tidstager / stationer | Ja | klassenavne fra konto | Stationer viste Elev01–Elev28 | Testet, ikke færdigt |
| Brain break | Ja | favoritter i snapshot; katalog i kode | 114 aktiviteter i listen | Testet, ikke færdigt |
| Skriveræs | Ja | live rum | Ingen spøgelsesmodstander uden elever | Testet, ikke færdigt |
| Lydmåler | Ja | lokal måling, ingen optagelse | idle → measuring → stopped | Funktionelt, ikke færdigt |
| Øvrige værktøjer | Delvist | snapshot når de skriver i ClassroomState | Ikke alle kørt som fuld P0-rejse | Ikke release ready |
| Numio | Bevaret | `/numio/` og arcade på staging | HTTP 200 på staging | Bevaret, ikke udvidet i P0 |
| i18n de/sv/nb | Delvist oversat | uiLang i snapshot | Navigation, dashboard, login og gem-status oversat; banner om ufærdig oversættelse; dækning i `EDUARS_I18N_COVERAGE.md` | Ikke færdige sprog |
| Gæst ved login | Advarsel før tab | Snapshot efter valg | Dialog gemmer gæsteklasse eller beholder konto | Testet, ikke færdigt |

Gæstetilstand «Kun lokalt» er lokal cache. Den tæller ikke som permanent produktfunktion.
