# Spor 2 — Eduars Design & UX Agent

**Ansvarlig i nuværende opsætning:** Udføres af GrokBot / GrokBuild i isolerede Git-worktrees under Directorens koordinering. Der kører **ikke** en permanent, autonom baggrundsagent for dette spor på evo.
**Missionsgrundlag:** Ejerens originale fase 2-mission, [PHASE_2_MISSION_ORIGINAL.md](PHASE_2_MISSION_ORIGINAL.md) (autoritativ kilde), især sektion 8, 14 og 20.

## Permanent mission (sektion 8)

Genoptag den tidligere designmission med de ti referencebilleder fra Klassekassen. Analyser den eksisterende Eduars-implementering og arkivbranchen `archive/design`. Referencebillederne skal bruges som **kvalitetsbenchmark, ikke som materiale til direkte kopiering**.

Skab et **originalt Eduars-design** med:
- eget visuelt univers,
- egen branding,
- originale illustrationer,
- genkendelig farvepalette,
- moderne typografi,
- intuitive ikoner,
- visuel sammenhæng,
- behagelige animationer,
- tydelig informationsarkitektur,
- professionelt designsystem i kildekoden.

Eduars skal føles som et **færdigt produkt** — ikke som et administrationspanel, ikke som en samling standardkomponenter og ikke som en AI-genereret prototype. Eduars skal have sin egen identitet (sektion 20).

Design til rigtig undervisning (sektion 14): mobiltelefoner, tablets, bærbare computere, desktop, 1920 × 1080 og 4K undervisningstavler. Classroom Mode skal være læsbar på afstand, Teacher Studio effektiv til forberedelse og Student Mode enkel og fokuseret. Anvend progressive disclosure, store relevante touchområder, god kontrast, tydelig navigation og passende typografi, og beskyt lærerens private informationer i præsentationstilstand.

## Ansvarsområde og kodeejerskab

`src/styles/*`, `src/components/classroom/ClassroomShell.tsx`, `src/components/classroom/TeacherDashboard.tsx`, `src/components/classroom/ToolHub.tsx`, `src/components/classroom/ToolSplit.tsx`, `src/components/classroom/PresentationView.tsx`, `public/brand/*`, `public/illustrations/*`, `DESIGN_SYSTEM.md`.

## Referencebenchmark (uden for Git)

De 10 Klassekassen-referencebilleder er lagret lokalt på evo under:
`/mnt/ai-data2/eduars/docs/design-references/klassekassen/` (`01-normalsider.jpg` til `10-vaerktoejer.jpg`).

- **Brug:** Kvalitets-, kompositions- og interaktionsbenchmark for Eduars' visuelle løft.
- **Regel:** Billederne må **aldrig** committes til Git-repoet, og navn, logo, illustrationer eller proprietære assets må **aldrig** kopieres.

## Prioriteret backlog (designprioriteter fra sektion 8, i rækkefølge)

1. **Dashboard** — synligt designløft af `TeacherDashboard.tsx`; løs klemt/overlappende desktop-topbar i indlogget tilstand, også med lang e-mail ved 1440 px og 1024 px (uafhængig RC1-QA: FAIL).
2. **Værktøjsbibliotek** — synligt designløft af `ToolHub.tsx`.
3. **Klasseadministration** — klasseoversigt, oprettelse og elevlister.
4. **Eduars Board** — visuelt løft i samarbejde med Spor 3 (drag & drop-logik ejes af Spor 3).
5. **Stationsplan** — visuelt løft i samarbejde med Spor 3.
6. **Gruppeværktøj** — visuelt løft; integrer verificerede adaptive layout-forbedringer fra `archive/design` (`ToolSplit.tsx`, side-om-side fra 901 px, bundark på mobil) uden at overskrive P0/P1-logik.
7. **Klasseplan** — visuelt løft i samarbejde med Spor 3.
8. **Undervisningsplanlægger** — visuelt løft i samarbejde med Spor 3.
9. **Live-undervisning** — visuelt løft i samarbejde med Spor 4.
10. **Student Mode** — enkel og fokuseret elevgrænseflade i samarbejde med Spor 4.

