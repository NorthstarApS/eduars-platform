# Arkitektur

28. december 2026. Kursændring: Eduars skal være en persistent flerbruger-undervisningsplatform. Dette dokument starter med en audit af den kørende lokale prototype, før migration.

Produktion `eduars.com` er ikke ændret. Numio forbliver `/numio/`.

## Audit 28. december 2026 — faktiske fund

Kilde: `/Users/torbenschmidt/Developer/eduars-platform`. Lokal app: `http://127.0.0.1:4177/`. Backup før migration: `backups/pre-platform-20261228-170027/`.

### Browserlager (localStorage)

| Nøgle | Indhold | Overlever browserlukning | Overlever slettet lager / anden computer |
|---|---|---|---|
| `eduars.classroom.v1` | Klasser, elever, tema, sprog, favoritter, fravær, bøger, læsemål, pladsplan, quizzer, tavler, lektioner, aktiv lektion, ugeplan, skrivekladde, godkendte vægsedler | Ja, samme browser | Nej |
| `eduars.groups.{classId}` | Seneste gruppeinddeling | Ja, samme browser | Nej |
| `eduars.video` | YouTube-link, titel, pauser, før/efter-spørgsmål | Ja, samme browser | Nej |
| `eduars.checklist` | Tjeklistepunkter | Ja, samme browser | Nej |
| `eduars.brain.fav` | Brain Break-favoritter | Ja, samme browser | Nej |
| `eduars.live.{kind}` | Lærerens rumkode + teacherToken | Ja, samme browser | Nej |
| `mathetavle-lang` | Numio UI-sprog | Ja, samme browser | Nej |

### Browserlager (sessionStorage)

| Nøgle | Indhold |
|---|---|
| `eduars.live.{kind}` | Samme lærer-håndtag som localStorage, ekstra kopi |
| elev-join pr. kode/sim | Elev-id og kaldenavn til reconnect i samme fane |

### Lokale filer

| Sti | Indhold |
|---|---|
| `.data/live-rooms.json` | 15 live-rum ved backup (quiz/væg/ræs/poll/sky/exit). Indeholder teacherToken. Ikke i public webroot. Proces- og maskinlokal. |
| `public/numio/` | Statisk Numio-app. Røres ikke. |
| `public/media/eduars-demo.mp4` | Lokal demovideo |

### Runtime memory

Live-rum ligger i et `Map` i node-processen (`src/lib/classroom/rooms.ts`). Efter mutation skrives hele mappet til `.data/live-rooms.json`. En anden port, mappe eller maskine ser dem ikke. GC: 30 min idle / 180 min max.

`resumeLiveRoom` returnerede seneste rum af en given type til den lokale klient. Det var kun tænkt til én lærermaskine og er ikke flerbruger-sikkert. Efter P0-rettelsen kræver resume enten lærerens teacherToken eller en logget ind ejer. Seneste rum på tværs af lærere returneres ikke.

### Session-afhængighed

Teacher Studio hydrerer først efter `localStorage`. Uden browserlager er klassen tom. Login, organisation, roller og entitlements fandtes ikke. Elev-join bruger kode uden konto.

### Hvad der ikke fandtes

PostgreSQL, brugerkonti, server-side authorization, entitlement engine, objektlager, autosave-status, konfliktdetektion, Resume Teaching på server, isoleret staging-app.

## Målarkitektur efter P0

1. PostgreSQL er kilden til permanente undervisningsdata.
2. Live-sessioner ligger i egne tabeller, adskilt fra klasser/tavler/lektioner.
3. Better Auth står for registrering, login, session-cookies, magic link og password-reset. Ingen hjemmelavet krypto.
4. Roller og kommercielle rettigheder er adskilt. Entitlement Engine afgør kapacitet. Værktøjer hardcoder ikke plan-navne.
5. Browserlager er cache/offline. Autosave skriver til serveren, når læreren er logget ind.
6. Filer går gennem objektlager-abstraktion, ikke store blobs i almindelige rækker.
7. Staging på evo: egen app, database, config, objektlager. Bind kun localhost. Produktion røres ikke.

## Status efter P0-arbejde 28. december 2026

PostgreSQL kører lokalt som `eduars_dev` og på evo som isoleret `eduars_staging`. Better Auth står for konti. Lærerens workspace gemmes i `workspace_snapshots` og projiceres til strukturerede tabeller. Live-rum har HTTP-join under `/api/live/` til elevkoder og belastningstest. Browserlager er cache for den indloggede lærer. Milepælen er ikke erklæret nået i dette dokument; evidens hører til testrapporten.

## Bevarede beslutninger

- TanStack Start + Nitro.
- Numio `/numio/` uændret.
- Elever deltager med midlertidig kode uden konto.
- Almindelige klasseværktøjer forbliver frit tilgængelige.
- Ingen produktionsdeploy uden GO.
