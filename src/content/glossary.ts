// Stödformerna och de begrepp som används i verktyget. Samma text används på sidan Stödformer och begrepp
// och i förklaringarna som visas när man håller muspekaren över, eller tabbar till, ett ord.

import type { BeskedType } from '../domain/types';

export interface SupportForm {
  type: BeskedType;
  label: string;
  short: string;
  when: string;
  gets: string;
  owner: string;
  time: string;
  example: string;
  notThis: string;
  icon: 'book' | 'arrow' | 'link' | 'search' | 'users' | 'hub' | 'clock' | 'x';
}

export const SUPPORT_FORMS: SupportForm[] = [
  { type: 'vagledning', label: 'Vägledning', icon: 'book',
    short: 'Ni driver frågan själva. Ni får ett kort samtal, ett förslag på nästa steg och vid behov en mall.',
    when: 'Frågan är tydlig nog för att verksamheten kan ta nästa steg själv.',
    gets: 'Ett samtal på 30–60 minuter, ett konkret nästa steg och en metod eller ett exempel att utgå från.',
    owner: 'Verksamheten', time: 'Ett samtal inom en vecka',
    example: 'Kulturutvecklingen vill veta varför ansökningar blir ofullständiga. De får metodkortet Intervjua dem som berörs och börjar med tre samtal.',
    notThis: 'Ingen följer upp åt er. Ni hör av er igen om ni behöver mer.' },
  { type: 'vagvisning', label: 'Vägvisning', icon: 'arrow',
    short: 'En annan funktion äger frågan. Ni får veta vem ni ska kontakta, och tar kontakten själva.',
    when: 'Det finns redan en funktion som äger frågan, och ni kan ta kontakt utan introduktion.',
    gets: 'En kontaktväg, en kort förklaring av vad funktionen kan hjälpa med och hur ni formulerar frågan.',
    owner: 'Verksamheten', time: 'Besked inom en vecka',
    example: 'En vårdcentral undrar om telefonsystemet kan ringa upp. De får kontaktvägen till IT-centrums telefonförvaltning.',
    notThis: 'Ingen bevakar att ni får svar. Det är skillnaden mot en överlämning.' },
  { type: 'overlamning', label: 'Överlämning', icon: 'link',
    short: 'Samordnaren introducerar er för en namngiven mottagare med en konkret fråga, och bevakar tills mottagaren har bekräftat.',
    when: 'En annan funktion äger frågan, och den behöver en introduktion för att bli tagen.',
    gets: 'En fråga ställd till en namngiven person med önskat besked och svarsdatum. Mottagaren bekräftar, svarar eller säger inte nu eller inte vi.',
    owner: 'Samordnaren äger överlämningen tills mottagaren bekräftat. Sakfrågan ägs av mottagaren.', time: 'Svar enligt överenskommet datum',
    example: 'Hjärtmottagningen behöver veta om provsvar får visas före besöket. Frågan lämnas över till en jurist som bekräftar och svarar inom tre veckor.',
    notThis: 'Samordnaren tar inte över sakfrågan, bara ansvaret för att frågan blir mottagen.' },
  { type: 'utforskning', label: 'Kort utforskning', icon: 'search',
    short: 'Ett eller två behovssamtal för att avgränsa ett viktigt men otydligt problem.',
    when: 'Problemet verkar viktigt men det är oklart för vem, när eller varför.',
    gets: 'En samordnare leder ett eller två samtal. Ni får en avgränsad problemformulering och ett förslag på nästa steg.',
    owner: 'Samordnaren', time: 'Två till fyra veckor',
    example: 'Flera enheter säger att introduktionen av nya medarbetare brister. Utforskningen visar att det handlar om behörigheter första dagen.',
    notThis: 'Ingen lösning tas fram. Målet är att veta vad som är problemet.' },
  { type: 'coachning', label: 'Tidsatt coachning', icon: 'users',
    short: 'Under en avtalad period hjälper stödet er att förstå behovet och genomföra ett första test. Ni övar på förmågor ni sedan kan själva.',
    when: 'Målet är avgränsat, verksamheten har en lokal ledare med tid och vill lära sig arbeta så här.',
    gets: 'En uppdragsöverenskommelse med mål, tid från båda håll, förmågor att öva på och ett slutdatum.',
    owner: 'Verksamhetens arbetsledare. Stödet coachar.', time: 'Oftast 6–12 veckor',
    example: 'Hjärtmottagningen testar en ny kallelse i fyra veckor. Sjuksköterskan leder testet, innovationsrådgivaren coachar en timme i veckan.',
    notThis: 'Stödet gör inte arbetet åt er. Coachningen tar slut på avtalat datum.' },
  { type: 'strategiskt', label: 'Strategiskt uppdrag', icon: 'hub',
    short: 'Flera verksamheter delar ett viktigt problem. Stödet samordnar flera funktioner med mandat från ledningen.',
    when: 'Problemet går över förvaltningsgränser och kräver beslut på ledningsnivå.',
    gets: 'En ansvarig chef med mandat, samordning av flera funktioner och regelbunden avstämning med ledningen.',
    owner: 'En ansvarig chef med mandat från ledningen', time: 'Enligt uppdraget, ofta flera månader',
    example: 'Flera förvaltningar ser att invånare inte når fram vid störningar. Ett strategiskt uppdrag samlar trafik, vård och kommunikation.',
    notThis: 'Det startar inte utan ett beslut från ledningen.' },
  { type: 'paus', label: 'Paus med villkor', icon: 'clock',
    short: 'Behovet är relevant men förutsättningarna saknas just nu. En namngiven ägare tar upp frågan igen när villkoret är uppfyllt.',
    when: 'Något måste hända först, till exempel en upphandling, ett nytt system eller bemanning.',
    gets: 'Ett villkor eller datum och en person som ansvarar för att väcka frågan igen.',
    owner: 'En namngiven ägare', time: 'Till villkoret eller datumet',
    example: 'Hjälpmedelsfrågan pausas tills det nya leverantörsavtalet är klart i mars. Enhetschefen tar upp den igen då.',
    notThis: 'En paus är inte ett nej. Frågan glöms inte bort: verktyget påminner på datumet.' },
  { type: 'inget_stod', label: 'Inget fortsatt stöd', icon: 'x',
    short: 'Stödet kan inte bidra i frågan. Ni får ett skäl och, om det finns, ett realistiskt nästa steg.',
    when: 'Frågan ligger utanför uppdraget, eller någon annan redan driver den.',
    gets: 'Ett tydligt skäl och ett förslag på vad ni kan göra i stället.',
    owner: 'Verksamheten', time: 'Besked inom en vecka',
    example: 'En fråga om löneavtal ligger utanför stödets uppdrag. Verksamheten hänvisas till HR-avdelningen.',
    notThis: 'Det är inget omdöme om att frågan är oviktig.' },
];

