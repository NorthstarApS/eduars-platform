# Udgivelsesplan

## Regel

Produktion på `eduars.com` kræver eksplicit GO fra Torben Schmidt. Dette spor publicerer ikke produktion og overskriver ikke `/mnt/webdata/www/eduars.com/releases/` eller `eduars-com-ssr.service`.

## Isoleret staging

Mål: eget systemd-navn og egen port på evo, foran et staging-hostnavn eller en intern URL. Foreslået:

| Felt | Værdi |
|---|---|
| Service | `eduars-classroom-staging.service` |
| Bind | `127.0.0.1:3053` |
| Rod | separat release-mappe, ikke den kørende 20261220-release |
| Nginx | egen `location` eller eget server-navn, ikke erstatning af `eduars.com` root |

Indtil staging-host er godkendt, kører appen lokalt på `127.0.0.1:4177` og kan forhåndsvises via SSH-tunnel.

## Rollback af produktion

Uændret ifølge `VINIKO_RELEASE_EDUARS.md` i viniko-director. Rør den ikke herfra.

## Checkliste før GO (senere)

1. Acceptkriterier for de moduler, der skal med
2. `typecheck`, `test`, `build`
3. Browserrejser og skærmbilleder
4. Numio `/numio/` og marketing-URL'er stadig 200
5. `robots.txt` og sitemap uændret for marketing; app-stier noindex
6. Ejer har skrevet GO

## Git

Ingen commit eller push, medmindre ejeren beder om det.