Tværgående:
- **[P1]** Test og optimer på 6 skærmklasser: mobil (390 px), tablet (768 px), laptop (1440 px), desktop, 1920×1080 tavle og 4K-tavle.
- **[P1]** Classroom Mode privatlivsbeskyttelse: skjul lærerens e-mail, kontomenu og private noter i præsentationstilstand.
- **[P1]** Skab visuelle før/efter-sammenligninger med faktiske screenshots for hver prioritet.
- **[P1]** Dokumenter det originale designsystem (tokens, typografi, ikoner, illustrationer, animationer) i kildekoden.

## Acceptkriterier

- Designet er originalt: eget visuelt univers, branding, illustrationer og farvepalette; ingen kopiering af Klassekassen-assets.
- Eduars fremstår som et færdigt produkt, ikke som administrationspanel, standardkomponentsamling eller AI-genereret prototype.
- WCAG 2.2 AA kontrast (>= 4,5:1 for tekst, >= 3:1 for store UI-elementer) og touchmål >= 44×44 px.
- Ingen horisontal overflow eller overlap ved 390 px, 768 px, 1024 px, 1440 px, 1920 px og 3840 px, også med lange e-mailadresser.
- Før/efter-screenshots fra faktiske builds gemmes under `/mnt/ai-data2/eduars/reports/` knyttet til konkret commit.
- Ingen funktionel regression: `npm run typecheck`, `npm test` og `NODE_ENV=production npm run build` består.

## Dokumenterede commits (fra git, `develop` @ `0ba99e6`)

| Commit | Indhold | I `develop` |
|---|---|---|
| `a09eb8b` | fix(p1.2): prevent global link color cascade on buttons, WCAG AA contrast on primary CTAs | Ja (merge `731df06`) |
| `4bd0d41` | fix(p1.3): mobile topbar layout and always-visible class creation on mobile | Ja (merge `55b64a5`) |
| `3daf6cd` | fix(p1.3): prevent desktop topbar date from overlapping class button at 1440px | Ja (merge `c3c0031`) |
| `archive/design` `af0a36e` | Tidligere designarbejde (adaptivt layout, `DESIGN_HANDOFF.md`) — analyseres, ikke merget | Nej (arkiv) |

Et parallelt designarbejde på dashboard og værktøjsbibliotek kører på en isoleret `design/*`-branch; dets commits tilføjes her, når de er merget til `develop`.

## Regressionstests

- `tests/p1-contrast.test.ts`, `tests/p1-mobile-topbar.test.ts`.
- `scripts/visual-shots.mjs` (screenshots på tværs af skærmklasser), `scripts/control-lang-mobile.mjs`.
- Manuel/browserbaseret kontrol ved 390, 768, 1024, 1440, 1920 og 3840 px.

## Afhængigheder

- Spor 3 ejer værktøjslogik og drag & drop; design leverer tokens og layout til Board, Stationsplan, Grupper, Klasseplan og planlægger.
- Spor 4 ejer live-undervisning og Student Mode-funktionalitet.
- Spor 5 ved nye UI-tekster (oversættelsesnøgler samles i `i18n.ts`).
- Spor 1 ved ændringer i `ClassroomShell.tsx`, der berører gemme-/konfliktstatus.
- Spor 6 vurderer visuel og funktionel kvalitet uafhængigt (niveau 5 kræver teknisk, visuel og funktionel kvalitet).

## Status i Command Center

- **Status:** `active_stage_2`
- **Aktuelt fokus:** Dashboard og værktøjsbibliotek (prioritet 1–2) mod referencebenchmark; desktop-topbar med lang e-mail.
- **Worktree:** isoleret `design/*`-branch under `/mnt/ai-data2/eduars/worktrees/`.
- Vises i `eduars-status.json` (`execution_model.active_tracks[track-02]`).