export const formOf = (t: BeskedType) => SUPPORT_FORMS.find((f) => f.type === t)!;

export interface Term { id: string; term: string; short: string; group: 'Stöd' | 'Roller' | 'Arbetet' | 'Överlämning' | 'Framsyn' | 'Handlingar' }

export const TERMS: Term[] = [
  ...SUPPORT_FORMS.map((f) => ({ id: f.type, term: f.label, short: f.short, group: 'Stöd' as const })),
  { id: 'besked', term: 'Besked', short: 'Mottagningens svar på ett inskickat behov: vilken stödform ni får och vem som äger nästa steg. Lämnas inom sju dagar.', group: 'Stöd' },
  { id: 'mottagning', term: 'Mottagning', short: 'Stödteamets gemensamma ingång. Den bedömer nya behov och lämnar besked.', group: 'Roller' },
  { id: 'helhetsagare', term: 'Ansvarig chef', short: 'Den i verksamheten som äger problemet och nyttan. Beslutar om test och införande. I styrdokumenten kallas rollen helhetsägare.', group: 'Roller' },
  { id: 'lokal', term: 'Arbetsledare', short: 'Den som leder arbetet i vardagen, till exempel ett test. Övar på förmågor under coachningen. I styrdokumenten: lokal arbetsledare.', group: 'Roller' },
  { id: 'samordnare', term: 'Samordnare', short: 'Din kontakt på innovationsenheten. Håller ihop stödet och äger överlämningarna, men aldrig sakfrågan. I styrdokumenten: stödsamordnare.', group: 'Roller' },
  { id: 'bidrag', term: 'Medhjälpare', short: 'Någon som hjälper till i ett behov och ser hela behovskortet. I styrdokumenten: bidragsgivare.', group: 'Roller' },
  { id: 'mottagare', term: 'Mottagare', short: 'Den som fått en överlämnad fråga. Ser bara sin fråga, inte hela behovet.', group: 'Roller' },
  { id: 'redaktor', term: 'Redaktör', short: 'Ändrar metodkort, tips och stödkatalog i verktyget.', group: 'Roller' },
  { id: 'atagande', term: 'Åtagande', short: 'Något en namngiven person har lovat att göra till ett datum. Föreslagna åtaganden ger inget ansvar förrän personen bekräftat.', group: 'Arbetet' },
  { id: 'test', term: 'Litet test', short: 'En avgränsad förändring som prövas en kort tid med en förutsägelse som skrivs innan. Förutsägelsen låses när testet startar.', group: 'Arbetet' },
  { id: 'forutsagelse', term: 'Förutsägelse', short: 'Vad ni tror ska hända, skrivet innan testet börjar. Gör det möjligt att se om resultatet överraskade.', group: 'Arbetet' },
  { id: 'styrdiagram', term: 'Kördiagram', short: 'Mätpunkter över tid med en mittlinje. Visar om en förändring är mer än slumpmässig variation.', group: 'Arbetet' },
  { id: 'aterblick', term: 'Återblick', short: 'En kort anteckning efter ett beslut: vad vi trodde, vad vi såg, vad som ändrades och vad vi gör härnäst.', group: 'Arbetet' },
  { id: 'vagval', term: 'Vägvalet för införande', short: 'Frågor om nytta, kunskapsläge, finansiering, förvaltning och specialistbesked innan ett test blir vardag.', group: 'Arbetet' },
  { id: 'formaga', term: 'Förmåga', short: 'Något verksamheten ska kunna göra själv efter stödet. Följs upp med vad som visar det, inte med betyg.', group: 'Arbetet' },
  { id: 'femfragor', term: 'De fem frågorna', short: 'Stöd för omdömet före första test: vem berörs, vad har vi sett, andra förklaringar, vems erfarenhet saknas och vilket litet test hjälper beslutet.', group: 'Arbetet' },
  { id: 'fyrafalt', term: 'De fyra fälten', short: 'Vad vi har sett, hur vi tolkar det, vad vi inte vet och vad vi föreslår. Skickas med när ett behov lämnas över.', group: 'Arbetet' },
  { id: 'hinder', term: 'Hinder', short: 'Något som stoppar arbete i flera behov och som en ansvarig funktion behöver lösa.', group: 'Arbetet' },
  { id: 'tak', term: 'Tak', short: 'Hur många fördjupade uppdrag stödet tar samtidigt. När taket är nått blir beskedet vägledning, vägvisning eller paus.', group: 'Arbetet' },
  { id: 'skickad', term: 'Skickad', short: 'Frågan väntar på att mottagaren bekräftar den.', group: 'Överlämning' },
  { id: 'bekraftad', term: 'Bekräftad', short: 'Mottagaren har tagit ansvar för att svara till ett datum.', group: 'Överlämning' },
  { id: 'inte_nu', term: 'Inte nu', short: 'Mottagaren kan inte ta frågan nu, men säger när den tidigast kan prövas igen. Ett ärligt svar, inte ett nej.', group: 'Överlämning' },
  { id: 'inte_vi', term: 'Inte vi', short: 'Mottagaren äger inte frågan och föreslår en annan väg.', group: 'Överlämning' },
  { id: 'tillbakalamnad', term: 'Tillbakalämnad', short: 'Samordnaren har lämnat tillbaka frågan till den ansvariga chefen, som väljer hur ni går vidare.', group: 'Överlämning' },
  { id: 'paminnelse', term: 'Påminnelse', short: 'Verktyget påminner en gång när ett datum passerat. Efter två påminnelser utan svar kan stödteamet lyfta frågan.', group: 'Överlämning' },
  { id: 'lyfta', term: 'Lyfta en fråga', short: 'När påminnelser inte hjälper går frågan till närmaste chef eller den ansvariga chefen, som kan prioritera.', group: 'Överlämning' },
  { id: 'signal', term: 'Signal', short: 'En observation om något som förändras, med källa och det som är osäkert. Ett förslag att titta närmare, inte en slutsats.', group: 'Framsyn' },
  { id: 'utmaningsfraga', term: 'Utmaningsfråga', short: 'En fråga från ledningen som framsynen ska hjälpa till att besvara.', group: 'Framsyn' },
  { id: 'scenario', term: 'Scenario', short: 'Minst två möjliga framtider som prövas bredvid varandra innan ni formulerar ett behov.', group: 'Framsyn' },
  { id: 'diarienummer', term: 'Diarienummer', short: 'Sätts när behovet skickas in. Samma nummer följer besked, avslut och verifierat fall.', group: 'Handlingar' },
  { id: 'allman', term: 'Allmän handling', short: 'Ett inskickat behov kan begäras ut. Det prövas först mot sekretess, och uppgifter kan tas bort med skäl.', group: 'Handlingar' },
  { id: 'gallring', term: 'Gallring', short: 'Gamla utkast, notiser och loggrader tas bort enligt fastställda tider. Diarieförda handlingar gallras inte här.', group: 'Handlingar' },
];

export const termById = (id: string) => TERMS.find((t) => t.id === id);
