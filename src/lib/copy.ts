import type { Locale } from "./site";

export type Copy = {
  htmlLang: string;
  skip: string;
  nav: Record<string, string>;
  footerTag: string;
  home: {
    title: string;
    description: string;
    kicker: string;
    h1: string;
    lead: string;
    ctaPrimary: string;
    ctaSecondary: string;
    productTitle: string;
    productBody: string;
    reserved: string;
  };
  software: { title: string; description: string; h1: string; lead: string; body: string[] };
  numio: {
    title: string;
    description: string;
    kicker: string;
    h1: string;
    lead: string;
    moreTitle: string;
    moreBody: string[];
    open: string;
    explore: string;
    featuresTitle: string;
    teachTitle: string;
    teachBody: string;
    devicesTitle: string;
    ctaTitle: string;
    ctaBody: string;
    faqs: { q: string; a: string }[];
  };
  features: { title: string; description: string; h1: string; lead: string };
  geometry: { title: string; description: string; h1: string; lead: string; body: string[]; example: string };
  graphs: { title: string; description: string; h1: string; lead: string; body: string[]; example: string };
  threeD: { title: string; description: string; h1: string; lead: string; body: string[]; example: string };
  teaching: { title: string; description: string; h1: string; lead: string; examples: { title: string; body: string }[] };
  guides: { title: string; description: string; h1: string; lead: string; steps: string[] };
  about: { title: string; description: string; h1: string; body: string[] };
  contact: { title: string; description: string; h1: string; body: string[] };
  privacy: { title: string; description: string; h1: string; body: string[] };
  notFound: { title: string; h1: string; body: string };
  featureCards: { id: string; title: string; body: string }[];
};

