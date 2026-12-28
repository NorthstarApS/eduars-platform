# Designsystem

28. december 2026. Ét system for hele klasseværelset. Parallelle spor må ikke opfinde et andet.

## Æstetisk retning

**Ler-klassen.** Fysiske objekter i blød 3D-ler, pastel, studiebelysning, rumlig dybde. Værktøjer ser ud som noget, man kan tage op fra katederet. Ikke et generisk SaaS-dashboard. Ikke Lucide-ikoner i små hvide kasser som primær identitet. Ikke emoji som primær illustration.

Klassekassen-skærmbilleder er kvalitets- og interaktionsreference. Navn, logo, illustrationer og proprietære assets kopieres ikke.

## Brand

- Navn: **eduars.** (med punktum, små bogstaver)
- Mark: originalt lerstiftet notesbog-motiv i `public/illustrations/mark-classroom.jpg`
- Numio beholder sit eksisterende mærke
- Farvekerne: varm creme, terracotta, periwinkle, salvie, dyb blæk

## Tokens

Se `src/styles/classroom.css`. Temaer sættes med `data-theme="playful|studio|focus"` og rum med `data-mode="studio|classroom|student"`.

| Token | Playful | Studio | Focus |
|---|---|---|---|
| Baggrund | varm gradient fersken→lavendel | creme `#f6f3ee` | kølig `#eef1f4` |
| Kort-radius | 28px | 20px | 14px |
| Titel | stor, blød | mellem | tæt, høj kontrast |
| Bevægelse | let fjeder | kort | næsten ingen |
| Illustration | fuld | fuld | lidt mindre, stadig original |

Classroom Mode forstørrer tid, navne og tavle. Knapper mindst 44×44 px. Fokusring 3 px.

## Typografi

Plus Jakarta Sans, hostet lokalt. Ingen webfonts fra tredjepart i elev-UI. Tid på skærm: tabulære cifre, minimum 72 px i classroom mode.

## Illustrationer

Alle hub-illustrationer ligger i `public/illustrations/` og er dokumenteret i `docs/ASSET_MANIFEST.md`. Nye illustrationer skal være originale 3D/ler, kvadratiske, uden fremmed brand.

## Tilgængelighed

Mål: WCAG 2.2 AA. Tastatur, synligt fokus, `prefers-reduced-motion`, kontrast i Focus og Classroom Mode, dansk alt-tekst. Dekorative motiver har tom alt, når den synlige titel siger det samme.

## Forbud

- Lucide/Heroicons som eneste billedsprog på hubben
- Lilla “AI SaaS”-gradient uden fysisk metafor
- Placeholder-knapper uden handling
- Opdigtede klasse- eller bogdata præsenteret som rigtige
