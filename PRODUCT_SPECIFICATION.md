# Produktspecifikation

28. december 2026. Krav, der skal kunne testes. Status står i `MODULE_REGISTRY.md` og `DEVELOPMENT_BACKLOG.md`.

## Bevarede URL'er

| URL | Rolle |
|---|---|
| `https://eduars.com/` | Sprogvælger |
| `/da-dk/`, `/en-gb/`, `/de-de/` | Marketing |
| `/da-dk/numio/` m.fl. | Numio produktsider |
| `/numio/` | Numio-appen, `noindex` |
| `/sitemap.xml`, `/robots.txt` | Bevares |

Nye app-stier er `noindex`:

| Sti | Rolle |
|---|---|
| `/{locale}/klasse/` | Teacher Studio / værktøjshub |
| `/{locale}/klasse/{tool}/` | Værktøj |
| `/deltag/{kode}/` | Elev uden konto |

`sv-se` og `nb-no` bruges som UI-sprog i studio, ikke som nye marketing-landinger.

## De 12 kerneværktøjer

1. **Tidstager** — nedtælling, stopur, flere stopure, tilfældig tid, interval, stationsskift, dagsplan, tale, fuld skærm. Tid styres med tidsstempler, ikke `setInterval`-drift.
2. **Brain Break** — drejeligt hjul, mindst 100 originale aktiviteter, filtre, favoritter, indbygget timer.
3. **Grupper** — størrelse eller antal, fravær, sammen/hver for sig, låse, byt, fortryd, print. Umulige regler forklares.
4. **Pladsplan** — bordlayout, træk elever, gem, vis på tavle, print.
5. **Boghylden** — bøger, hyldesyn, liste, læsemål, månedsplanter, print. Ingen opdigtede bøger som “rigtige data”.
6. **Skriveræs** — køretøjer flytter sig med faktisk tastaturfremgang. Danske tegn æøå. Træning og klasseræs.
7. **Videovisning** — YouTube-link eller lokal fil, pausespørgsmål på tidsstempler, før/efter-spørgsmål. Lokal fil forlader ikke enheden.
8. **Navnehjul** — drej, udelad trukne, klasse som kilde.
9. **Tavle** — sider, baggrunde, træk, størrelse, lag, tegning, widgets (overskrift, tekst, tjekliste, tidstager, ur, billede, fil, video, trafiklys, lydmåler, tegn).
10. **Klassequiz** — rediger, spil, kode, elevsvar, afsløring. Medfølgende quizzer er tydeligt skabeloner.
11. **Klassevæg** — sedler, farver, lærerens godkendelse før visning.
12. **Normalsider** — tæl bogstaver i tekst, PDF og DOCX. Regel vises eksplicit.

## Øvrige obligatoriske flader

- Værktøjshub med originale 3D/ler-illustrationer.
- Klasseliste gemt i browseren. Flere klasser.
- Lektionsflow.
- Numio-kort i hubben, der åbner `/numio/` uændret.
- Tre temaer og tre rum.

## Tælleregel for normalsider

Den valgte regel skal vises. De to regler må ikke blandes i samme facit.

**Dansk standard:** 1 normalside = 2.400 anslag inklusive mellemrum. Mellemrum tæller med. Tegnsætning og tal tæller som anslag.

**Valgbar ældre regel:** 1 normalside = 1.300 bogstaver. Bogstaver tæller, også æ, ø, å og andre bogstaver i Unicode-kategorien Letter. Mellemrum, tal, tegnsætning og emoji tæller ikke.

En lærer kan også vælge egen længde. Flere tekster lægges sammen, før der afrundes til højst tre decimaler.

## Ikke-krav i denne fase

- Elevkonto og skolelogin.
- Produktionpublicering.
- Påstand om GDPR-certificering.
- Opdigtede søgevolumener og nye SEO-landinger uden dokumenteret intent.