const da: Copy = {
  htmlLang: "da-DK",
  skip: "Spring til indhold",
  nav: {
    home: "Forside",
    software: "Software",
    numio: "Numio",
    features: "Funktioner",
    guides: "Vejledning",
    about: "Om",
    contact: "Kontakt",
    privacy: "Privatliv",
    open: "Åbn Numio",
    classroom: "Klasse",
    graphs: "Grafer",
    threeD: "Rumfigurer",
    teaching: "Undervisning",
  },
  footerTag: "Eduars samler digitale undervisningsværktøjer. Numio er matematiktavlen.",
  home: {
    title: "Eduars – Bedre værktøjer. Bedre undervisning.",
    description: "Eduars er Vinikos univers for digitale undervisningsværktøjer. Numio er den første tavle: geometri, grafer og rumfigurer i browseren.",
    kicker: "Undervisningssoftware",
    h1: "Bedre værktøjer. Bedre undervisning.",
    lead: "Eduars samler de digitale redskaber, læreren faktisk kan åbne i timen. Første værktøj er Numio, en matematiktavle til at tegne, måle og vise sammenhænge.",
    ctaPrimary: "Se Numio",
    ctaSecondary: "Åbn tavlen",
    productTitle: "Numio er klar til undervisning",
    productBody: "Numio kører i browseren. Du kan tegne med lineal, passer og geometritrekant, lægge grafer ind, dreje rumfigurer og gemme tavlen på enheden.",
    reserved: "Klasseværktøjer ligger i lærerværkstedet og er ikke egne søgesider. Numio er stadig matematiktavlen.",
  },
  software: {
    title: "Undervisningssoftware fra Eduars",
    description: "Se hvilken Eduars-software der findes nu, og hvordan Numio bruges i matematik.",
    h1: "Software til undervisningen",
    lead: "Eduars er bygget som en platform. I dag er Numio det værktøj, der kan åbnes og bruges.",
    body: [
      "Platformen holder sprog, navigation og produktsider samlet, så et nyt værktøj kan få sin egen præsentation uden et nyt website.",
      "Numio er matematiktavlen. Den erstatter ikke lærerens forklaring. Den giver klassen et fælles blad, hvor figurer, mål og grafer kan ses.",
    ],
  },
  numio: {
    title: "Numio – digital matematiktavle til undervisning",
    description: "Gør matematik synlig med Numio. Tegn med passer og lineal, vis funktionsgrafer og undersøg rumfigurer direkte i browseren.",
    kicker: "Dit digitale matematikværksted",
    h1: "Matematik, du kan se, tegne og forstå.",
    lead: "Numio samler geometriske værktøjer, funktionsgrafer, rumfigurer, beregninger og frihåndstegning på ét digitalt blad.",
    moreTitle: "Mere end en tom tavle",
    moreBody: [
      "Når en trekant, en graf eller en kasse kan ses, bliver det lettere at tale om den. Numio er lavet til fælles gennemgang, forberedelse og elevens egen undersøgelse.",
      "Tavlen bliver i browseren på enheden. Du kan gemme en tavlefil, eksportere et billede eller et A4-ark og åbne arbejdet igen.",
    ],
    open: "Åbn Numio",
    explore: "Se funktionerne",
    featuresTitle: "Ét arbejdsrum. De værktøjer, der faktisk er der.",
    teachTitle: "Mindre teknik. Mere matematik.",
    teachBody: "Forbered tavlen ved skrivebordet, vis den på klassens skærm, eller lad eleverne prøve selv på en tablet. Numio følger den måde, timen allerede foregår på.",
    devicesTitle: "Computer, skærm og tablet",
    ctaTitle: "Klar til at gøre matematik synlig?",
    ctaBody: "Åbn Numio, og byg den næste forklaring på et blad, klassen kan se.",
    faqs: [
      { q: "Koster Numio noget at åbne?", a: "Numio åbnes i browseren uden konto. Der vises ingen pris, fordi der ikke er et køb i den nuværende tavle." },
      { q: "Hvor gemmes tavlen?", a: "Tavlen gemmes lokalt i browseren på enheden. En tavlefil kan hentes og åbnes igen." },
      { q: "Virker Numio på dansk, engelsk og tysk?", a: "Ja. Tavlen har dansk, engelsk og tysk i sprogvælgeren." },
    ],
  },
  features: {
    title: "Numio funktioner – verificeret værktøjsliste",
    description: "Se de Numio-funktioner, der er kontrolleret i den eksisterende tavle: geometri, grafer, rumfigurer, regnere og eksport.",
    h1: "Funktioner i Numio",
    lead: "Listen viser kun det, der er fundet i den kørende tavle. Differentialregning, stopur og et selvstændigt tekstværktøj er ikke med, fordi de ikke er verificeret.",
  },
  geometry: {
    title: "Digital geometri med lineal, passer og vinkler | Numio",
    description: "Brug Numios lineal, passer og geometritrekant til at tegne linjer, cirkler og vinkler på den digitale matematiktavle.",
    h1: "Geometri, som du kender den",
    lead: "Læg lineal, passer og geometritrekant på bladet, når konstruktionen skal være præcis.",
    body: [
      "Blyanten kan tegne frit. Holder du stille et øjeblik, kan Numio genkende en strækning, en trekant, en firkant eller en cirkel.",
      "Vinkelværktøjet måler mellem tre punkter. Mål viser længder og radius, så klassen kan se tallet ved figuren.",
    ],
    example: "Et undervisningseksempel er trekanten med vinklerne 50°, 60° og 70°. Summen er 180°. Et andet er den retvinklede 3-4-5-trekant, hvor 3² + 4² = 5².",
  },
  graphs: {
    title: "Tegn funktioner og find skæringer | Numio",
    description: "Indtast en funktion i Numio, og se grafen i koordinatsystemet sammen med nulpunkter, toppunkt og skæringer.",
    h1: "Fra funktion til graf",
    lead: "Åbn Graf, skriv udtrykket, og lad klassen følge kurven i koordinatsystemet.",
    body: [
      "Numio kan vise flere grafer på samme ark. Tavlen kan markere skæringer, nulpunkter, toppunkt for andengradsfunktioner, skæring med y-aksen og en tabel.",
      "Komma og potens kan skrives, som de bruges i undervisningen, for eksempel 0,5x² − 2.",
    ],
    example: "f(x) = 2x + 1 og g(x) = −x + 4 skærer hinanden i (1, 3). f(x) = x² − 4 skærer x-aksen i −2 og 2 og har toppunkt i (0, −4).",
  },
  threeD: {
    title: "Rumfigurer, rumfang og udfoldning | Numio",
    description: "Drej terning, kasse, pyramide, kegle og cylinder i Numio. Se rumfang og overflade, og fold figuren ud.",
    h1: "Matematik i tre dimensioner",
    lead: "Åbn Legeme, vælg figuren, og lad eleverne se både den rumlige form og nettet.",
    body: [
      "Numio har terning, kasse, pyramide, kegle og cylinder. Figuren kan drejes, målene kan ændres, og rumfang og overflade vises.",
      "Fold ud viser nettet. Kegle og cylinder kan rulles ud, så kappen bliver et plant stykke.",
    ],
    example: "En kasse med kanterne 6 cm, 3 cm og 4 cm har rumfang 72 cm³ og overflade 108 cm².",
  },
  teaching: {
    title: "Numio i undervisningen – eksempler til tavlen",
    description: "Se konkrete matematiske eksempler, der kan bygges på Numio-tavlen: vinkler, Pythagoras, grafer, cirkler og rumfang.",
    h1: "Eksempler til timen",
    lead: "Hvert eksempel er valgt, fordi det kan vises med de værktøjer, Numio har nu.",
    examples: [
      { title: "Vinkelsum i en trekant", body: "Tegn en trekant, og mål 50°, 60° og 70°. Klassen kan se, at vinklerne summer til 180°." },
      { title: "Pythagoras med 3-4-5", body: "Konstruér en retvinklet trekant med kateter 3 og 4. Hypotenusen er 5, fordi 9 + 16 = 25." },
      { title: "To linjer og et skæringspunkt", body: "Tegn f(x) = 2x + 1 og g(x) = −x + 4. Graferne mødes i (1, 3)." },
      { title: "En parabel og dens nulpunkter", body: "f(x) = x² − 4 har nulpunkter i x = −2 og x = 2 og toppunkt i (0, −4)." },
      { title: "Cirklens diameter", body: "Tegn en cirkel med radius r. Diameteren er 2r, og målet kan stå ved cirklen." },
      { title: "Kasse, rumfang og net", body: "Åbn en kasse, læs rumfang og overflade, og fold nettet ud." },
      { title: "Opgaveark på tavlen", body: "Indsæt et billede af et opgaveark, og tegn eller mål oven på det." },
    ],
  },
  guides: {
    title: "Kom i gang med Numio",
    description: "Kort vejledning: tegn, læg geometriværktøj på, åbn graf eller legeme, og gem tavlen.",
    h1: "Sådan kommer du i gang",
    lead: "Fire trin er nok til den første time.",
    steps: [
      "Åbn tavlen, og tegn med blyanten. Holder du kort stille, kan Numio genkende en figur.",
      "Læg geometritrekant, lineal og passer på bladet, når målene skal være præcise.",
      "Åbn Graf for koordinatsystemet, eller Legeme for rumfigurerne.",
      "Gem tavlefilen, eller eksportér et billede eller et A4-ark.",
    ],
  },
  about: {
    title: "Om Eduars og Viniko",
    description: "Eduars er Vinikos platform for digitale undervisningsværktøjer. Numio er den første tavle.",
    h1: "Om Eduars",
    body: [
      "Eduars er stedet, hvor Viniko samler digitale værktøjer til undervisning. Sloganet er Bedre værktøjer. Bedre undervisning.",
      "Numio er matematiktavlen. Navnet betyder, at matematik skal kunne ses, tegnes og undersøges.",
      "Udgiver er Viniko, Rundtoften 22, 5750 Ringe, CVR 44072122.",
    ],
  },
  contact: {
    title: "Kontakt Eduars",
    description: "Kontakt Viniko om Eduars og Numio. Adresse og CVR er de offentlige virksomhedsoplysninger.",
    h1: "Kontakt",
    body: [
      "Eduars udgives af Viniko, Rundtoften 22, 5750 Ringe, CVR 44072122.",
      "Der er ikke oprettet en særskilt Eduars-mail på denne udgivelse. Brug de offentlige kontaktveje på viniko.dk.",
    ],
  },
  privacy: {
    title: "Privatliv på Eduars og Numio",
    description: "Eduars marketingssider sætter ikke analyse-cookies. Numio gemmer tavlen lokalt i browseren.",
    h1: "Privatliv",
    body: [
      "Marketingssiderne på eduars.com bruger ikke analyseværktøj i denne udgivelse. Der indsamles ikke søge- eller brugsstatistik her.",
      "Numio gemmer tavlens indhold i browserens lokale lager på den enhed, der bruges. En tavlefil kan hentes ned af brugeren.",
      "Der oprettes ikke en Numio-konto. Billeder, der indsættes på tavlen, bliver på enheden, medmindre brugeren selv eksporterer dem.",
      "Ansvarlig er Viniko, Rundtoften 22, 5750 Ringe, CVR 44072122.",
    ],
  },
  notFound: {
    title: "Siden findes ikke | Eduars",
    h1: "Siden findes ikke",
    body: "Adressen matcher ingen Eduars-side. Gå til forsiden eller åbn Numio.",
  },
  featureCards: [
    { id: "geo", title: "Geometri", body: "Lineal, passer, geometritrekant og vinkelmåling ligger på samme blad som tegningen." },
    { id: "draw", title: "Tegning", body: "Blyant, marker, farver, viskelæder, linje, punkt og cirkel. Figurer kan genkendes, når stregen holdes stille." },
    { id: "graph", title: "Grafer", body: "Skriv en funktion, og se grafen. Skæringer, nulpunkter, toppunkt og tabel kan slås til." },
    { id: "3d", title: "Rumfigurer", body: "Terning, kasse, pyramide, kegle og cylinder med rumfang, overflade og udfoldning." },
    { id: "calc", title: "Regnere", body: "To lommeregnere kan åbnes på tavlen, så et mellemregnestykke ikke kræver et andet program." },
    { id: "media", title: "Billeder og eksport", body: "Indsæt et foto eller et opgaveark. Gem tavlefilen, eller eksportér billede og PDF." },
  ],
};

