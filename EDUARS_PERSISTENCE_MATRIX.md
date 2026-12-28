# Eduars persistensmatrix

28. december 2026. Dataintegritetsaudit. PostgreSQL er autoritativ for indloggede læreres permanente undervisningsdata. Gæst i «Kun lokalt» er ikke permanent produktfunktion.

Beslutning pr. datatype: **permanent** (PostgreSQL), **session** (live-rum / login-session), **cache** (browser, server vinder), **bevidst ikke-lagring**.

## Lagre

| Lager | Indhold | Beslutning |
|---|---|---|
| PostgreSQL `workspace_snapshots` | Hele `ClassroomState` | Permanent. Sandhedskilde for indlogget lærer |
| PostgreSQL `classes`, `students` | Klasser og elever | Permanent projektion ved gem |
| PostgreSQL `group_sets.rules/settings` | Grupperegler, låse, gemte hold | Permanent |
| PostgreSQL `normal_page_docs` | Titel, tekst, regel, slettet-tid | Permanent |
| PostgreSQL `boards`, `board_pages`, `board_widgets` | Tavler | Permanent |
| PostgreSQL `lessons`, `lesson_steps` | Lektioner | Permanent |
| PostgreSQL `quizzes`, `quiz_questions` | Egne quizzer, ikke skabeloner | Permanent |
| PostgreSQL `guest_migrations` | Idempotensnøgle for gæstemigrering | Permanent kvittering, migration 004 |
| PostgreSQL `live_sessions*` | Quiz, væg, afstemning, ordsky, exit, skriveræs, lektion | Session. Udløber |
| PostgreSQL Better Auth-tabeller | Login-session | Session |
| localStorage `eduars.classroom.v1` | Cache af `ClassroomState` | Cache for lærer. Eneste kopi for gæst |
| localStorage `eduars.classroom.owner` | `guest` eller bruger-id | Cache. Hindrer at lærer B arver A’s cache |
| localStorage `eduars.guest.pending.v1` | Gæstens materialer indtil serveren har bekræftet migrering | Cache. Slettes først efter bekræftet gem |
| localStorage `eduars.live.*` | Rumkode/token til genoptag | Cache/hjælp. Server kan genoptage på kind |
| localStorage `eduars.present.quiz` | Præsentationssynk | Cache |
| localStorage `eduars.checklist` / `brain.fav` / `video` | Ældre ekstra-nøgler | Cache. Migreres ind i snapshot |
| localStorage `eduars.groups.*` | Ældre gruppenøgler | Cache. Ryddes ved logout når ingen pending gæst |
| sessionStorage `eduars.*` | Live-håndtag, startlektion, elevkode | Session/reserve |
| sessionStorage `eduars.student.lang` | Elevens sprogvalg | Session |
| IndexedDB | Ikke i brug | Bevidst ikke-lagring |
| `.data/live-rooms.json` | Live-rum på disk | Session-supplement |
| Runtime memory | Åbne live-rum | Session. Hydreres fra Postgres |
| Lydmåler | Mikrofonniveau i rummet | Bevidst ikke-lagring. Ingen optagelse |
| Numio `mathetavle-lang` | Numio-sprog | Cache uden for klasserumssnapshot |
| `tsr-scroll-restoration-*` | Router-scroll | Cache, ikke undervisningsdata |

Logout sletter lærerens lokale klasserumscache. Ubekræftet gæstepending overlever logout og gendannes som gæstearbejde.

## Gæstedata — faktisk placering

Kortlagt 28. december 2026 på lokal `http://127.0.0.1:4177/` som gæst med klasse:

- `localStorage.eduars.classroom.v1` — klasser, elever, tavler, lektioner, normalsider, grupper, quizzer, tjekliste, video, ugeplan
- `localStorage.eduars.classroom.owner` = `guest`
- Efter login før bekræftet migrering: `localStorage.eduars.guest.pending.v1`
- Live-nøgler kun hvis gæsten har åbnet et live-værktøj
- Ingen IndexedDB
- Ingen PostgreSQL-række for gæstens klasserum

