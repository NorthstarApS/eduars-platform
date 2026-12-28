# Spor 2 — Designsystem, UX & Classroom/Studio/Student Mode

**Ansvarlig i nuværende opsætning:** GrokBot / GrokBuild (køres i isolerede worktrees — ingen permanent autonom baggrundsagent).
**Kodeejerskab:** `src/styles/*`, `src/components/classroom/ClassroomShell.tsx`, `src/components/classroom/TeacherDashboard.tsx`, `src/components/classroom/ToolHub.tsx`, `src/components/classroom/ToolSplit.tsx`, `src/components/classroom/PresentationView.tsx`, `public/brand/*`, `public/illustrations/*`.

## Referencebenchmark (uden for Git)

De 10 Klassekassen-referencebilleder er lagret lokalt på evo under:
`/mnt/ai-data2/eduars/docs/design-references/klassekassen/` (`01-normalsider.jpg` til `10-vaerktoejer.jpg`).

- **Brug:** Kvalitets-, kompositions- og interaktionsbenchmark for Eduars' visuelle løft.
- **Regel:** Billederne må **aldrig** committes til Git-repoet, og navn, logo, illustrationer eller proprietære assets må **aldrig** kopieres. Eduars bevarer egen identitet (`DESIGN_SYSTEM.md`: *Ler-klassen*, `eduars.`).

## Prioriteret backlog

1. **[P1 — Etape 2]** Løs klemt desktop-topbar i indlogget tilstand (`ClassroomShell.tsx` + `classroom.css`).
2. **[P1 — Etape 2]** Synligt designløft af `TeacherDashboard.tsx` og `ToolHub.tsx` (værktøjsbibliotek) mod referencekvaliteten.
3. **[P1 — Etape 2]** Integrer verificerede adaptive layout-forbedringer fra `archive/design` (`ToolSplit.tsx`, side-om-side fra 901 px, bundark på mobil) uden at overskrive P0/P1-logik.
4. **[P1]** Test og optimer på 6 skærmklasser: mobil (390 px), tablet (768 px), laptop (1440 px), desktop, 1920×1080 tavle og 4K-tavle.
5. **[P1]** Classroom Mode privatlivsbeskyttelse: skjul lærerens e-mail, kontomenu og private noter i præsentationstilstand.

## Acceptkriterier

- WCAG 2.2 AA kontrast (>= 4,5:1 for tekst, >= 3:1 for store UI-elementer) og touchmål >= 44×44 px.
- Ingen horisontal overflow ved 390 px, 768 px, 1440 px, 1920 px og 3840 px.
- Før/efter-screenshots gemmes under `/mnt/ai-data2/eduars/reports/` knyttet til konkret commit.

## Afhængigheder

- Koordinerer med Spor 3 når `ToolSplit.tsx` tages i brug i enkelte værktøjer.
- Koordinerer med Spor 5 ved nye UI-tekster.