const en: Copy = {
  htmlLang: "en-GB",
  skip: "Skip to content",
  nav: {
    home: "Home",
    software: "Software",
    numio: "Numio",
    features: "Features",
    guides: "Guides",
    about: "About",
    contact: "Contact",
    privacy: "Privacy",
    open: "Open Numio",
    classroom: "Classroom",
    graphs: "Graphs",
    threeD: "Solids",
    teaching: "Teaching",
  },
  footerTag: "Eduars gathers digital teaching tools. Numio is the maths board.",
  home: {
    title: "Eduars – Better tools. Better teaching.",
    description: "Eduars is Viniko’s home for digital teaching tools. Numio is the first board: geometry, graphs and solids in the browser.",
    kicker: "Teaching software",
    h1: "Better tools. Better teaching.",
    lead: "Eduars gathers the digital tools a teacher can actually open in the lesson. The first tool is Numio, a maths board for drawing, measuring and showing relationships.",
    ctaPrimary: "See Numio",
    ctaSecondary: "Open the board",
    productTitle: "Numio is ready for teaching",
    productBody: "Numio runs in the browser. You can draw with a ruler, compass and set square, plot graphs, turn solids and save the board on the device.",
    reserved: "Classroom tools live in the teacher studio and are not separate search pages. Numio remains the maths board.",
  },
  software: {
    title: "Teaching software from Eduars",
    description: "See which Eduars software exists now, and how Numio is used in mathematics.",
    h1: "Software for the lesson",
    lead: "Eduars is built as a platform. Today Numio is the tool that can be opened and used.",
    body: [
      "The platform keeps language, navigation and product pages together, so a later tool can have its own presentation without a new website.",
      "Numio is the maths board. It does not replace the teacher’s explanation. It gives the class a shared sheet where figures, measures and graphs can be seen.",
    ],
  },
  numio: {
    title: "Numio – digital maths board for teaching",
    description: "Make math visible with Numio. Draw with compass and ruler, plot functions and explore solids in the browser.",
    kicker: "Your digital maths workshop",
    h1: "Maths you can see, draw and understand.",
    lead: "Numio gathers geometry tools, function graphs, solids, calculation and freehand drawing on one digital sheet.",
    moreTitle: "More than an empty board",
    moreBody: [
      "When a triangle, a graph or a box can be seen, it is easier to talk about it. Numio is made for shared explanation, preparation and a pupil’s own investigation.",
      "The board stays in the browser on the device. You can save a board file, export an image or an A4 sheet, and open the work again.",
    ],
    open: "Open Numio",
    explore: "See the features",
    featuresTitle: "One workspace. The tools that are actually there.",
    teachTitle: "Less technique. More mathematics.",
    teachBody: "Prepare the board at a desk, show it on the classroom screen, or let pupils try it on a tablet. Numio follows the way the lesson already happens.",
    devicesTitle: "Computer, screen and tablet",
    ctaTitle: "Ready to make maths visible?",
    ctaBody: "Open Numio and build the next explanation on a sheet the class can see.",
    faqs: [
      { q: "Does it cost anything to open Numio?", a: "Numio opens in the browser without an account. No price is shown, because the current board is not a purchase flow." },
      { q: "Where is the board saved?", a: "The board is saved locally in the browser on the device. A board file can be downloaded and opened again." },
      { q: "Does Numio work in Danish, English and German?", a: "Yes. The board has Danish, English and German in the language menu." },
    ],
  },
  features: {
    title: "Numio features – verified tool list",
    description: "See the Numio features checked in the existing board: geometry, graphs, solids, calculators and export.",
    h1: "Features in Numio",
    lead: "The list shows only what was found in the running board. Calculus, timers and a dedicated text tool are omitted because they are not verified.",
  },
  geometry: {
    title: "Digital geometry with ruler, compass and angles | Numio",
    description: "Use Numio’s ruler, compass and set square to draw lines, circles and angles on the digital maths board.",
    h1: "Geometry you already know",
    lead: "Place the ruler, compass and set square on the sheet when the construction needs to be precise.",
    body: [
      "The pen can draw freely. If you hold still for a moment, Numio can recognise a segment, triangle, quadrilateral or circle.",
      "The angle tool measures between three points. Measures show lengths and radius so the class can see the number beside the figure.",
    ],
    example: "A teaching example is the triangle with angles 50°, 60° and 70°. The sum is 180°. Another is the right-angled 3-4-5 triangle, where 3² + 4² = 5².",
  },
  graphs: {
    title: "Plot functions and find intersections | Numio",
    description: "Enter a function in Numio and see the graph with zeros, vertex and intersections.",
    h1: "From function to graph",
    lead: "Open Graph, type the expression, and let the class follow the curve.",
    body: [
      "Numio can show several graphs on the same sheet. The board can mark intersections, zeros, the vertex of a quadratic, the y-intercept and a table.",
      "Comma decimals and powers can be typed as they are used in class, for example 0,5x² − 2.",
    ],
    example: "f(x) = 2x + 1 and g(x) = −x + 4 meet at (1, 3). f(x) = x² − 4 meets the x-axis at −2 and 2 and has its vertex at (0, −4).",
  },
  threeD: {
    title: "Solids, volume and nets | Numio",
    description: "Turn a cube, box, pyramid, cone and cylinder in Numio. Read volume and surface, and unfold the solid.",
    h1: "Mathematics in three dimensions",
    lead: "Open Solid, choose the figure, and let pupils see both the spatial form and the net.",
    body: [
      "Numio has a cube, box, pyramid, cone and cylinder. The figure can be turned, the dimensions changed, and volume and surface shown.",
      "Unfold shows the net. A cone and a cylinder can be rolled out so the curved surface becomes a flat piece.",
    ],
    example: "A box with edges 6 cm, 3 cm and 4 cm has volume 72 cm³ and surface 108 cm².",
  },
  teaching: {
    title: "Numio in the lesson – board examples",
    description: "See concrete maths examples that can be built on the Numio board: angles, Pythagoras, graphs, circles and volume.",
    h1: "Examples for the lesson",
    lead: "Each example is chosen because it can be shown with the tools Numio has now.",
    examples: [
      { title: "Angle sum in a triangle", body: "Draw a triangle and measure 50°, 60° and 70°. The class can see that the angles add to 180°." },
      { title: "Pythagoras with 3-4-5", body: "Construct a right-angled triangle with legs 3 and 4. The hypotenuse is 5, because 9 + 16 = 25." },
      { title: "Two lines and an intersection", body: "Plot f(x) = 2x + 1 and g(x) = −x + 4. The graphs meet at (1, 3)." },
      { title: "A parabola and its zeros", body: "f(x) = x² − 4 has zeros at x = −2 and x = 2 and a vertex at (0, −4)." },
      { title: "The diameter of a circle", body: "Draw a circle with radius r. The diameter is 2r, and the measure can sit beside the circle." },
      { title: "Box, volume and net", body: "Open a box, read volume and surface, and unfold the net." },
      { title: "A worksheet on the board", body: "Insert an image of a worksheet, then draw or measure on top of it." },
    ],
  },
  guides: {
    title: "Getting started with Numio",
    description: "Short guide: draw, place geometry tools, open graph or solid, and save the board.",
    h1: "How to start",
    lead: "Four steps are enough for the first lesson.",
    steps: [
      "Open the board and draw with the pen. If you hold still, Numio can recognise a figure.",
      "Place the set square, ruler and compass when the measures need to be precise.",
      "Open Graph for the coordinate plane, or Solid for the spatial figures.",
      "Save the board file, or export an image or an A4 sheet.",
    ],
  },
  about: {
    title: "About Eduars and Viniko",
    description: "Eduars is Viniko’s platform for digital teaching tools. Numio is the first board.",
    h1: "About Eduars",
    body: [
      "Eduars is where Viniko gathers digital tools for teaching. The slogan is Better tools. Better teaching.",
      "Numio is the maths board. The name points to mathematics that can be seen, drawn and investigated.",
      "The publisher is Viniko, Rundtoften 22, 5750 Ringe, Denmark, CVR 44072122.",
    ],
  },
  contact: {
    title: "Contact Eduars",
    description: "Contact Viniko about Eduars and Numio. The address and company number are the public business details.",
    h1: "Contact",
    body: [
      "Eduars is published by Viniko, Rundtoften 22, 5750 Ringe, Denmark, CVR 44072122.",
      "No separate Eduars mailbox is published in this release. Use the public contact routes on viniko.dk.",
    ],
  },
  privacy: {
    title: "Privacy on Eduars and Numio",
    description: "Eduars marketing pages set no analytics cookies. Numio stores the board locally in the browser.",
    h1: "Privacy",
    body: [
      "The marketing pages on eduars.com do not use analytics in this release. No search or usage statistics are collected here.",
      "Numio stores the board in the browser’s local storage on the device in use. The user can download a board file.",
      "No Numio account is created. Images placed on the board stay on the device unless the user exports them.",
      "The controller is Viniko, Rundtoften 22, 5750 Ringe, Denmark, CVR 44072122.",
    ],
  },
  notFound: {
    title: "Page not found | Eduars",
    h1: "Page not found",
    body: "This address does not match an Eduars page. Go to the home page or open Numio.",
  },
  featureCards: [
    { id: "geo", title: "Geometry", body: "Ruler, compass, set square and angle measure sit on the same sheet as the drawing." },
    { id: "draw", title: "Drawing", body: "Pen, marker, colours, eraser, line, point and circle. Figures can be recognised when the stroke is held still." },
    { id: "graph", title: "Graphs", body: "Type a function and see the graph. Intersections, zeros, vertex and a table can be switched on." },
    { id: "3d", title: "Solids", body: "Cube, box, pyramid, cone and cylinder with volume, surface and unfolding." },
    { id: "calc", title: "Calculators", body: "Two calculators can open on the board, so a working does not need another program." },
    { id: "media", title: "Images and export", body: "Insert a photo or worksheet. Save the board file, or export an image and a PDF." },
  ],
};