## Modulbeslutning

| Modul | Data | Indlogget lærer | Gæst |
|---|---|---|---|
| Konto / login | Bruger, session, roller | Permanent bruger + session | Ingen konto |
| Klasser og elever | Lister, aktiv klasse, fravær, papirkurv | Permanent snapshot + `classes`/`students` | Kun `eduars.classroom.v1` |
| Grupper | Hold, regler, låse, gemte sammensætninger | Permanent `group_sets` + snapshot | Lokalt |
| Pladsplan | Borde, låse, layouts | Permanent snapshot + `seating_layouts` | Lokalt |
| Boghylden | Bøger og læsemål | Permanent snapshot + `reading_books` | Lokalt |
| Tavle | Sider, widgets, tegning | Permanent snapshot + `boards` | Lokalt |
| Lektionsflow / ugeplan | Lektioner, trin, ugeplan, teaching-run | Permanent snapshot + `lessons`; live run i `teaching_runs` | Lokalt / session hvis live |
| Normalsider | Dokumenter, regel 2400/1300, papirkurv | Permanent `normal_page_docs` + snapshot | Lokalt |
| Klassequiz | Spørgsmål, live-svar, rapport | Permanent quiz + session live | Session live; spørgsmål lokalt |
| Klassevæg | Sedler | Session live; godkendte kan ligge i snapshot | Session live |
| Afstemning / ordsky / exit | Stemmer og svar | Session live | Session live |
| Skriveræs | Løb | Session live | Session live |
| Tidstager / stationer | Timer-tilstand | Cache i snapshot `teaching` når lektion kører | Lokalt/session |
| Navnehjul | Træk | Bevidst ikke-lagring af historik ud over klassen | Samme |
| Brain break | Favoritter | Permanent i snapshot; ekstra-nøgle er cache | Lokalt |
| Tjekliste | Punkter | Permanent i snapshot; ekstra-nøgle er cache | Lokalt |
| Videovisning | Link, pauser | Permanent i snapshot; ekstra-nøgle er cache | Lokalt |
| Skriveværksted | Kladde | Permanent i snapshot `writing` | Lokalt |
| Trafiklys / taleliste / terninger | Øjeblikstilstand | Cache i snapshot når gemt via state; ellers ikke-lagring af kast | Lokalt hvis i state |
| Fagværktøjer dansk/sprog/historie/naturfag/geografi/musik | Score i timen | Bevidst ikke-lagring af enkeltforsøg | Samme |
| Lydmåler | Niveau | Bevidst ikke-lagring | Samme |
| Numio | Tavle/spil | Eksternt; configs i `numio_configs` når gemt i state | Lokalt Numio-sprog |
| Gæstemigrering | Valg, remap, kvittering | Permanent efter serverbekræftelse | Pending cache indtil da |
| Live join | Elevnavn, kode | Session | Session |
| Præsentation `vis` | Synk | Cache | Cache |

## Gæstemigrering

Når en gæst logger ind eller opretter konto, og browseren har gæstearbejde, vises de faktiske materialer. Læreren kan gemme alle, gemme valgte, beholde begge ved navnekonflikt, omdøbe, annullere og prøve igen. Serveren kører i transaktion, validerer interne referencer, afviser dinglende klassereferencer, remapper id’er så gæstedata ikke peger på andre læreres private objekter, og skriver idempotent via `guest_migrations`. Gæstedata slettes først efter bekræftet svar. Kontoens egne klasser og tavler overskrives ikke.

## Isolation

Lærer B må ikke se lærer A’s workspace. `GET /api/workspace` ignorerer fremmed `workspaceId` og returnerer kalderens eget rum. Gem og migrering afviser id’er der ejes af et andet workspace.
