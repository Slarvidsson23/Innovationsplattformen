// Korta kurser på plattformen. Varje lektion tar 3–6 minuter och slutar med en fråga eller något att göra.
// Innehållet bygger på metodkorten och processen, så att kurserna och arbetet hänger ihop.

export interface Lesson {
  id: string;
  title: string;
  minutes: number;
  text: string[];
  keyPoints: string[];
  reflect?: string;
  quiz?: { q: string; options: string[]; correct: number; explain: string };
  doIt?: { text: string; to: string; label: string };
}

export interface Course {
  id: string;
  title: string;
  short: string;
  minutes: number;
  for: string;
  level: 'Grund' | 'Fördjupning';
  methods: string[];
  lessons: Lesson[];
}

export const COURSES: Course[] = [
  {
    id: 'grunderna', title: 'Från behov till förändring', short: 'Hur tjänsten fungerar, vad ni kan få för stöd och hur ni kommer igång.', minutes: 18, for: 'Alla medarbetare och chefer', level: 'Grund', methods: ['intervju', 'test'],
    lessons: [
      { id: 'g1', title: 'Börja med problemet, inte lösningen', minutes: 4,
        text: ['Många behov kommer in som en lösning: vi behöver en app, ett system eller en ny tjänst. Det är naturligt, men det låser arbetet tidigt.', 'Behovsguiden ställer sex frågor om vem som har problemet, vad som händer i dag och vad ni redan har prövat. Det går bra att svara Det vet vi inte ännu.', 'När problemet är beskrivet ser fler vägar framåt. Ibland räcker en ändrad rutin.'],
        keyPoints: ['Beskriv vem som berörs och i vilken situation.', 'Skilj på det ni sett och det ni tror.', 'Det vet vi inte ännu är ett bra svar.'],
        quiz: { q: 'Vilken beskrivning är bäst att börja med?', options: ['Vi behöver ett nytt bokningssystem.', 'Föreningar ringer flera gånger innan de får besked om en lokal.', 'Bokningen är dålig.'], correct: 1, explain: 'Den beskriver vem som berörs och vad som händer, utan att låsa lösningen.' },
        doIt: { text: 'Prova behovsguiden med ett problem du känner till.', to: '/guide?ny=1', label: 'Öppna behovsguiden' } },
      { id: 'g2', title: 'Besked inom sju dagar', minutes: 4,
        text: ['När ni skickar in ett behov får ni ett besked inom sju dagar. Beskedet säger vilken stödform ni får och vem som äger nästa steg.', 'Stödformerna går från ett kort samtal till ett längre uppdrag: vägledning, vägvisning, överlämning, kort utforskning, tidsatt coachning och strategiskt uppdrag. Ibland blir beskedet paus med villkor eller inget fortsatt stöd.', 'Ett besked är alltid ett nästa steg med en ägare, aldrig en kö utan slut.'],
        keyPoints: ['Besked inom sju dagar.', 'Stödformen avgör vem som äger nästa steg.', 'Paus har alltid ett villkor och en ägare.'],
        quiz: { q: 'Vad skiljer vägvisning från överlämning?', options: ['Inget', 'Vid överlämning introducerar stödsamordnaren er och bevakar tills mottagaren bekräftat', 'Vägvisning tar längre tid'], correct: 1, explain: 'Vid vägvisning tar ni kontakten själva. Vid överlämning finns en namngiven mottagare som bekräftar.' },
        doIt: { text: 'Läs om alla stödformer.', to: '/stodformer', label: 'Stödformer och begrepp' } },
      { id: 'g3', title: 'Vem gör vad', minutes: 4,
        text: ['Verksamheten äger sitt problem, sitt förändringsarbete och sin nytta. Helhetsägaren, ofta en chef, beslutar. Den lokala arbetsledaren leder arbetet i vardagen.', 'Stödsamordnaren håller ihop stödet och äger överlämningarna till andra funktioner, men aldrig sakfrågan.', 'Den som får en överlämnad fråga ser bara sin fråga, inte hela behovet.'],
        keyPoints: ['Verksamheten äger problemet och nyttan.', 'Stödsamordnaren äger överlämningen, inte sakfrågan.', 'Mottagare ser bara sin fråga.'],
        reflect: 'Vem skulle vara helhetsägare och lokal arbetsledare för ett problem i din verksamhet?' },
      { id: 'g4', title: 'Små steg som går att följa', minutes: 6,
        text: ['Arbetet går i sju steg: beskriv, få besked, förstå problemet, pröva i liten skala, besluta och lära, införa och sprida.', 'I varje steg är det tydligt vem som leder. Verktyget visar under Idag vad som väntar på dig, och påminner när ett datum passerat.', 'Målet med stödet är att verksamheten ska kunna göra mer själv nästa gång.'],
        keyPoints: ['Sju steg från behov till spridning.', 'Idag visar vad som väntar på dig.', 'Målet är att kunna göra mer själv.'],
        doIt: { text: 'Se hela processen.', to: '/process', label: 'Processkartan' } },
    ],
  },
  {
    id: 'forsta', title: 'Förstå problemet innan lösningen', short: 'Intervjua, observera och fråga varför. Formulera problemet så att rätt test väljs.', minutes: 26, for: 'Den som leder ett behov', level: 'Grund', methods: ['intervju', 'observation', 'femvarfor', 'anvandarresa'],
    lessons: [
      { id: 'f1', title: 'Fråga om senaste gången', minutes: 6,
        text: ['Människor minns en konkret händelse bättre än de kan beskriva hur något brukar vara. Fråga därför: Berätta om senaste gången det här hände.', 'Följ upp det konkreta: Vad försökte du få gjort? Vad kunde du se? Vem behövde du fråga? Vad gjorde du sedan?', 'Prata med tre till fem personer, och med minst en som valde en annan väg eller gav upp.'],
        keyPoints: ['Konkreta händelser, inte åsikter.', 'Ta med den som valde en annan väg.', 'Skriv citat, inte sammanfattningar.'],
        quiz: { q: 'Vilken fråga ger mest användbara svar?', options: ['Vad tycker du om vår information?', 'Berätta om senaste gången det här hände.', 'Skulle du använda en app?'], correct: 1, explain: 'Frågan om en konkret händelse ger detaljer som går att pröva.' },
        doIt: { text: 'Läs metodkortet och ta med intervjuguiden.', to: '/metod/intervju', label: 'Intervjua dem som berörs' } },
      { id: 'f2', title: 'Se arbetet där det händer', minutes: 5,
        text: ['Det människor gör skiljer sig ofta från det de säger att de gör. En timmes observation kan visa genvägar som ingen nämnt.', 'Lappar, egna listor och samtal till kollegor visar var systemet eller rutinen inte räcker.', 'Be om lov, förklara syftet och skriv inga personuppgifter.'],
        keyPoints: ['Observera en vanlig dag, inte en lugn.', 'Genvägar visar var det brister.', 'Fråga efteråt varför.'],
        doIt: { text: 'Läs metodkortet.', to: '/metod/observation', label: 'Observera där det händer' } },
      { id: 'f3', title: 'Fem varför och användarresan', minutes: 6,
        text: ['Den första förklaringen är ofta ett symptom. Fråga varför tills svaret pekar på något ni kan ändra, aldrig på en person.', 'En användarresa visar förloppet från den berördas håll. Glappen ligger ofta mellan två funktioner.', 'Båda metoderna fungerar bäst med det ni har sett i intervjuer och observationer.'],
        keyPoints: ['Stanna vid en orsak ni kan ändra.', 'Rita resan från personens håll.', 'Glappen ligger ofta mellan funktioner.'],
        doIt: { text: 'Prova verktyget Fem varför.', to: '/verktyg/femvarfor', label: 'Öppna Fem varför' } },
      { id: 'f4', title: 'De fem frågorna före första test', minutes: 5,
        text: ['Innan ni bestämmer ett test hjälper fem frågor teamet att inte enas för tidigt: vem berörs, vad har vi sett, vilka andra förklaringar finns, vems erfarenhet saknas och vilket litet test hjälper nästa beslut.', 'Frågorna är stöd för omdömet, inget krav. Skriv vem som beslutar om testet.', 'Fortsätt utforska om svaret kan ändra vilken grupp ni behöver nå. Gå vidare till ett test när osäkerheten bäst undersöks genom att pröva.'],
        keyPoints: ['Frågorna är stöd, ingen grind.', 'Skriv vem som beslutar.', 'Test när prövning ger mest kunskap.'],
        reflect: 'Vilken av de fem frågorna är svårast att svara på i ett av dina behov?' },
      { id: 'f5', title: 'Lämna över det ni vet och inte vet', minutes: 4,
        text: ['När ett behov lämnas över behöver nästa del fyra saker: vad ni har sett, hur ni tolkar det, vad ni ännu inte vet och vad ni föreslår att undersöka.', 'Den första formuleringen sparas. Skillnaden mot den senaste visar vad utforskningen tillförde.'],
        keyPoints: ['Fyra fält vid överlämning.', 'Den första versionen sparas.'],
        quiz: { q: 'Varför sparas den första versionen?', options: ['För arkivet', 'För att skillnaden visar vad utforskningen tillförde', 'För att den är bäst'], correct: 1, explain: 'Skillnaden mellan versionerna visar lärandet.' } },
    ],
  },
  {
    id: 'testa', title: 'Små tester som ger svar', short: 'Förutsägelse, mått och kördiagram. Besluta om att fortsätta, justera, avsluta eller införa.', minutes: 24, for: 'Den som leder ett test', level: 'Grund', methods: ['test', 'premortem', 'styrdiagram', 'prototyp', 'prioritering'],
    lessons: [
      { id: 't1', title: 'Det minsta testet som ger svar', minutes: 5,
        text: ['Ett litet test prövar en förändring på en enhet, en tid eller en grupp. Hellre ett litet test som blir av än ett stort som skjuts upp.', 'Välj bland idéerna med verktyget Prioritering: börja med stor nytta och liten insats.'],
        keyPoints: ['En förändring i taget.', 'Liten skala först.'],
        doIt: { text: 'Prioritera era idéer.', to: '/verktyg/prioritering', label: 'Öppna Prioritering' } },
      { id: 't2', title: 'Skriv förutsägelsen innan', minutes: 5,
        text: ['Skriv vad ni tror ska hända, och hur mycket, innan testet börjar. Verktyget låser förutsägelsen när testet startar.', 'Utan förutsägelse är det lätt att i efterhand tycka att resultatet var väntat.', 'Gör gärna en förhandsobduktion: föreställ er att testet misslyckats och skriv varför.'],
        keyPoints: ['Förutsägelse före start.', 'Förhandsobduktion hittar risker.'],
        quiz: { q: 'När skriver ni förutsägelsen?', options: ['När resultatet är klart', 'Innan testet startar', 'Det behövs ingen'], correct: 1, explain: 'Bara en förutsägelse före start kan överraska er.' } },
      { id: 't3', title: 'Mät över tid', minutes: 7,
        text: ['Välj ett mått som går att räkna varje vecka utan extra arbete. Ta fram minst fem punkter före testet som baslinje.', 'Läs mönster, inte enstaka punkter. Sex punkter i rad på samma sida om mittlinjen är en signal.', 'Byt inte sätt att räkna mitt i testet.'],
        keyPoints: ['Baslinje med minst fem punkter.', 'Mönster, inte enstaka punkter.'],
        doIt: { text: 'Läs metodkortet.', to: '/metod/styrdiagram', label: 'Följ data över tid' } },
      { id: 't4', title: 'Besluta och lära', minutes: 7,
        text: ['När testet är klart beslutar ni: fortsätt, justera, avsluta eller gå vidare mot införande. Ett test som gav ett tydligt nej har också lyckats.', 'Skriv en kort återblick: vad trodde vi, vad såg vi, vad ändrades och vad gör vi härnäst.', 'Fråga om ni bara ska justera arbetssättet, eller ompröva antagandet bakom det.'],
        keyPoints: ['Fyra möjliga beslut.', 'Ett tydligt nej är också ett resultat.', 'Återblicken tar tio minuter.'],
        reflect: 'Vilket antagande i ditt arbete skulle du vilja pröva först?' },
    ],
  },
  {
    id: 'chef', title: 'Leda förändring som chef', short: 'Skapa trygghet, besluta på rätt underlag och sprida det som fungerar.', minutes: 20, for: 'Enhetschefer, avdelningschefer och verksamhetschefer', level: 'Fördjupning', methods: ['trygghet', 'oversikt', 'nytta', 'spridning', 'forandringsteori'],
    lessons: [
      { id: 'c1', title: 'Trygghet att säga emot', minutes: 5,
        text: ['Team lär sig mer när det är tryggt att säga att något inte fungerar. Ledarens eget beteende visar om det är tryggt.', 'Börja med något du själv haft fel om. Be om motexempel. Tacka för invändningar och visa vad de ändrade.'],
        keyPoints: ['Börja med dig själv.', 'Be om motexempel.', 'Visa vad invändningar ändrade.'],
        doIt: { text: 'Läs metodkortet.', to: '/metod/trygghet', label: 'Skapa trygghet att säga emot' } },
      { id: 'c2', title: 'Vägvalet för införande', minutes: 6,
        text: ['Ett lyckat test räcker inte alltid för att införa. Vägvalet ställer frågor om nytta, kunskapsläge, finansiering, förvaltning och specialistbesked.', 'Gäller det en enhet räcker fyra frågor. Berörs fler enheter beslutar ledningen.', 'Bestäm vem som förvaltar arbetssättet efteråt.'],
        keyPoints: ['Fem frågor före införande.', 'Rätt nivå beslutar.', 'Förvaltningen bestäms i förväg.'] },
      { id: 'c3', title: 'Avsluta stödet med tre frågor', minutes: 4,
        text: ['När coachningen tar slut svarar chefen på tre frågor: Vad leder ni själva nu? Vem tar nästa steg? När behöver ni återkomma?', 'Förmågorna följs upp med vad som visar dem, inte med betyg.'],
        keyPoints: ['Tre frågor vid avslut.', 'Förmågor visas i arbete.'],
        quiz: { q: 'Hur följs förmågorna upp?', options: ['Med betyg 1–5', 'Med konkret arbete som visar att verksamheten kan', 'Med en enkät'], correct: 1, explain: 'Det som räknas är vad verksamheten faktiskt gjort.' } },
      { id: 'c4', title: 'Sprid frågan, inte bara lösningen', minutes: 5,
        text: ['Det som fungerar på en enhet fungerar inte automatiskt på nästa. Beskriv vad som måste vara likadant och vad som får anpassas.', 'Låt nästa enhet göra ett eget litet test. Publicera fallet när det är verifierat.'],
        keyPoints: ['Kärna och anpassning.', 'Nästa enhet testar själv.'],
        doIt: { text: 'Läs metodkortet.', to: '/metod/spridning', label: 'Planera spridningen' } },
    ],
  },
  {
    id: 'samordna', title: 'Samordna stödet', short: 'För innovationsenheten: besked, överlämningar, påminnelser, kapacitet och avslut.', minutes: 22, for: 'Mottagning och stödsamordnare', level: 'Fördjupning', methods: ['beslutsanteckning', 'intressentkarta'],
    lessons: [
      { id: 's1', title: 'Gemensam bedömning före besked', minutes: 6,
        text: ['Nya behov bedöms med sex kriterier: strategisk relevans, nytta och jämlikhet, osäkerhet att undersöka, lokalt ägarskap, lärande för fler samt insats och risk.', 'Omdömena räknas aldrig ihop till en poäng. Flera i teamet kan bedöma, och den egna bedömningen sparas innan man ser kollegornas.', 'Under Samordning, Står på tur, ser ni i vilken ordning beskeden ska lämnas.'],
        keyPoints: ['Sex kriterier, ingen poäng.', 'Besked inom sju dagar.', 'Ta eller fördela i kön.'],
        doIt: { text: 'Se kön.', to: '/samordning/tur', label: 'Står på tur' } },
      { id: 's2', title: 'Äga överlämningen, inte sakfrågan', minutes: 5,
        text: ['Stödsamordnaren ansvarar för att en fråga blir mottagen: en namngiven mottagare, en konkret fråga, önskat besked och ett datum.', 'Mottagaren kan bekräfta, säga inte nu med ett datum, säga inte vi med ett förslag eller lämna till en kollega.', 'Skicka gärna med de fyra fälten, så att mottagaren får bakgrunden utan att se hela behovet.'],
        keyPoints: ['Konkret fråga och datum.', 'Inte nu är ett ärligt svar.', 'Skicka med de fyra fälten.'] },
      { id: 's3', title: 'Påminna och lyfta', minutes: 5,
        text: ['Verktyget påminner automatiskt en gång när ett datum passerat. Under Påminnelser ser ni allt som passerat sitt datum, per person.', 'Efter två påminnelser utan svar kan ni lyfta frågan till närmaste chef. Det handlar om kapacitet, inte om vem som är långsam.'],
        keyPoints: ['Påminn med vänlig ton.', 'Lyft efter två påminnelser.', 'Kapacitet, inte skuld.'],
        quiz: { q: 'När lyfter ni en fråga till närmaste chef?', options: ['Direkt när datumet passerat', 'Efter två påminnelser utan svar', 'Aldrig'], correct: 1, explain: 'Först påminnelser. Lyft när de inte hjälper.' } },
      { id: 's4', title: 'Kapacitet och avslut', minutes: 6,
        text: ['Stödet har ett tak för hur många fördjupade uppdrag som pågår samtidigt. När taket är nått blir beskedet vägledning, vägvisning eller paus.', 'Varje uppdrag har en reserv som kan hjälpa den huvudansvariga.', 'Avslutet sker på avtalat datum, med chefens tre frågor.'],
        keyPoints: ['Respektera taket.', 'Reserv för varje uppdrag.', 'Avsluta i tid.'],
        doIt: { text: 'Se kapaciteten.', to: '/samordning/kapacitet', label: 'Kapacitet' } },
    ],
  },
  {
    id: 'framsyn', title: 'Framsyn för idékoordinatorer', short: 'Fånga signaler, pröva scenarier och koppla dem till ledningens frågor.', minutes: 15, for: 'Idékraft-ambassadörer och alla som spanar', level: 'Grund', methods: ['omvarld', 'scenarier'],
    lessons: [
      { id: 'fs1', title: 'En signal är inte en slutsats', minutes: 5,
        text: ['En signal är en observation om något som förändras, med källa och det som är osäkert. Den blir användbar när den ändrar en fråga eller ett beslut i en verksamhet.', 'Skriv alltid vad som är osäkert och vad som talar emot.'],
        keyPoints: ['Källa och osäkerhet.', 'Koppla till en fråga.'],
        doIt: { text: 'Se signalerna.', to: '/framsyn/signaler', label: 'Signalkort' } },
      { id: 'fs2', title: 'Ledningens utmaningsfrågor', minutes: 4,
        text: ['Ledningen ställer frågor som framsynen ska hjälpa till att besvara. Koppla signaler och scenarier till dem.', 'Då ser ledningen vad som kommer fram, och vad som behöver beslut.'],
        keyPoints: ['Utgå från frågor som ledningen känner igen.'] },
      { id: 'fs3', title: 'Pröva flera framtider', minutes: 6,
        text: ['Ett scenario prövar minst två möjliga framtider bredvid varandra. Fråga vilka grupper som förlorar något i varje scenario.', 'Välj sedan ett nästa steg: formulera ett behov, bevaka, testa eller lyft till beslut.'],
        keyPoints: ['Minst två varianter.', 'Vilka grupper berörs?', 'Alltid ett nästa steg.'],
        quiz: { q: 'Vad är syftet med flera scenarier?', options: ['Att gissa rätt framtid', 'Att hitta beslut som håller i flera möjliga framtider', 'Att visa det värsta'], correct: 1, explain: 'Scenarier testar beslut, de förutsäger inte.' } },
    ],
  },
  {
    id: 'handlingar', title: 'Personuppgifter och allmänna handlingar', short: 'Vad du får skriva, vad som blir allmän handling och hur ett utlämnande går till.', minutes: 12, for: 'Alla som skriver i verktyget', level: 'Grund', methods: [],
    lessons: [
      { id: 'h1', title: 'Skriv om situationer, inte om personer', minutes: 4,
        text: ['Verktyget är inte godkänt för patient- eller personuppgifter. Beskriv situationer och grupper, aldrig enskilda personer.', 'Guiden varnar om texten ser ut att innehålla ett personnummer och stoppar då inskicket.'],
        keyPoints: ['Inga personuppgifter.', 'Grupper och situationer går bra.'],
        quiz: { q: 'Vilken text går bra att skriva?', options: ['Anna Svensson, 19650101-1234, missade sitt besök', 'Patienter som kallas till återbesök missar ofta tiden', 'Patienten i rum 4 klagade'], correct: 1, explain: 'Beskriv gruppen och situationen, inte enskilda.' } },
      { id: 'h2', title: 'När blir något en allmän handling?', minutes: 4,
        text: ['Ett inskickat behov registreras i diariet och kan begäras ut. Besked, avslut och verifierat fall registreras i samma ärende.', 'Utkast som inte skickats in är dina egna och syns inte för andra.'],
        keyPoints: ['Inskickat behov diarieförs.', 'Utkast är privata.'] },
      { id: 'h3', title: 'Så går ett utlämnande till', minutes: 4,
        text: ['När någon begär ut ett behov prövar registrator eller arkivarie sekretessen för varje uppgift. Uppgifter kan tas bort med skäl.', 'Utlämnandet loggas med diarienummer. Ett beslut att inte lämna ut fattas av myndigheten enligt regionens rutin.'],
        keyPoints: ['Sekretessprövning per uppgift.', 'Varje utlämnande loggas.'] },
    ],
  },
];

export const courseById = (id: string) => COURSES.find((c) => c.id === id);