const de: Copy = {
  htmlLang: "de-DE",
  skip: "Zum Inhalt springen",
  nav: {
    home: "Start",
    software: "Software",
    numio: "Numio",
    features: "Funktionen",
    guides: "Anleitung",
    about: "Über uns",
    contact: "Kontakt",
    privacy: "Datenschutz",
    open: "Numio öffnen",
    classroom: "Klasse",
    graphs: "Graphen",
    threeD: "Körper",
    teaching: "Unterricht",
  },
  footerTag: "Eduars bündelt digitale Unterrichtswerkzeuge. Numio ist die Mathematiktafel.",
  home: {
    title: "Eduars – Bessere Werkzeuge. Besserer Unterricht.",
    description: "Eduars ist Vinikos Ort für digitale Unterrichtswerkzeuge. Numio ist die erste Tafel: Geometrie, Graphen und Körper im Browser.",
    kicker: "Unterrichtssoftware",
    h1: "Bessere Werkzeuge. Besserer Unterricht.",
    lead: "Eduars sammelt die digitalen Werkzeuge, die eine Lehrkraft in der Stunde wirklich öffnen kann. Das erste Werkzeug ist Numio, eine Mathematiktafel zum Zeichnen, Messen und Zeigen.",
    ctaPrimary: "Numio ansehen",
    ctaSecondary: "Tafel öffnen",
    productTitle: "Numio ist bereit für den Unterricht",
    productBody: "Numio läuft im Browser. Sie können mit Lineal, Zirkel und Geodreieck zeichnen, Graphen legen, Körper drehen und die Tafel auf dem Gerät speichern.",
    reserved: "Klassenwerkzeuge liegen im Lehrerstudio und sind keine eigenen Suchseiten. Numio bleibt die Mathematiktafel.",
  },
  software: {
    title: "Unterrichtssoftware von Eduars",
    description: "Sehen Sie, welche Eduars-Software es jetzt gibt und wie Numio im Mathematikunterricht genutzt wird.",
    h1: "Software für den Unterricht",
    lead: "Eduars ist als Plattform gebaut. Heute ist Numio das Werkzeug, das geöffnet und genutzt werden kann.",
    body: [
      "Die Plattform hält Sprache, Navigation und Produktseiten zusammen, damit ein späteres Werkzeug eine eigene Darstellung ohne neue Website erhalten kann.",
      "Numio ist die Mathematiktafel. Sie ersetzt nicht die Erklärung der Lehrkraft. Sie gibt der Klasse ein gemeinsames Blatt, auf dem Figuren, Maße und Graphen sichtbar sind.",
    ],
  },
  numio: {
    title: "Numio – digitale Mathematiktafel für den Unterricht",
    description: "Mathematik sichtbar machen mit Numio. Zeichnen mit Zirkel und Lineal, Funktionen plotten und Körper im Browser untersuchen.",
    kicker: "Ihre digitale Mathematikwerkstatt",
    h1: "Mathematik, die man sehen, zeichnen und verstehen kann.",
    lead: "Numio bündelt Geometriewerkzeuge, Funktionsgraphen, Körper, Berechnungen und Freihandzeichnen auf einem digitalen Blatt.",
    moreTitle: "Mehr als eine leere Tafel",
    moreBody: [
      "Wenn ein Dreieck, ein Graph oder ein Quader sichtbar ist, lässt sich leichter darüber sprechen. Numio ist für gemeinsames Erklären, Vorbereiten und eigenes Untersuchen gemacht.",
      "Die Tafel bleibt im Browser auf dem Gerät. Sie können eine Tafeldatei speichern, ein Bild oder ein A4-Blatt exportieren und die Arbeit wieder öffnen.",
    ],
    open: "Numio öffnen",
    explore: "Funktionen ansehen",
    featuresTitle: "Ein Arbeitsraum. Die Werkzeuge, die wirklich da sind.",
    teachTitle: "Weniger Technik. Mehr Mathematik.",
    teachBody: "Bereiten Sie die Tafel am Schreibtisch vor, zeigen Sie sie auf dem Klassenbildschirm, oder lassen Sie Schülerinnen und Schüler sie auf dem Tablet ausprobieren.",
    devicesTitle: "Computer, Bildschirm und Tablet",
    ctaTitle: "Bereit, Mathematik sichtbar zu machen?",
    ctaBody: "Öffnen Sie Numio und bauen Sie die nächste Erklärung auf einem Blatt, das die Klasse sehen kann.",
    faqs: [
      { q: "Kostet das Öffnen von Numio etwas?", a: "Numio öffnet sich im Browser ohne Konto. Es wird kein Preis gezeigt, weil die aktuelle Tafel kein Kaufvorgang ist." },
      { q: "Wo wird die Tafel gespeichert?", a: "Die Tafel wird lokal im Browser auf dem Gerät gespeichert. Eine Tafeldatei kann heruntergeladen und wieder geöffnet werden." },
      { q: "Funktioniert Numio auf Dänisch, Englisch und Deutsch?", a: "Ja. Die Tafel hat Dänisch, Englisch und Deutsch in der Sprachwahl." },
    ],
  },
  features: {
    title: "Numio-Funktionen – geprüfte Werkzeugliste",
    description: "Sehen Sie die Numio-Funktionen, die in der bestehenden Tafel geprüft wurden: Geometrie, Graphen, Körper, Rechner und Export.",
    h1: "Funktionen in Numio",
    lead: "Die Liste zeigt nur, was in der laufenden Tafel gefunden wurde. Analysis, Timer und ein eigenes Textwerkzeug fehlen, weil sie nicht bestätigt sind.",
  },
  geometry: {
    title: "Digitale Geometrie mit Lineal, Zirkel und Winkeln | Numio",
    description: "Nutzen Sie Lineal, Zirkel und Geodreieck von Numio, um Linien, Kreise und Winkel auf der digitalen Mathematiktafel zu zeichnen.",
    h1: "Geometrie, wie Sie sie kennen",
    lead: "Legen Sie Lineal, Zirkel und Geodreieck auf das Blatt, wenn die Konstruktion genau sein soll.",
    body: [
      "Der Stift kann frei zeichnen. Wenn Sie kurz stillhalten, kann Numio eine Strecke, ein Dreieck, ein Viereck oder einen Kreis erkennen.",
      "Das Winkelwerkzeug misst zwischen drei Punkten. Maße zeigen Längen und Radius, damit die Klasse die Zahl an der Figur sieht.",
    ],
    example: "Ein Unterrichtsbeispiel ist das Dreieck mit den Winkeln 50°, 60° und 70°. Die Summe ist 180°. Ein weiteres ist das rechtwinklige 3-4-5-Dreieck, denn 3² + 4² = 5².",
  },
  graphs: {
    title: "Funktionen zeichnen und Schnittpunkte finden | Numio",
    description: "Geben Sie in Numio eine Funktion ein und sehen Sie den Graphen mit Nullstellen, Scheitel und Schnittpunkten.",
    h1: "Von der Funktion zum Graphen",
    lead: "Öffnen Sie Graph, schreiben Sie den Term, und lassen Sie die Klasse der Kurve folgen.",
    body: [
      "Numio kann mehrere Graphen auf demselben Blatt zeigen. Die Tafel kann Schnittpunkte, Nullstellen, den Scheitel einer quadratischen Funktion, den y-Achsenabschnitt und eine Tabelle markieren.",
      "Komma und Potenz können so geschrieben werden, wie sie im Unterricht vorkommen, zum Beispiel 0,5x² − 2.",
    ],
    example: "f(x) = 2x + 1 und g(x) = −x + 4 schneiden sich in (1, 3). f(x) = x² − 4 schneidet die x-Achse bei −2 und 2 und hat den Scheitel bei (0, −4).",
  },
  threeD: {
    title: "Körper, Volumen und Netz | Numio",
    description: "Drehen Sie Würfel, Quader, Pyramide, Kegel und Zylinder in Numio. Lesen Sie Volumen und Oberfläche und falten Sie den Körper auf.",
    h1: "Mathematik in drei Dimensionen",
    lead: "Öffnen Sie Körper, wählen Sie die Figur, und lassen Sie die Klasse sowohl die räumliche Form als auch das Netz sehen.",
    body: [
      "Numio hat Würfel, Quader, Pyramide, Kegel und Zylinder. Die Figur kann gedreht werden, die Maße lassen sich ändern, Volumen und Oberfläche werden gezeigt.",
      "Auffalten zeigt das Netz. Kegel und Zylinder können abgerollt werden, sodass die Mantelfläche eben liegt.",
    ],
    example: "Ein Quader mit den Kanten 6 cm, 3 cm und 4 cm hat das Volumen 72 cm³ und die Oberfläche 108 cm².",
  },
  teaching: {
    title: "Numio im Unterricht – Beispiele für die Tafel",
    description: "Konkrete Mathematikbeispiele für die Numio-Tafel: Winkel, Pythagoras, Graphen, Kreise und Volumen.",
    h1: "Beispiele für die Stunde",
    lead: "Jedes Beispiel ist gewählt, weil es mit den Werkzeugen gezeigt werden kann, die Numio jetzt hat.",
    examples: [
      { title: "Winkelsumme im Dreieck", body: "Zeichnen Sie ein Dreieck und messen Sie 50°, 60° und 70°. Die Klasse sieht, dass die Winkel 180° ergeben." },
      { title: "Pythagoras mit 3-4-5", body: "Konstruieren Sie ein rechtwinkliges Dreieck mit den Katheten 3 und 4. Die Hypotenuse ist 5, weil 9 + 16 = 25." },
      { title: "Zwei Geraden und ein Schnittpunkt", body: "Zeichnen Sie f(x) = 2x + 1 und g(x) = −x + 4. Die Graphen treffen sich in (1, 3)." },
      { title: "Eine Parabel und ihre Nullstellen", body: "f(x) = x² − 4 hat Nullstellen bei x = −2 und x = 2 und den Scheitel bei (0, −4)." },
      { title: "Der Durchmesser des Kreises", body: "Zeichnen Sie einen Kreis mit Radius r. Der Durchmesser ist 2r, und das Maß kann am Kreis stehen." },
      { title: "Quader, Volumen und Netz", body: "Öffnen Sie einen Quader, lesen Sie Volumen und Oberfläche und falten Sie das Netz auf." },
      { title: "Ein Arbeitsblatt auf der Tafel", body: "Fügen Sie ein Bild eines Arbeitsblatts ein und zeichnen oder messen Sie darauf." },
    ],
  },
  guides: {
    title: "Erste Schritte mit Numio",
    description: "Kurze Anleitung: zeichnen, Geometriewerkzeug legen, Graph oder Körper öffnen und die Tafel speichern.",
    h1: "So starten Sie",
    lead: "Vier Schritte reichen für die erste Stunde.",
    steps: [
      "Öffnen Sie die Tafel und zeichnen Sie mit dem Stift. Wenn Sie kurz stillhalten, kann Numio eine Figur erkennen.",
      "Legen Sie Geodreieck, Lineal und Zirkel auf das Blatt, wenn die Maße genau sein sollen.",
      "Öffnen Sie Graph für das Koordinatensystem oder Körper für die räumlichen Figuren.",
      "Speichern Sie die Tafeldatei oder exportieren Sie ein Bild oder ein A4-Blatt.",
    ],
  },
  about: {
    title: "Über Eduars und Viniko",
    description: "Eduars ist Vinikos Plattform für digitale Unterrichtswerkzeuge. Numio ist die erste Tafel.",
    h1: "Über Eduars",
    body: [
      "Eduars ist der Ort, an dem Viniko digitale Werkzeuge für den Unterricht sammelt. Der Slogan lautet Better tools. Better teaching.",
      "Numio ist die Mathematiktafel. Der Name steht für Mathematik, die man sehen, zeichnen und untersuchen kann.",
      "Herausgeber ist Viniko, Rundtoften 22, 5750 Ringe, Dänemark, CVR 44072122.",
    ],
  },
  contact: {
    title: "Kontakt zu Eduars",
    description: "Kontaktieren Sie Viniko zu Eduars und Numio. Adresse und Unternehmensnummer sind die öffentlichen Angaben.",
    h1: "Kontakt",
    body: [
      "Eduars wird herausgegeben von Viniko, Rundtoften 22, 5750 Ringe, Dänemark, CVR 44072122.",
      "In dieser Veröffentlichung gibt es kein eigenes Eduars-Postfach. Nutzen Sie die öffentlichen Kontaktwege auf viniko.dk.",
    ],
  },
  privacy: {
    title: "Datenschutz bei Eduars und Numio",
    description: "Die Marketingseiten von Eduars setzen keine Analyse-Cookies. Numio speichert die Tafel lokal im Browser.",
    h1: "Datenschutz",
    body: [
      "Die Marketingseiten auf eduars.com nutzen in dieser Veröffentlichung kein Analysewerkzeug. Hier werden keine Such- oder Nutzungsstatistiken erhoben.",
      "Numio speichert den Inhalt der Tafel im lokalen Speicher des Browsers auf dem verwendeten Gerät. Eine Tafeldatei kann heruntergeladen werden.",
      "Es wird kein Numio-Konto angelegt. Bilder auf der Tafel bleiben auf dem Gerät, sofern die Nutzerin oder der Nutzer sie nicht selbst exportiert.",
      "Verantwortlich ist Viniko, Rundtoften 22, 5750 Ringe, Dänemark, CVR 44072122.",
    ],
  },
  notFound: {
    title: "Seite nicht gefunden | Eduars",
    h1: "Seite nicht gefunden",
    body: "Diese Adresse gehört zu keiner Eduars-Seite. Gehen Sie zur Startseite oder öffnen Sie Numio.",
  },
  featureCards: [
    { id: "geo", title: "Geometrie", body: "Lineal, Zirkel, Geodreieck und Winkelmessung liegen auf demselben Blatt wie die Zeichnung." },
    { id: "draw", title: "Zeichnen", body: "Stift, Marker, Farben, Radierer, Linie, Punkt und Kreis. Figuren können erkannt werden, wenn der Strich stillgehalten wird." },
    { id: "graph", title: "Graphen", body: "Schreiben Sie eine Funktion und sehen Sie den Graphen. Schnittpunkte, Nullstellen, Scheitel und Tabelle lassen sich einschalten." },
    { id: "3d", title: "Körper", body: "Würfel, Quader, Pyramide, Kegel und Zylinder mit Volumen, Oberfläche und Auffalten." },
    { id: "calc", title: "Rechner", body: "Zwei Taschenrechner können auf der Tafel geöffnet werden, damit eine Zwischenrechnung kein zweites Programm braucht." },
    { id: "media", title: "Bilder und Export", body: "Fügen Sie ein Foto oder Arbeitsblatt ein. Speichern Sie die Tafeldatei oder exportieren Sie Bild und PDF." },
  ],
};

// sv-se and nb-no resolve as URL locales for studio, but they are not marketing landings.
// Marketing copy falls back to English until editorial Swedish/Norwegian marketing text exists.
const sv: Copy = { ...en, htmlLang: "sv-SE" };
const nb: Copy = { ...en, htmlLang: "nb-NO" };

export const COPY: Record<Locale, Copy> = { "da-dk": da, "en-gb": en, "de-de": de, "sv-se": sv, "nb-no": nb };

export function copyFor(locale: Locale): Copy {
  return COPY[locale];
}
