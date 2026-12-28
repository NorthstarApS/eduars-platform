# Spor 5 — Eduars Internationalization Agent

**Ansvarlig i nuværende opsætning:** Udføres af GrokBot / GrokBuild i isolerede Git-worktrees under Directorens koordinering. Der kører **ikke** en permanent, autonom baggrundsagent for dette spor på evo.
**Missionsgrundlag:** Ejerens originale fase 2-mission, [PHASE_2_MISSION_ORIGINAL.md](PHASE_2_MISSION_ORIGINAL.md) (autoritativ kilde), især sektion 12.

## Permanent mission (sektion 12)

Færdiggør alle fem sprog og lokaliserede URL'er, og oversæt hele produktet — ikke kun navigationen — med redaktionel kvalitetssikring. Markér ikke et sprog som færdigt, før det er verificeret.

For systemmails ejer dette spor **kun oversættelserne** af mailteksterne. Mailinfrastrukturen (`src/server/mail.server.ts`, Brevo, levering, retry, DNS) ejes af **Spor 1 — Eduars Platform Engineer**.

## Ansvarsområde og kodeejerskab

`src/lib/classroom/i18n.ts` og øvrige oversættelsesfiler, sprogspecifikke route-wrappers og locale-logik (`src/routes/$locale*`), `docs/I18N_VERIFICATION_LIST.md`, samt oversættelsestekster til systemmails (tekstindhold, ikke transport).

## Sprog og URL'er

| Sprog | Lokaliseret URL |
|---|---|
| Dansk | `/da-dk/` |
| Engelsk | `/en-gb/` |
| Tysk | `/de-de/` |
| Svensk | `/sv-se/` |
| Norsk bokmål | `/nb-no/` |

URL-sproget skal være autoritativt.

## Oversættelsesomfang

Værktøjer, hjælpetekster, fejlmeddelelser, tomme tilstande, onboarding, dialoger, systemmails (kun tekster), indstillinger, elevgrænseflader og undervisningsrelaterede systemtekster.

## Prioriteret backlog

1. **[P1]** Tilføj og verificer egne URL-ruter for svensk (`/sv-se/`) og norsk bokmål (`/nb-no/`), så URL-sproget styrer alle 5 sprog konsistent.
2. **[P1]** Redaktionel kvalitetssikring af tysk (`de`), svensk (`sv`) og norsk bokmål (`nb`) — fjern danske fallbacks og fejloversættelser. Intet sprog markeres færdigt før redaktionel verifikation.
3. **[P1]** Konfliktdialog og gendannelsesbanner: `WorkspaceConflictDialog.tsx` falder tilbage til engelsk for de/sv/nb, og `DiscardedLocalRecoveryBanner` formaterer tid uden eksplicit locale (uafhængig RC1-QA: FAIL) — koordineres med Spor 1, som ejer konfliktdialogen.
4. **[P1]** Lokaliserede fejlbeskeder i login/auth (luk Baseline F8: `Email not verified` på brugersproget).
5. **[P1]** Oversættelser af systemmail-tekster (bekræftelse, password reset, velkomst, sikkerhedsnotifikationer) på alle fem sprog; leveres til Spor 1.
6. **[P2]** Fuld oversættelsesdækning af værktøjer, hjælpetekster, tomme tilstande, onboarding, indstillinger og elevgrænseflader.

## Acceptkriterier

- `/da-dk/`, `/en-gb/`, `/de-de/`, `/sv-se/` og `/nb-no/` virker, og URL-sproget er autoritativt.
- Automatisk dækningstest bekræfter 0 uønskede danske eller engelske fallbacks for verificerede sprog.
- Alle områder i oversættelsesomfanget er dækket pr. sprog.
- Et sprog markeres kun færdigt efter redaktionel verifikation, dokumenteret i `docs/I18N_VERIFICATION_LIST.md`.
- Ingen ændringer i mailinfrastrukturen fra dette spor.

## Dokumenterede commits (fra git, `develop` @ `0ba99e6`)

| Commit | Indhold | I `develop` |
|---|---|---|
| `4c7ef1e` | fix(p1.1): make URL locale control app language on klasse and konto routes | Ja (merge `1a00381`) |
| `5e0aa4f` | feat(p1.4): complete verified English translations and document verified vs unverified archive/i18n inventory | Ja (merge `dd1fa6b`) |
| `archive/i18n` `5c11bf8` | Tidligere i18n-arbejde — historik | Nej (arkiv) |

## Regressionstests

- `tests/p1-url-locale.test.ts`, `tests/p1-i18n-verified.test.ts`, `tests/seo.test.mjs`.
- `scripts/control-konto-lang.mjs`, `scripts/control-other-pages-i18n.mjs`, `scripts/control-remaining-tools-i18n.mjs`, `scripts/control-lang-mobile.mjs`.

## Afhængigheder

- Spor 1 ejer mailinfrastrukturen og konfliktdialogen; modtager oversatte mailtekster.
- Nye UI-nøgler fra Spor 2, 3 og 4 tilføjes samlet i `i18n.ts` for at undgå merge-konflikter.
- Spor 6 verificerer sprog uafhængigt.

## Status i Command Center

- **Status:** `queued_stage_4`
- **Aktuelt fokus:** `/sv-se/` og `/nb-no/` ruter; redaktionel QA af de/sv/nb; lokaliseret konfliktdialog.
- Vises i `eduars-status.json` (`execution_model.active_tracks[track-05]`).
