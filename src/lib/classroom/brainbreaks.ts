export type BreakKind = "movement" | "calm" | "pair" | "class" | "sound" | "focus";
export type BreakAge = "indskoling" | "mellemtrin" | "udskoling" | "all";
export type BrainBreak = {
  id: string;
  title: string;
  body: string;
  kind: BreakKind;
  age: BreakAge;
  durationSec: number;
  grouping: "pair" | "class";
  traditional?: boolean;
};

export const BRAIN_BREAKS: BrainBreak[] = [
  { id: "tampen-braender", title: 'Tampen brænder', body: 'Én skjuler en lille ting. De andre går rundt. Når I er tæt på, siger lederen “tampen brænder”. Først til at pege rigtigt.', kind: "calm", age: "indskoling", durationSec: 90, grouping: "pair", traditional: true },
  { id: "stilleleg", title: 'Stilleleg', body: 'Når lederen siger “stille”, fryser I. Den der bevæger sig, sætter sig. Sidste stående vinder runden.', kind: "calm", age: "all", durationSec: 60, grouping: "class", traditional: true },
  { id: "kongens-efterfoelger", title: 'Kongens efterfølger', body: 'Kongen viser en bevægelse. Klassen kopierer. Skift konge efter fem bevægelser.', kind: "movement", age: "indskoling", durationSec: 120, grouping: "class", traditional: true },
  { id: "syv-spring", title: 'Syv spring', body: 'Syv hop på stedet. Så syv klap. Så syv dybe åndedrag.', kind: "movement", age: "indskoling", durationSec: 45, grouping: "class", traditional: true },
  { id: "lydkort", title: 'Lydkort', body: 'Vend ryggen til makkeren. Makkeren laver tre lyde med penalhus eller papir. Gæt rækkefølgen.', kind: "sound", age: "mellemtrin", durationSec: 90, grouping: "pair" },
  { id: "tre-ting-faelles", title: 'Tre ting til fælles', body: 'Find tre ting I begge kan se i lokalet. Sig dem skiftevis uden at pege.', kind: "calm", age: "all", durationSec: 90, grouping: "pair" },
  { id: "fold-tegn", title: 'Foldetegning', body: 'Fold et papir på midten. Tegn hver jeres halvdel uden at kigge. Fold ud og vis klassen.', kind: "calm", age: "mellemtrin", durationSec: 120, grouping: "pair" },
  { id: "fang-fingeren", title: 'Fang fingeren', body: 'Pegefingeren hviler i makkerens åbne hånd. Når der siges “nu”, fanger hånden, og fingeren flygter.', kind: "movement", age: "indskoling", durationSec: 45, grouping: "pair" },
  { id: "gaet-en-lyd", title: 'Gæt en lyd', body: 'Vend ryggen til. Makkeren laver én lyd. Gæt kilden. Skift efter tre lyde.', kind: "sound", age: "indskoling", durationSec: 90, grouping: "pair" },
  { id: "vinduesvejr", title: 'Vinduesvejr', body: 'Kig ud. Sig tre vejrord. Ingen gentagelser i klassen.', kind: "calm", age: "all", durationSec: 60, grouping: "class" },
  { id: "skulder-cirkler", title: 'Skuldercirkler', body: 'Ti langsomme cirkler frem, ti tilbage. Tyst.', kind: "movement", age: "all", durationSec: 40, grouping: "class" },
  { id: "stav-navnet", title: 'Stav dit navn i luften', body: 'Skriv dit fornavn i luften med pegefingeren. Store bogstaver.', kind: "movement", age: "indskoling", durationSec: 40, grouping: "class" },
  { id: "klap-rytme", title: 'Klap-rytme', body: 'Læreren klapper en rytme. Klassen svarer. Tre runder, sværere hver gang.', kind: "sound", age: "indskoling", durationSec: 50, grouping: "class" },
  { id: "oesten-for", title: 'Østen for stolen', body: 'Læreren siger et stedord. I peger. Forkert pegepind sætter sig ét halvt minut.', kind: "movement", age: "mellemtrin", durationSec: 80, grouping: "class" },
  { id: "bogstav-jagt", title: 'Bogstavjagt', body: 'Find fem ting i rummet, der starter med det bogstav, læreren siger.', kind: "focus", age: "indskoling", durationSec: 70, grouping: "class" },
  { id: "ti-taeer", title: 'Ti tæer', body: 'Ti løft af tæerne, ti hæle. Stille sko.', kind: "movement", age: "indskoling", durationSec: 30, grouping: "class" },
  { id: "spejl-makker", title: 'Spejlmakker', body: 'Den ene bevæger sig langsomt. Den anden er spejl. Skift efter 30 sekunder.', kind: "movement", age: "all", durationSec: 60, grouping: "pair" },
  { id: "farve-stop", title: 'Farvestop', body: 'Når en farve siges, rører I noget med den farve. Sidste rører vælger næste farve.', kind: "movement", age: "indskoling", durationSec: 50, grouping: "class" },
  { id: "aandedraet-firkant", title: 'Firkantet åndedræt', body: 'Ind 4, hold 4, ud 4, hold 4. Fire runder. Øjne kan være lukkede.', kind: "calm", age: "udskoling", durationSec: 80, grouping: "class" },
  { id: "stav-baglaens", title: 'Stav baglæns', body: 'Læreren siger et tre-bogstavsord. I staver det baglæns i kor.', kind: "focus", age: "mellemtrin", durationSec: 60, grouping: "class" },
  { id: "stol-reise", title: 'Stolerejse', body: 'Rejs jer, skub stolen ind, sæt jer igen. Tre gange i samme tempo.', kind: "movement", age: "all", durationSec: 40, grouping: "class" },
  { id: "hviske-linje", title: 'Hviskelinje', body: 'En sætning hviskes langs rækken. Sidste siger den højt. Sammenlign med originalen.', kind: "sound", age: "mellemtrin", durationSec: 90, grouping: "class" },
  { id: "taelle-med-krop", title: 'Tæl med kroppen', body: 'Tæl til 20. Hop på lige tal. Stå stille på ulige.', kind: "movement", age: "indskoling", durationSec: 50, grouping: "class" },
  { id: "mikro-stræk", title: 'Mikrostæk', body: 'Stræk arme op, ned, til siden. Nakken langsomt. Ingen ryk.', kind: "movement", age: "udskoling", durationSec: 50, grouping: "class" },
  { id: "ord-kæde", title: 'Ordkæde', body: 'Næste ord skal starte med sidste bogstav. Tema: skoleting.', kind: "focus", age: "mellemtrin", durationSec: 80, grouping: "class" },
  { id: "oje-hvile", title: 'Øjehvile', body: 'Gnid hænder varme. Læg dem over øjnene i 20 sekunder. Åbn langsomt.', kind: "calm", age: "all", durationSec: 40, grouping: "class" },
  { id: "taeus-minut", title: 'Tavshedens minut', body: 'Ingen tale. Lyt efter tre lyde udefra. Del dem bagefter.', kind: "calm", age: "all", durationSec: 60, grouping: "class" },
  { id: "finger-tabeller", title: 'Fingertabeller', body: 'Vis 7+8 med fingre uden at sige tallet. Naboen gætter.', kind: "focus", age: "mellemtrin", durationSec: 50, grouping: "class" },
  { id: "rygskriv", title: 'Rygskriv', body: 'Skriv et bogstav på makkerens ryg. Makkeren gætter.', kind: "calm", age: "indskoling", durationSec: 70, grouping: "pair" },
  { id: "balance-et-ben", title: 'Et-bens balance', body: 'Højre ben 15 sek, venstre 15 sek. Armene ud.', kind: "movement", age: "all", durationSec: 40, grouping: "class" },
  { id: "kort-historie", title: 'Tresætnings-historie', body: 'Klassen bygger en historie. Hver elev én sætning. Stop efter tre runder.', kind: "focus", age: "mellemtrin", durationSec: 90, grouping: "class" },
  { id: "vind-stille", title: 'Vind og stille', body: '“Vind”: vift. “Stille”: frys. Skift tempo.', kind: "movement", age: "indskoling", durationSec: 45, grouping: "class" },
  { id: "navn-klap", title: 'Navneklap', body: 'Sig dit navn, klap stavelserne. Næste fortsætter.', kind: "sound", age: "indskoling", durationSec: 60, grouping: "class" },
  { id: "papir-bold", title: 'Papirbold', body: 'Køl en krøllet seddel hen ad bordet til naboen. Målet er at holde den på bordet.', kind: "movement", age: "mellemtrin", durationSec: 50, grouping: "class" },
  { id: "tegn-30", title: 'Tegn i 30', body: 'Tegn det, læreren siger, på 30 sekunder. Vis hinanden uden at vurdere.', kind: "calm", age: "all", durationSec: 40, grouping: "class" },
  { id: "vand-pause", title: 'Vandpause', body: 'Drik vand, hvis I har. Stræk kæben. Tre gange synk med lukket mund.', kind: "calm", age: "all", durationSec: 40, grouping: "class" },
  { id: "sæt-dig-hvis", title: 'Sæt dig hvis', body: '“Sæt dig, hvis du har læst i dag.” Rejs jer igen. Tre nye sætninger.', kind: "movement", age: "all", durationSec: 70, grouping: "class" },
  { id: "skygge-gang", title: 'Skyggegang', body: 'Gå på stedet som om gulvet er blødt. Så som om det er is. Så som græs.', kind: "movement", age: "indskoling", durationSec: 50, grouping: "class" },
  { id: "5-4-3-2-1", title: 'Fem ting', body: 'Fem ting I ser, fire I hører, tre I mærker, to I lugter, én I kan lide ved rummet.', kind: "calm", age: "udskoling", durationSec: 80, grouping: "class" },
  { id: "stavelse-hop", title: 'Stavelses-hop', body: 'Læreren siger et ord. Hop én gang pr. stavelse.', kind: "movement", age: "indskoling", durationSec: 45, grouping: "class" },
  { id: "kort-debat", title: '30-sekunders sag', body: 'Den ene argumenterer 30 sek. Den anden gentager kernen i én sætning.', kind: "focus", age: "udskoling", durationSec: 90, grouping: "pair" },
  { id: "blyant-tromme", title: 'Blyanttromme', body: 'Trom en fælles rytme på bordkanten. Stop på “nul”.', kind: "sound", age: "mellemtrin", durationSec: 40, grouping: "class" },
  { id: "blik-vandret", title: 'Blikvandring', body: 'Følg en tænkt linje rundt langs loftet. Langsomt. To gange.', kind: "calm", age: "all", durationSec: 40, grouping: "class" },
  { id: "omvendt-tal", title: 'Omvendt tal', body: 'Læreren siger 47. I siger 74 i kor. Tre nye tal.', kind: "focus", age: "mellemtrin", durationSec: 40, grouping: "class" },
  { id: "hånd-alfabet", title: 'Håndalfabet', body: 'Tegn A, B og C med hele armen. Store bevægelser.', kind: "movement", age: "indskoling", durationSec: 50, grouping: "class" },
  { id: "kompis-tak", title: 'Makker-tak', body: 'Sig én konkret ting, makkeren gjorde godt i timen. Skift.', kind: "calm", age: "all", durationSec: 40, grouping: "pair" },
  { id: "stol-yoga", title: 'Stol-yoga', body: 'Rul skuldre, fold hænder, stræk op. Fødder i gulvet.', kind: "movement", age: "udskoling", durationSec: 60, grouping: "class" },
  { id: "lydløs-latter", title: 'Lydløs latter', body: 'Grin uden lyd i 15 sekunder. Stop. Ånd ud.', kind: "calm", age: "mellemtrin", durationSec: 30, grouping: "class" },
  { id: "kort-kort", title: 'Kort hukommelse', body: 'Læreren siger fire ord. I gentager i omvendt rækkefølge.', kind: "focus", age: "mellemtrin", durationSec: 70, grouping: "class" },
  { id: "dør-detektiv", title: 'Dørdetektiv', body: 'Hvor mange hængsler, håndtag og glasfelter har døren? Enighed i par.', kind: "focus", age: "all", durationSec: 50, grouping: "class" },
  { id: "tæppe-tæer", title: 'Tæerne i tæppet', body: 'Forestil jer blødt tæppe. Krum tæerne, slip. Ti gange.', kind: "movement", age: "indskoling", durationSec: 30, grouping: "class" },
  { id: "mini-interview", title: 'Mini-interview', body: 'Ét spørgsmål: “Hvad var svært lige før pausen?” 45 sek hver.', kind: "focus", age: "udskoling", durationSec: 90, grouping: "pair" },
  { id: "klap-tavs", title: 'Klap-tavs', body: 'Klap i faldende lydstyrke til hvisken, så stilhed.', kind: "sound", age: "indskoling", durationSec: 40, grouping: "class" },
  { id: "nord-syd", title: 'Nord syd øst vest', body: 'Peg rigtigt, når verdenshjørnet siges. Tempo stiger.', kind: "movement", age: "mellemtrin", durationSec: 50, grouping: "class" },
  { id: "tegn-følelse", title: 'Tegn en følelse', body: 'Tegn “træt”, “nysgerrig” eller “klar” med tre streger. Hold op.', kind: "calm", age: "all", durationSec: 50, grouping: "class" },
  { id: "sætning-byg", title: 'Sætningsbyg', body: 'Læreren giver et verbum. I laver en sætning på præcis syv ord.', kind: "focus", age: "mellemtrin", durationSec: 80, grouping: "class" },
  { id: "øre-cup", title: 'Øre-kop', body: 'Hænder bag ører som skåle. Lyt 15 sekunder. Hvad ændrede sig?', kind: "calm", age: "all", durationSec: 30, grouping: "class" },
  { id: "finger-labyrint", title: 'Fingerlabyrint', body: 'Tegn en spiral på bordet med fingeren ind, så ud.', kind: "calm", age: "indskoling", durationSec: 40, grouping: "class" },
  { id: "to-sandt", title: 'To sandt ét falsk', body: 'Sig tre sætninger om din morgen. Makkeren finder den falske.', kind: "focus", age: "udskoling", durationSec: 90, grouping: "pair" },
  { id: "rejse-siddende", title: 'Rejs-siddende', body: 'Rejs på “go”, sæt på “sit”. Bland de to ord.', kind: "movement", age: "all", durationSec: 40, grouping: "class" },
  { id: "vokal-kor", title: 'Vokalkor', body: 'Syng a-e-i-o-u på ét åndedrag. Blødt.', kind: "sound", age: "indskoling", durationSec: 40, grouping: "class" },
  { id: "skulder-makker", title: 'Skuldermakker', body: 'Hånd på egen skulder, cirkel. Makkeren spejler tempoet.', kind: "calm", age: "all", durationSec: 40, grouping: "pair" },
  { id: "tal-trin", title: 'Tal-trin', body: 'Tæl i 3-tabellen, ét skridt på stedet pr. tal til 30.', kind: "movement", age: "mellemtrin", durationSec: 50, grouping: "class" },
  { id: "vindue-farver", title: 'Vinduesfarver', body: 'Hvilke farver kan I se udenfor? Skriv tre. Sammenlign i par.', kind: "focus", age: "all", durationSec: 50, grouping: "class" },
  { id: "hånd-tryk-leg", title: 'Håndtryk-leg', body: 'Giv hånd, slip, giv hånd bag ryggen. Griner er tilladt, larm ikke.', kind: "movement", age: "indskoling", durationSec: 40, grouping: "pair" },
  { id: "kort-tak", title: 'Kort tak', body: 'Tænk på én person i rummet. Sig tak indeni. Valgfrit at sige det højt.', kind: "calm", age: "all", durationSec: 30, grouping: "class" },
  { id: "bog-ryg", title: 'Bogrryg-gæt', body: 'Læreren beskriver en bogryg i lokalet. Første rigtige pegning vinder runden.', kind: "focus", age: "mellemtrin", durationSec: 60, grouping: "class" },
  { id: "sit-stand-claps", title: 'Sit-stand-klap', body: 'Klap, rejs, klap, sæt. Hold pulsen jævn.', kind: "movement", age: "all", durationSec: 40, grouping: "class" },
  { id: "næse-ånd", title: 'Næseånd', body: 'Ind ad venstre næsebor (finger på højre), ud ad højre. Tre gange. Valgfrit.', kind: "calm", age: "udskoling", durationSec: 50, grouping: "class" },
  { id: "ord-i-luften", title: 'Ord i luften', body: 'Skriv “hej” i luften med næsen. Så med albuen.', kind: "movement", age: "indskoling", durationSec: 40, grouping: "class" },
  { id: "lytte-par", title: 'Lyttepar', body: '45 sek: “Hvad fylder i dit hoved?” Den anden må kun nikke.', kind: "focus", age: "udskoling", durationSec: 80, grouping: "pair" },
  { id: "blyant-rulle", title: 'Blyantrulle', body: 'Rul blyanten fra den ene hånd til den anden. Ti gange. Tyst.', kind: "calm", age: "mellemtrin", durationSec: 40, grouping: "class" },
  { id: "dæmpet-råb", title: 'Dæmpet råb', body: 'Sig “huhej” med mundbevægelser uden stemme. Så én gang hviskende.', kind: "sound", age: "indskoling", durationSec: 30, grouping: "class" },
  { id: "kort-stræk-nakke", title: 'Nakke-ur', body: 'Hage til bryst, så øre mod skulder. Langsomt. Begge sider.', kind: "movement", age: "udskoling", durationSec: 40, grouping: "class" },
  { id: "tal-stille", title: 'Stilletæl', body: 'Tæl indeni til 40. Rejs en hånd, når I er færdige. Vent på alle.', kind: "focus", age: "all", durationSec: 40, grouping: "class" },
  { id: "skygge-dyr", title: 'Skyggedyr', body: 'Lav et dyr med hænderne. Naboen gætter. Ingen lyd.', kind: "movement", age: "indskoling", durationSec: 50, grouping: "class" },
  { id: "spørge-bold", title: 'Spørge-bold', body: 'Papirbold til en elev. Den, der fanger, stiller et fagligt mini-spørgsmål til næste.', kind: "focus", age: "mellemtrin", durationSec: 80, grouping: "class" },
  { id: "fod-alfabet", title: 'Fod-alfabet', body: 'Skriv tre bogstaver med storetåen i skoen. Ingen må se det. Del i par.', kind: "movement", age: "indskoling", durationSec: 40, grouping: "class" },
  { id: "vind-pust", title: 'Vindpust', body: 'Pust som I blæser støv af bordet. Tre gange. Skuldre ned.', kind: "calm", age: "all", durationSec: 30, grouping: "class" },
  { id: "kort-mål", title: 'Kort mål', body: 'Skriv ét mål for resten af timen på en seddel. Fold. Behold selv.', kind: "focus", age: "udskoling", durationSec: 50, grouping: "class" },
  { id: "dobbelt-klap", title: 'Dobbeltklap', body: 'Klap-klap-pause. Hold fælles tempo i 20 sekunder.', kind: "sound", age: "all", durationSec: 30, grouping: "class" },
  { id: "sæt-navn", title: 'Sæt-navn', body: 'Rejs jer i alfabetisk rækkefølge efter fornavn. Tyst. Tjek bagefter.', kind: "movement", age: "indskoling", durationSec: 50, grouping: "class" },
  { id: "øre-venstre", title: 'Venstre øre', body: 'Læg vægten på venstre fod. Lyt kun til venstre side af rummet 15 sek.', kind: "calm", age: "mellemtrin", durationSec: 30, grouping: "class" },
  { id: "tre-stræk", title: 'Tre stræk', body: 'Arme op, fold forover, vrid forsigtigt. Én gang hver.', kind: "movement", age: "all", durationSec: 40, grouping: "class" },
  { id: "ord-maleri", title: 'Ordmaleri', body: 'Luk øjne. Læreren siger “skov”. Forestil jer tre detaljer. Del én.', kind: "calm", age: "mellemtrin", durationSec: 70, grouping: "class" },
  { id: "hånd-varme", title: 'Håndvarme', body: 'Gnid hænder 10 sek. Læg dem på kinder. Ånd ud.', kind: "calm", age: "all", durationSec: 30, grouping: "class" },
  { id: "mini-stræk-hånd", title: 'Fingerstræk', body: 'Sprede fingre, knyt, sprede. Ti gange. Håndled ruller.', kind: "movement", age: "udskoling", durationSec: 30, grouping: "class" },
  { id: "gæt-tal", title: 'Gæt tallet', body: 'Læreren tænker på et tal 1-20. Ja/nej-spørgsmål fra klassen. Max seks.', kind: "focus", age: "indskoling", durationSec: 50, grouping: "class" },
  { id: "bord-tromme-stop", title: 'Bordtromme-stop', body: 'Trom jævnt. Når læreren løfter hånden, stop på millisekundet.', kind: "sound", age: "all", durationSec: 40, grouping: "class" },
  { id: "kig-væk", title: 'Kig væk', body: 'Kig så langt væk I kan uden at rejse jer. Blink bevidst tre gange.', kind: "calm", age: "all", durationSec: 30, grouping: "class" },
  { id: "makker-spejl-ansigt", title: 'Ansigtspejl', body: 'Lav et stille ansigt. Makkeren kopierer. Skift.', kind: "calm", age: "mellemtrin", durationSec: 40, grouping: "pair" },
  { id: "ryg-ret", title: 'Ryg-ret', body: 'Plant siddeknuder, løft bryst, sænk skuldre. Hold 15 sek.', kind: "movement", age: "all", durationSec: 30, grouping: "class" },
  { id: "lyd-vejr", title: 'Lydvejr', body: 'Regn: fingre på bord. Torden: ét dunk. Sol: hænder åbne. Læreren dirigerer.', kind: "sound", age: "indskoling", durationSec: 40, grouping: "class" },
  { id: "kort-kviz-krop", title: 'Krop-ja-nej', body: 'Spørgsmål. Ja = stå. Nej = sid. Tempo.', kind: "movement", age: "mellemtrin", durationSec: 50, grouping: "class" },
  { id: "tænk-pause", title: 'Tænkepause', body: '40 sekunder uden tale og uden skærmkig. Bare sid.', kind: "calm", age: "udskoling", durationSec: 40, grouping: "class" },
  { id: "stav-dansk", title: 'Stav dansk', body: 'Stav “rødgrød” i kor. Så “hygge”. Så jeres bynavn.', kind: "focus", age: "mellemtrin", durationSec: 50, grouping: "class" },
  { id: "hånd-hilsen", title: 'Hånd-hilsen', body: 'Vink med højre, venstre, begge. Så stop og hænder i skødet.', kind: "movement", age: "indskoling", durationSec: 30, grouping: "class" },
  { id: "øre-trekant", title: 'Øretrekant', body: 'Lyt efter noget tæt, noget midt i rummet, noget langt væk.', kind: "calm", age: "all", durationSec: 40, grouping: "class" },
  { id: "tegn-ur", title: 'Tegn uret', body: 'Tegn et ur, der viser næste pause. Sammenlign.', kind: "focus", age: "all", durationSec: 40, grouping: "class" },
  { id: "siddende-løb", title: 'Siddende løb', body: 'Løb med fødderne under bordet 20 sek. Stop. Mærk pulsen.', kind: "movement", age: "all", durationSec: 30, grouping: "class" },
  { id: "hviske-tak", title: 'Hviske-tak', body: 'Hvisk “tak for sidst” til naboen. Naboen hvisker tilbage.', kind: "sound", age: "all", durationSec: 30, grouping: "class" },
  { id: "kort-kort-kort", title: 'Kort-kort-kort', body: 'Skriv tre stikord fra timen indtil nu. Luk hæftet.', kind: "focus", age: "udskoling", durationSec: 40, grouping: "class" },
  { id: "blæse-fjer", title: 'Blæs en fjer', body: 'Forestil jer en fjer. Hold den i luften med korte pust. 20 sek.', kind: "calm", age: "indskoling", durationSec: 40, grouping: "class" },
  { id: "skulder-ned", title: 'Skuldre ned', body: 'Op til ørerne, ned. Fem gange. Sidste gang bliver nede.', kind: "movement", age: "all", durationSec: 30, grouping: "class" },
  { id: "navn-betydning", title: 'Navn-betydning', body: 'Fortæl, hvis du vil, hvad dit navn betyder, eller hvor det kommer fra. 30 sek.', kind: "focus", age: "mellemtrin", durationSec: 70, grouping: "pair" },
  { id: "tegn-pil", title: 'Tegn pilen', body: 'Tegn en pil den vej, I skal efter pausen: opgave, ude, eller hjem.', kind: "calm", age: "all", durationSec: 30, grouping: "class" },
  { id: "klap-navn-stav", title: 'Klap-navn-stav', body: 'Klap fornavnet. Naboen klapper sit. Gå rækken rundt.', kind: "sound", age: "indskoling", durationSec: 50, grouping: "class" },
  { id: "fod-cirkel", title: 'Fodcirkel', body: 'Ankelcirkler 8 hver vej, begge fødder. Sko på.', kind: "movement", age: "udskoling", durationSec: 40, grouping: "class" },
  { id: "stilhed-hånd", title: 'Stilhed-hånd', body: 'Læreren løfter en hånd. Klassen følger. Når alle hænder er oppe, sænkes de sammen.', kind: "calm", age: "all", durationSec: 30, grouping: "class" },
  { id: "mikro-mål-par", title: 'Mikro-mål', body: 'Sig højt ét lille mål for de næste ti minutter. Makkeren gentager det.', kind: "focus", age: "udskoling", durationSec: 60, grouping: "pair" },
  { id: "bord-ren", title: 'Bord-ren', body: 'Ryd tre ting på bordet. Tre ting tilbage. Klar flade.', kind: "movement", age: "all", durationSec: 40, grouping: "class" },
  { id: "øjen-vandring-farve", title: 'Farvevandring', body: 'Find noget rødt, noget blåt, noget grønt. Peg tyst.', kind: "calm", age: "all", durationSec: 40, grouping: "class" },
  { id: "ånd-ud-lang", title: 'Lang udånding', body: 'Ind på 3, ud på 6. Fire gange. Skuldre stille.', kind: "calm", age: "all", durationSec: 40, grouping: "class" },
  { id: "bogstav-krop", title: 'Bogstav-krop', body: 'Lav bogstavet O med arme. Så Y. Så T. Hold tre sekunder.', kind: "movement", age: "indskoling", durationSec: 50, grouping: "class" },
];

export function wheelSample(list: BrainBreak[], size = 12, seed = 1): BrainBreak[] {
  if (list.length <= size) return list.slice();
  const copy = list.slice();
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  for (let i = copy.length - 1; i > 0; i--) {
    s = (s * 16807) % 2147483647;
    const j = s % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, size);
}

export function filterBreaks(list: BrainBreak[], f: { kind?: string; age?: string; maxSec?: number; traditional?: boolean; query?: string }): BrainBreak[] {
  return list.filter((b) => {
    if (f.kind && f.kind !== 'all' && b.kind !== f.kind) return false;
    if (f.age && f.age !== 'all' && b.age !== 'all' && b.age !== f.age) return false;
    if (f.maxSec && b.durationSec > f.maxSec) return false;
    if (f.traditional && !b.traditional) return false;
    if (f.query) {
      const q = f.query.toLowerCase();
      if (!b.title.toLowerCase().includes(q) && !b.body.toLowerCase().includes(q)) return false;
    }
    return true;
  });
}