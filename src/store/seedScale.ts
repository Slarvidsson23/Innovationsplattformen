// Demonstration i skala: många behov, ärenden och aktiviteter, så att det går att se hur verktyget fungerar
// när inflödet är stort, när frågor väntar och när påminnelser behövs. Allt är påhittat.
// Generatorn är deterministisk: samma demonstration varje gång.

import { withWorkers } from '../domain/access';
import type { Assessment, ChallengeQuestion, Commitment, ContentEdit, ExternalSignal, Handover, Need, Obstacle, Person, Scenario, Test, TestPoint } from '../domain/types';
import { withOrg, type OrgChoice } from '../domain/org';
import type { Niva } from '../content/organisation';

type D = (n: number) => string;

/** Enkel slumpgenerator med fast frö (mulberry32). */
function rng(seed: number) {
  let a = seed >>> 0;
  const next = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return { next, int: (lo: number, hi: number) => lo + Math.floor(next() * (hi - lo + 1)), pick: <T,>(xs: readonly T[]): T => xs[Math.floor(next() * xs.length)], chance: (p: number) => next() < p };
}

const mk = (id: string, name: string, c: Omit<OrgChoice, 'name'>): Person => withOrg({ id, name, initials: '', title: '', unit: '' }, { ...c, name } as OrgChoice);

/* ---------------- Personer ---------------- */

const STAFF: [string, string, string, string, Niva, string?][] = [
  // id, namn, förvaltning, enhet, nivå, yrkestitel
  ['amir', 'Amir Karimi', 'akademiska', 'Akutmottagningen', 'enhetschef'],
  ['petra', 'Petra Lund', 'akademiska', 'Akutmottagningen', 'medarbetare', 'Sjuksköterska'],
  ['johan', 'Johan Berglund', 'akademiska', 'Barn- och ungdomssjukhuset', 'avdelningschef'],
  ['cecilia', 'Cecilia Norén', 'akademiska', 'Barn- och ungdomssjukhuset', 'medarbetare', 'Undersköterska'],
  ['magnus', 'Magnus Hed', 'akademiska', 'Röntgen', 'verksamhetschef'],
  ['yasmin', 'Yasmin Ali', 'akademiska', 'Röntgen', 'medarbetare', 'Röntgensjuksköterska'],
  ['annika', 'Annika Ström', 'lasarettet', 'Akutmottagning', 'enhetschef'],
  ['oskarl', 'Oskar Lindqvist', 'lasarettet', 'Vårdavdelningar och mottagningar', 'medarbetare', 'Sjuksköterska'],
  ['eva-l', 'Eva Lönn', 'lasarettet', 'Kvalitet och patientsäkerhet', 'medarbetare'],
  ['karl', 'Karl Wik', 'nara', 'Vårdcentralen Gränby', 'enhetschef'],
  ['mira', 'Mira Holm', 'nara', 'Vårdcentralen Gränby', 'medarbetare', 'Distriktssköterska'],
  ['ahmed', 'Ahmed Farah', 'nara', 'Ungdomsmottagningen', 'medarbetare', 'Kurator'],
  ['lotta', 'Lotta Ek', 'nara', 'Habilitering', 'avdelningschef'],
  ['nils', 'Nils Sandberg', 'nara', 'Habilitering', 'medarbetare', 'Arbetsterapeut'],
  ['ida', 'Ida Ljung', 'folktandvarden', 'Tandvårdskliniker', 'enhetschef'],
  ['elias', 'Elias Rask', 'folktandvarden', 'Digital mottagning', 'medarbetare', 'Tandhygienist'],
  ['hugo', 'Hugo Ahlström', 'trafik', 'Sjukresor', 'enhetschef'],
  ['saga', 'Saga Björk', 'trafik', 'Sjukresor', 'medarbetare', 'Handläggare'],
  ['rasmus', 'Rasmus Ny', 'trafik', 'Trafikplanering', 'medarbetare', 'Trafikplanerare'],
  ['maja', 'Maja Ohlsson', 'fastighet', 'Service till vården', 'avdelningschef'],
  ['leo', 'Leo Engström', 'fastighet', 'Service till vården', 'medarbetare', 'Servicevärd'],
  ['frida', 'Frida Sjöberg', 'fastighet', 'Teknik', 'medarbetare', 'Drifttekniker'],
  ['alva', 'Alva Nyberg', 'kultur', 'Kulturutveckling', 'enhetschef'],
  ['viktor', 'Viktor Hall', 'kultur', 'Region Uppsala folkhögskola', 'medarbetare', 'Lärare'],
  ['sofie', 'Sofie Dahl', 'ledningskontoret', 'HR-avdelningen', 'medarbetare', 'Lönespecialist'],
  ['jens', 'Jens Moberg', 'ledningskontoret', 'Avdelningen för ekonomi och styrning', 'enhetschef'],
  // Ledning
  ['ulla', 'Ulla Granström', 'akademiska', 'Sjukhusledningen', 'direktor'],
  ['peder', 'Peder Fors', 'nara', 'Förvaltningsledningen', 'direktor'],
  ['gunilla', 'Gunilla Wester', 'politik', 'Vårdstyrelsen', 'politiker'],
];

const SUPPORT: [string, string, string, string, string][] = [
  // id, namn, förvaltning, enhet, stödroll
  ['jenny', 'Jenny Falk', 'ledningskontoret', 'Forsknings- och innovationsavdelningen', 'innovationsradgivare'],
  ['tomas', 'Tomas Bergh', 'ledningskontoret', 'Forsknings- och innovationsavdelningen', 'innovationsradgivare'],
  ['robin', 'Robin Kask', 'ledningskontoret', 'IT-centrum', 'it'],
  ['lena', 'Lena Wahl', 'ledningskontoret', 'Juridiska enheten', 'jurist'],
  ['marcus', 'Marcus Öhrn', 'ledningskontoret', 'Avdelningen för ekonomi och styrning', 'inkopare'],
  ['tilda', 'Tilda Rosén', 'ledningskontoret', 'Kommunikationsavdelningen', 'kommunikator'],
  ['olivia', 'Olivia Sten', 'lasarettet', 'Kvalitet och patientsäkerhet', 'kvalitetsutvecklare'],
  ['adam', 'Adam Krantz', 'nara', 'Förvaltningsstaben', 'verksamhetsutvecklare'],
  ['nadia', 'Nadia Haddad', 'trafik', 'Förvaltningsstaben', 'verksamhetsutvecklare'],
  ['kristoffer', 'Kristoffer Alm', 'ledningskontoret', 'Digitaliseringsavdelningen', 'digitalisering'],
];

export const scalePeople: Person[] = [
  ...STAFF.map(([id, name, f, enhet, level, jobTitle]) => mk(id, name, { forvaltningId: f, enhet, level, jobTitle })),
  ...SUPPORT.map(([id, name, f, enhet, roll]) => mk(id, name, { forvaltningId: f, enhet, level: 'medarbetare', stodrollId: roll })),
];

/* ---------------- Behov ---------------- */

interface Tpl { f: string; enhet: string; title: string; vem: string; idag: string; sett: string; provat: string; battre: string; hjalp: string; theme: string; stod: string; q: string; w: string }

const T: Tpl[] = [
  { f: 'akademiska', enhet: 'Akutmottagningen', title: 'Patienter vet inte hur länge de ska vänta', vem: 'Patienter och anhöriga i väntrummet på akuten.', idag: 'De frågar personalen om väntetiden flera gånger, och några går hem innan de träffat läkare.', sett: 'Personalen räknar till ett trettiotal frågor om väntetid per kväll.', provat: 'En skylt med genomsnittlig väntetid. Den blev snabbt inaktuell.', battre: 'Färre frågor till personalen och färre som går hem utan bedömning.', hjalp: 'Om vi ska be om en digital skärm eller pröva något enklare först.', theme: 'Tillgänglighet', stod: 'system', q: 'Kan väntetiden visas automatiskt utifrån akutliggaren?', w: 'Ja, nej eller vad som krävs.' },
  { f: 'akademiska', enhet: 'Barn- och ungdomssjukhuset', title: 'Föräldrar får samma information flera gånger', vem: 'Föräldrar till barn som läggs in över natten.', idag: 'Varje skift berättar samma sak, medan det föräldrarna undrar över inte blir besvarat.', sett: 'Fem intervjuer med föräldrar och en vecka med anteckningar på avdelningen.', provat: 'En broschyr. Den lästes sällan.', battre: 'Föräldrar känner sig trygga och personalen lägger mindre tid på upprepning.', hjalp: 'Hur vi tar reda på vad föräldrarna faktiskt behöver veta.', theme: 'Patientsäkerhet', stod: 'kvalitet', q: 'Hur kan vi följa upp föräldrarnas upplevelse utan en stor enkät?', w: 'Ett enkelt mått att följa varje vecka.' },
  { f: 'akademiska', enhet: 'Röntgen', title: 'Remisser kommer in utan svar på de frågor vi behöver', vem: 'Röntgensjuksköterskor som planerar undersökningar.', idag: 'De ringer remittenten för att komplettera, ofta flera gånger.', sett: 'Var sjätte remiss kompletterades per telefon under två veckor.', provat: 'Ett mejl till remittenterna om vad som behövs.', battre: 'Färre samtal och snabbare planering.', hjalp: 'Om remissmallen i journalsystemet kan ändras.', theme: 'Frigöra tid', stod: 'system', q: 'Kan remissmallen få obligatoriska fält för röntgen?', w: 'Vad som går att ändra och när.' },
  { f: 'akademiska', enhet: 'Hjärtmottagningen', title: 'Provsvar når inte patienten före återbesöket', vem: 'Patienter som tar prover inför ett återbesök.', idag: 'Provsvaren finns i journalen men patienten har inte sett dem och har inte hunnit fundera.', sett: 'Läkarna säger att en del av besöket går åt till att gå igenom svaren.', provat: 'Inget ännu.', battre: 'Mer tid i besöket för det patienten själv vill ta upp.', hjalp: 'Om provsvar får visas i 1177 före besöket.', theme: 'Tillgänglighet', stod: 'juridik', q: 'Får provsvar visas för patienten innan läkaren har bedömt dem?', w: 'Vad som gäller och vad som krävs.' },
  { f: 'lasarettet', enhet: 'Akutmottagning', title: 'Överrapporteringen tar tid och missar uppgifter', vem: 'Sjuksköterskor som tar emot patienter från ambulansen.', idag: 'Rapporten ges muntligt och skrivs sedan av. Uppgifter faller bort.', sett: 'Tre avvikelser det senaste halvåret gällde missade uppgifter vid överrapportering.', provat: 'En checklista på papper. Den användes i början.', battre: 'Inga missade uppgifter och kortare tid vid överlämning.', hjalp: 'Hur vi testar en strukturerad rapport utan nytt system.', theme: 'Patientsäkerhet', stod: 'kvalitet', q: 'Hur mäter vi missade uppgifter utan att vänta på avvikelser?', w: 'Ett sätt att följa upp varje vecka.' },
  { f: 'lasarettet', enhet: 'Vårdavdelningar och mottagningar', title: 'Utskrivningar blir sena på eftermiddagen', vem: 'Patienter som ska skrivas ut och den kommunala hemtjänsten.', idag: 'Utskrivningen planeras samma dag och blir klar sent. Hemtjänsten hinner inte förbereda.', sett: 'Hälften av utskrivningarna sker efter klockan 15.', provat: 'Utskrivningsrond på morgonen, en vecka.', battre: 'Fler utskrivningar före lunch.', hjalp: 'Om vi ska fortsätta med morgonronden och hur vi mäter effekten.', theme: 'Patientsäkerhet', stod: 'verksamhetsutveckling', q: 'Kan vi få utskrivningstid per dag ur journalen?', w: 'Data för de senaste tre månaderna.' },
  { f: 'nara', enhet: 'Vårdcentralen Gränby', title: 'Telefonkön är full redan klockan åtta', vem: 'Invånare som ringer vårdcentralen på morgonen.', idag: 'De får inte komma fram och ringer igen, eller söker akuten.', sett: 'Telefonsystemet visar att kön är full inom tio minuter på måndagar.', provat: 'Fler sjuksköterskor i telefon på måndagar.', battre: 'Fler kommer fram första gången och färre söker akuten.', hjalp: 'Om återuppringning eller digital kontakt kan avlasta.', theme: 'Tillgänglighet', stod: 'system', q: 'Kan telefonsystemet erbjuda återuppringning vid full kö?', w: 'Ja eller nej, och kostnaden.' },
  { f: 'nara', enhet: 'Ungdomsmottagningen', title: 'Unga avbokar inte och tider står tomma', vem: 'Unga som bokat tid på ungdomsmottagningen.', idag: 'De uteblir utan att avboka, och andra som väntar får ingen tid.', sett: 'En av sju bokade tider stod tom under hösten.', provat: 'Påminnelse via sms dagen innan.', battre: 'Färre tomma tider och kortare väntan.', hjalp: 'Vad unga själva tycker gör det lätt att avboka.', theme: 'Delaktighet', stod: 'kommunikation', q: 'Hur når vi unga med ett budskap om avbokning?', w: 'Förslag på kanal och ton.' },
  { f: 'nara', enhet: 'Habilitering', title: 'Hjälpmedel dröjer efter förskrivning', vem: 'Barn och vuxna som fått ett hjälpmedel förskrivet.', idag: 'Det tar veckor innan hjälpmedlet levereras, och familjen vet inte var ärendet är.', sett: 'Tolv samtal i månaden från familjer som frågar om leveransen.', provat: 'Ett informationsblad om ledtider.', battre: 'Familjen vet var ärendet är och behöver inte ringa.', hjalp: 'Vem som äger informationen om leveransen.', theme: 'Tillgänglighet', stod: 'inkop', q: 'Vad säger avtalet med leverantören om leveransbesked?', w: 'Vad leverantören är skyldig att informera om.' },
  { f: 'nara', enhet: 'Vårdcentraler', title: 'Läkemedelsgenomgångar blir inte av', vem: 'Äldre patienter med många läkemedel.', idag: 'Genomgången ska göras men skjuts upp när det är mycket annat.', sett: 'Under hösten gjordes hälften av de planerade genomgångarna.', provat: 'En lista över patienter som står på tur.', battre: 'Fler genomgångar och färre läkemedelsrelaterade problem.', hjalp: 'Hur vi gör genomgången till en del av vardagen.', theme: 'Patientsäkerhet', stod: 'kvalitet', q: 'Hur följer vi andelen genomförda genomgångar per månad?', w: 'Ett mått och var datan finns.' },
  { f: 'folktandvarden', enhet: 'Tandvårdskliniker', title: 'Barn kallas men familjerna svarar inte', vem: 'Familjer med barn som kallas till regelbunden tandvård.', idag: 'Kallelsen skickas med brev och många svarar inte.', sett: 'Var fjärde kallelse ledde inte till ett besök.', provat: 'Ett andra brev.', battre: 'Fler barn kommer till sin undersökning.', hjalp: 'Om vi kan kalla digitalt och på flera språk.', theme: 'Tillgänglighet', stod: 'kommunikation', q: 'Kan kallelsen skrivas på klarspråk och översättas?', w: 'Ett förslag på text.' },
  { f: 'folktandvarden', enhet: 'Digital mottagning', title: 'Bilder från patienter går inte att använda', vem: 'Tandhygienister som bedömer bilder i den digitala mottagningen.', idag: 'Bilderna är för mörka eller suddiga och patienten får komma på besök ändå.', sett: 'En av tre bilder gick inte att bedöma under oktober.', provat: 'En kort instruktion i appen.', battre: 'Fler kan få besked utan besök.', hjalp: 'Hur vi testar en bättre instruktion.', theme: 'Frigöra tid', stod: 'ai', q: 'Kan appen säga till om bilden är för mörk innan den skickas?', w: 'Om det går och vad det skulle kräva.' },
  { f: 'trafik', enhet: 'Sjukresor', title: 'Sjukresor bokas om flera gånger', vem: 'Patienter som behöver sjukresa till och från vården.', idag: 'Tiden ändras på mottagningen men sjukresan bokas inte om, och patienten väntar.', sett: 'Bokningscentralen får omkring fyrtio ombokningar i veckan.', provat: 'Ett mejl till mottagningarna om att meddela ändrade tider.', battre: 'Färre ombokningar och kortare väntan.', hjalp: 'Om tidbok och sjukresebokning kan prata med varandra.', theme: 'Tillgänglighet', stod: 'system', q: 'Finns det ett sätt att få signal när en vårdtid ändras?', w: 'Vad som finns i dag och vad som krävs.' },
  { f: 'trafik', enhet: 'Trafikplanering', title: 'Kvällsturer på landsbygden används lite', vem: 'Resenärer på landsbygden som reser på kvällen.', idag: 'Turerna går nästan tomma, men vi vet inte om behovet saknas eller om turen inte passar.', sett: 'Resandestatistiken visar färre än fem resenärer per tur.', provat: 'Inget ännu.', battre: 'Turer som passar dem som behöver resa.', hjalp: 'Hur vi tar reda på vad som skulle passa.', theme: 'Hållbarhet', stod: 'verksamhetsutveckling', q: 'Hur intervjuar vi resenärer som inte reser i dag?', w: 'Ett upplägg för intervjuer.' },
  { f: 'trafik', enhet: 'Kundservice, UL', title: 'Frågor om ersättning tar lång tid', vem: 'Resenärer som söker förseningsersättning.', idag: 'De skickar in en ansökan och frågar sedan flera gånger hur det går.', sett: 'Var tredje samtal handlar om en ansökan som redan är inskickad.', provat: 'Automatiskt mejl när ansökan kommit in.', battre: 'Färre uppföljande samtal.', hjalp: 'Om vi kan visa status för ansökan.', theme: 'Frigöra tid', stod: 'system', q: 'Kan ärendesystemet visa status för resenären?', w: 'Ja, nej eller vad som behövs.' },
  { f: 'fastighet', enhet: 'Service till vården', title: 'Sängar står smutsiga i korridoren', vem: 'Servicevärdar och vårdpersonal på avdelningarna.', idag: 'Ingen vet vem som ska hämta sängen, och den står kvar i timmar.', sett: 'Vi räknade sängar i korridoren under två veckor.', provat: 'En lapp på sängen.', battre: 'Sängarna är rena och på plats inom en timme.', hjalp: 'Vem som äger flödet och hur vi testar en ändring.', theme: 'Frigöra tid', stod: 'verksamhetsutveckling', q: 'Kan vi kartlägga flödet tillsammans med vården?', w: 'Ett datum för en gemensam genomgång.' },
  { f: 'fastighet', enhet: 'Teknik', title: 'Felanmälningar saknar uppgifter', vem: 'Drifttekniker som åtgärdar fel i lokalerna.', idag: 'Felanmälan säger bara att något är trasigt. Teknikern får åka dit två gånger.', sett: 'Hälften av ärendena krävde ett extra besök i oktober.', provat: 'Ett fritextfält med exempel.', battre: 'Ett besök räcker för de flesta fel.', hjalp: 'Om felanmälan kan ställa följdfrågor.', theme: 'Hållbarhet', stod: 'ai', q: 'Kan en enkel AI-tjänst ställa följdfrågor i felanmälan?', w: 'Om det är möjligt och vad som krävs.' },
  { f: 'fastighet', enhet: 'Fastighetsförvaltning', title: 'Energin i lokalerna används när ingen är där', vem: 'Verksamheter i regionens lokaler.', idag: 'Ventilation och belysning går som på dagtid även på kvällar och helger.', sett: 'Energimätningen visar nästan samma förbrukning på söndagar som på måndagar.', provat: 'Påminnelse att släcka.', battre: 'Lägre förbrukning utan sämre arbetsmiljö.', hjalp: 'Om styrningen kan anpassas efter hur lokalerna används.', theme: 'Hållbarhet', stod: 'ekonomi', q: 'Vad skulle en ny styrning kosta och spara?', w: 'En grov kalkyl.' },
  { f: 'kultur', enhet: 'Kulturutveckling', title: 'Ansökningar om kulturstöd blir ofullständiga', vem: 'Föreningar som söker kulturstöd.', idag: 'Ansökan saknar uppgifter och handläggaren får begära komplettering.', sett: 'Två av tre ansökningar kompletterades förra året.', provat: 'En checklista på webben.', battre: 'Fler kompletta ansökningar och snabbare beslut.', hjalp: 'Hur vi testar en enklare ansökan.', theme: 'Delaktighet', stod: 'kommunikation', q: 'Kan ansökningstexten skrivas om på klarspråk?', w: 'Ett förslag på text.' },
  { f: 'kultur', enhet: 'Region Uppsala folkhögskola', title: 'Deltagare hoppar av första månaden', vem: 'Nya deltagare på allmän kurs.', idag: 'Några slutar komma utan att säga något, och vi vet inte varför.', sett: 'Fem av fyrtio slutade under första månaden i höstas.', provat: 'Ett uppföljande samtal efter två veckor.', battre: 'Fler fullföljer kursen.', hjalp: 'Hur vi tar reda på varför de slutar.', theme: 'Delaktighet', stod: 'forskning', q: 'Finns det forskning om avhopp från folkhögskola?', w: 'Några källor att utgå från.' },
  { f: 'ledningskontoret', enhet: 'HR-avdelningen', title: 'Nyanställda får inte behörigheter första dagen', vem: 'Nyanställda och deras chefer.', idag: 'Den nyanställda kan inte logga in de första dagarna och chefen ringer IT.', sett: 'Hälften av nyanställda i september saknade någon behörighet dag ett.', provat: 'En checklista för chefer.', battre: 'Alla kan arbeta från första dagen.', hjalp: 'Vem som äger flödet från anställning till behörighet.', theme: 'Arbetsmiljö', stod: 'system', q: 'Kan behörigheter beställas automatiskt när anställningen registreras?', w: 'Vad som går i dag och vad som krävs.' },
  { f: 'ledningskontoret', enhet: 'Avdelningen för ekonomi och styrning', title: 'Fakturor fastnar i attestflödet', vem: 'Chefer som attesterar och leverantörer som väntar på betalning.', idag: 'Fakturan väntar hos en chef som är ledig, och påminnelseavgifter tillkommer.', sett: 'Ett hundratal fakturor betalades för sent förra kvartalet.', provat: 'Påminnelse via mejl.', battre: 'Inga förseningsavgifter.', hjalp: 'Om ersättare kan sättas automatiskt.', theme: 'Frigöra tid', stod: 'ekonomi', q: 'Hur ser regelverket för ersättare i attest ut?', w: 'Vad som är tillåtet.' },
  { f: 'akademiska', enhet: 'Vårdavdelningar', title: 'Nattpersonal hittar inte rätt läkare', vem: 'Sjuksköterskor på natten som behöver nå jourhavande läkare.', idag: 'De ringer flera nummer innan de når rätt person.', sett: 'Ett tiotal samtal per natt går till fel person.', provat: 'En lista vid telefonen.', battre: 'Rätt läkare nås vid första samtalet.', hjalp: 'Om jourlistan kan visas digitalt och uppdateras automatiskt.', theme: 'Arbetsmiljö', stod: 'system', q: 'Finns jourlistan i något system som kan visa den?', w: 'Var den finns och vem som äger den.' },
  { f: 'nara', enhet: 'Psykiatri', title: 'Patienter får vänta länge på första bedömning', vem: 'Vuxna som remitteras till psykiatrin.', idag: 'Väntan är lång och patienten vet inte vad som händer under tiden.', sett: 'Ett tjugotal samtal i veckan från patienter som undrar.', provat: 'Brev med uppskattad väntetid.', battre: 'Patienten vet vad som händer och vad hen kan göra under tiden.', hjalp: 'Hur vi kan ge stöd under väntan.', theme: 'Tillgänglighet', stod: 'dataskydd', q: 'Får vi skicka egenvårdsråd digitalt innan första besöket?', w: 'Vad som gäller för personuppgifter.' },
  { f: 'lasarettet', enhet: 'Operation', title: 'Operationer ställs in samma dag', vem: 'Patienter som ska opereras och operationsteamet.', idag: 'Operationen ställs in på morgonen eftersom något saknas, till exempel ett provsvar.', sett: 'Fyra inställda operationer per månad under hösten.', provat: 'En checklista dagen innan.', battre: 'Färre inställda operationer.', hjalp: 'Vilka orsaker som är vanligast och hur vi testar en åtgärd.', theme: 'Patientsäkerhet', stod: 'kvalitet', q: 'Kan vi följa orsakerna till inställda operationer?', w: 'Ett enkelt sätt att registrera orsak.' },
  { f: 'ledningskontoret', enhet: 'Kommunikationsavdelningen', title: 'Medarbetare hittar inte styrdokumenten', vem: 'Medarbetare och chefer som behöver ett styrdokument.', idag: 'De söker på intranätet och hittar gamla versioner.', sett: 'Många frågor till kommunikatörerna om var dokument finns.', provat: 'En lista med länkar.', battre: 'Rätt version hittas direkt.', hjalp: 'Hur dokumenten kan märkas och sökas.', theme: 'Frigöra tid', stod: 'arkiv', q: 'Hur ska styrdokument märkas för att versionen ska framgå?', w: 'Ett förslag som följer dokumenthanteringsplanen.' },
];

const SUPPORT_BY_ACTOR: Record<string, string[]> = {
  system: ['anna', 'per', 'robin'], kvalitet: ['karin', 'sanna', 'olivia'], verksamhetsutveckling: ['peter', 'adam', 'nadia'], juridik: ['eva', 'lena'],
  inkop: ['oskar', 'marcus'], kommunikation: ['linnea', 'tilda'], ai: ['mikael', 'kristoffer'], ekonomi: ['ali'], forskning: ['hanna'], dataskydd: ['maria'], arkiv: ['elin'],
};
const COORDS = ['erik', 'nora', 'samir', 'jenny', 'tomas'];
const CAPS = ['Verksamheten planerar och tolkar ett test', 'Verksamheten följer data över tid', 'Den lokala ledaren leder nästa test och presenterar beslutet för chefen', 'Teamet intervjuar dem som berörs'];

/** Ledare och medarbetare per förvaltning, från både grunddemonstrationen och skalningen. */
function peopleIn(all: Person[], f: string) {
  const here = all.filter((p) => p.forvaltningId === f && !p.supportActorId && !p.isCoordinator);
  return {
    leads: here.filter((p) => ['enhetschef', 'avdelningschef', 'verksamhetschef'].includes(p.level ?? '')),
    staff: here.filter((p) => (p.level ?? 'medarbetare') === 'medarbetare'),
  };
}

const UNIT_NAME: Record<string, string> = { akademiska: 'Akademiska sjukhuset', lasarettet: 'Lasarettet i Enköping', nara: 'Nära vård och hälsa', folktandvarden: 'Folktandvården', trafik: 'Trafik och samhälle', fastighet: 'Fastighet och service', kultur: 'Kultur och bildning', ledningskontoret: 'Ledningskontoret' };

type Phase = 'inskickat' | 'besked' | 'pagar' | 'pausad' | 'avslutad';

export function scaleNeeds(d: D, iso: D, basePeople: Person[]): Need[] {
  const r = rng(20261205);
  const all = [...basePeople, ...scalePeople];
  const out: Need[] = [];
  // Fördelningen liknar ett verkligt inflöde: många pågår, en del väntar, en del är avslutade.
  const plan: Phase[] = [...Array(22).fill('inskickat'), ...Array(12).fill('besked'), ...Array(58).fill('pagar'), ...Array(9).fill('pausad'), ...Array(34).fill('avslutad')];
  plan.forEach((phase, i) => {
    const t = T[i % T.length];
    const round = Math.floor(i / T.length);
    // Verksamhetens personer kommer från skalningen, så att huvudpersonerna i demonstrationen behåller sina berättelser.
    const { leads, staff } = peopleIn(scalePeople, t.f);
    const owner = leads.length ? r.pick(leads) : r.pick(all.filter((p) => !p.supportActorId));
    const local = staff.length ? r.pick(staff) : owner;
    const coord = r.pick(COORDS);
    const helpers = SUPPORT_BY_ACTOR[t.stod] ?? ['anna'];
    const helper = r.pick(helpers);
    const age = phase === 'inskickat' ? r.int(0, 12) : phase === 'besked' ? r.int(8, 30) : phase === 'avslutad' ? r.int(120, 400) : r.int(25, 160);
    const created = -age - r.int(1, 6);
    const id = `skala-${String(i + 1).padStart(3, '0')}`;
    const suffix = round === 0 ? '' : round === 1 ? ` (${r.pick(['kvällstid', 'helger', 'nya medarbetare', 'sommaren'])})` : ` – ${r.pick(['uppföljning', 'andra enheten', 'nytt försök'])}`;
    const n: Need = {
      id, title: t.title + suffix, status: phase, authorId: round === 0 ? local.id : owner.id, unit: UNIT_NAME[t.f], theme: t.theme,
      createdAt: d(created), submittedAt: d(-age),
      answers: { vem: { text: t.vem, unknown: false }, idag: { text: t.idag, unknown: false }, sett: { text: t.sett, unknown: r.chance(0.15) }, provat: { text: t.provat, unknown: false }, battre: { text: t.battre, unknown: r.chance(0.1) }, hjalp: { text: t.hjalp, unknown: false } },
      formulations: [{ text: t.title, at: iso(created), by: local.id }],
      participants: [{ personId: owner.id, role: 'helhetsagare' }, ...(local.id !== owner.id ? [{ personId: local.id, role: 'lokal' as const }] : [])],
      sharedWith: [], commitments: [], handovers: [], decisions: [], milestones: [],
    };
    if (phase === 'inskickat') {
      // Hälften är tagna av någon i stödteamet. Några har redan en bedömning.
      if (r.chance(0.5)) n.participants.push({ personId: coord, role: 'samordnare' });
      if (r.chance(0.4)) n.assessments = [assessment(r, coord, iso(-Math.max(0, age - 1)))];
      out.push(n); return;
    }
    const beskedAt = iso(-age + r.int(2, 8));
    n.participants.push({ personId: coord, role: 'samordnare' });
    if (phase === 'besked') {
      const type = r.pick(['vagledning', 'vagvisning', 'overlamning', 'inget_stod'] as const);
      n.besked = { type, reason: type === 'inget_stod' ? 'Frågan ligger utanför det vi kan stödja just nu, och verksamheten har redan en väg framåt.' : 'Verksamheten kan komma långt själv med rätt metod och en kontakt.', nextStep: type === 'vagvisning' ? `Kontakta ${t.stod === 'system' ? 'IT-centrum' : 'stödfunktionen'} med frågan: ${t.q}` : 'Börja med tre intervjuer med dem som berörs.', givenBy: coord, at: beskedAt };
      if (r.chance(0.6)) n.beskedAck = { by: owner.id, at: iso(-age + 10), asCommitment: r.chance(0.5) };
      out.push(n); return;
    }
    n.status = phase;
    n.besked = { type: 'coachning', reason: 'Ett viktigt problem där verksamheten vill lära sig pröva själv.', nextStep: 'Förstå problemet och pröva en första förändring i liten skala.', givenBy: coord, at: beskedAt, nextStepOwnerId: local.id };
    // Den som får en överlämnad fråga ser bara frågan. Ibland bidrar en annan i stödet i hela behovet.
    if (r.chance(0.3)) { const other = helpers.find((x) => x !== helper); if (other) n.participants.push({ personId: other, role: 'bidrag' }); }
    n.commitments = commitments(r, d, local.id, owner.id, helper, phase, i);
    n.handovers = handovers(r, d, iso, coord, helper, t, phase, i);
    if (r.chance(phase === 'avslutad' ? 0.9 : 0.55)) n.testPrep = [prep(r, local.id, owner.id, iso(-age + 14), t)];
    if (r.chance(phase === 'avslutad' ? 0.8 : 0.4)) n.summaries = summaries(r, local.id, iso(-age + 16), t, phase !== 'pagar' || r.chance(0.5));
    if (phase === 'pagar' || phase === 'avslutad') n.tests = tests(r, d, iso, local.id, owner.id, phase, age);
    if (r.chance(0.6)) n.formulations.push({ text: refine(t), at: iso(-age + 20), by: local.id, reason: 'Efter intervjuer med dem som berörs.' });
    n.assignment = {
      goal: `${t.battre} Verksamheten ska kunna göra nästa test själv.`, localLeadId: local.id, capabilities: [r.pick(CAPS), r.pick(CAPS)].filter((x, j, a) => a.indexOf(x) === j),
      alreadyCan: 'Verksamheten följer redan upp sina egna nyckeltal.', endDate: d(phase === 'avslutad' ? -r.int(5, 100) : r.int(-6, 70)),
      timeFromBusiness: `${local.name.split(' ')[0]} ${r.int(2, 4)} timmar i veckan`, timeFromSupport: `${all.find((p) => p.id === coord)?.name.split(' ')[0]} ${r.int(1, 3)} timmar i veckan`,
      closure: phase === 'avslutad' ? 'avslutat' : 'pagar', observations: [], proofWork: 'Verksamheten planerar och tolkar nästa test utan stöd.',
    };
    if (phase === 'avslutad') {
      n.assignment.closureProposedBy = coord; n.assignment.closureConfirmedBy = owner.id;
      n.assignment.closureAnswers = { selfLead: 'Vi planerar och följer upp våra egna tester.', nextStepBy: local.id, returnWhen: 'Om vi behöver stöd att sprida arbetssättet till fler enheter.' };
      // En del avslutade behov har en lärdom och blir fall som andra kan lära av.
      if (r.chance(0.4)) n.assignment.nextTimeAnswer = r.pick([
        'Börja med att fråga dem som berörs, och testa i liten skala innan vi beställer något.',
        'Mät före förändringen. Utan en baslinje visste vi inte om det blev bättre.',
        'Ta med den som tar emot överlämningen från början, inte när lösningen är klar.',
        'En enkel rutin på papper räckte för att se om idén höll. Systemet kom sedan.',
        'Fråga dem som valde en annan väg. De visade oss vad som faktiskt var svårt.',
        'Bestäm i förväg vem som beslutar om testet, så att resultatet inte blir liggande.',
      ]);
      n.assignment.capabilityStatus = Object.fromEntries(n.assignment.capabilities.map((c) => [c, { state: r.pick(['sjalva', 'sjalva', 'med_stod'] as const), evidence: 'Visades i det senaste testet.', at: iso(-age + 60), by: owner.id, ledBy: local.id, nextBy: local.id }]));
      n.decisions = [{ id: `${id}-d`, at: iso(-age + 70), by: owner.id, decision: 'Vi gör förändringen till vårt nya arbetssätt.', believed: 'Att problemet krävde ett nytt system.', saw: 'En enklare förändring räckte långt.', changed: 'Vi testar först och beställer sedan.', next: 'Följ upp om tre månader.', kind: 'beslut', level: 'verksamheten' }];
    }
    if (phase === 'pausad') n.pause = { condition: r.pick(['När det nya journalsystemet är infört', 'När bemanningen är tillbaka efter sommaren', 'När upphandlingen är klar']), ownerId: owner.id, until: d(r.chance(0.4) ? -r.int(1, 20) : r.int(5, 60)) };
    if (phase === 'pagar' && r.chance(0.3)) n.nextDecision = { what: 'Ska vi fortsätta testet eller justera det?', byId: owner.id, due: d(r.chance(0.3) ? -r.int(1, 8) : r.int(1, 14)) };
    out.push(withWorkers(n));
  });
  return out;
}

function assessment(r: ReturnType<typeof rng>, by: string, at: string): Assessment {
  const v = () => r.pick(['starkt', 'klarlaggas', 'svagt'] as const);
  return { id: `bed-${Math.floor(r.next() * 1e6)}`, by, at, criteria: Object.fromEntries(['strategi', 'nytta', 'osakerhet', 'agarskap', 'larande', 'insats'].map((k) => [k, { verdict: v(), note: '' }])), known: 'Problemet är beskrivet med egna observationer.', uncertain: 'Hur många som berörs.', nextDecision: 'Vilken stödform som passar.', capability: 'Att testa i liten skala.', proposal: r.pick(['coachning', 'vagvisning', 'utforskning', 'vagledning'] as const) };
}

function commitments(r: ReturnType<typeof rng>, d: D, local: string, owner: string, helper: string, phase: Phase, i: number): Commitment[] {
  const done = phase === 'avslutad';
  const list: Commitment[] = [
    { id: `at-${i}-1`, what: 'Intervjua tre personer som berörs', prepares: 'Om problemet är rätt beskrivet', detail: 'Fråga om senaste gången det hände: vad gjorde de, vad hände sedan.', ownerId: local, status: 'klart', due: d(-r.int(20, 60)) },
    { id: `at-${i}-2`, what: 'Samla data för de senaste åtta veckorna', prepares: 'Vad det första testet ska gälla, och vad ni jämför med efteråt', detail: ['Antal samtal per vecka och hur många som fick svar samma dag, från telefonistatistiken.', 'Hur många ärenden som behövde göras om, ur ärendesystemet, vecka för vecka.', 'Hur lång tid det tar från beställning till leverans, ur beställningsloggen.', 'Antal avvikelser per vecka som gäller samma moment, ur avvikelsesystemet.'][i % 4], ownerId: r.chance(0.5) ? local : helper, status: done ? 'klart' : r.pick(['pagar', 'bekraftat', 'pagar'] as const), due: d(done ? -r.int(10, 40) : r.chance(0.25) ? -r.int(2, 18) : r.int(2, 30)) },
  ];
  if (!done && r.chance(0.5)) {
    const late = r.chance(0.3);
    list.push({ id: `at-${i}-3`, what: r.pick(['Boka ett möte med chefen om resultatet', 'Ta fram ett förslag på ny rutin', 'Stämma av med arbetsplatsträffen', 'Skriva ner vad vi lärt oss']), ownerId: r.chance(0.6) ? owner : local, status: 'bekraftat', prepares: 'Om ni fortsätter, justerar eller avslutar', due: d(late ? -r.int(3, 25) : r.int(3, 30)),
      reminders: late && r.chance(0.5) ? Array.from({ length: r.int(1, 2) }, (_, k) => ({ at: d(-r.int(1, 2) - k * 4), by: 'erik' })) : undefined });
  }
  if (!done && r.chance(0.2)) list.push({ id: `at-${i}-4`, what: 'Föreslagen: pröva samma sak på en annan enhet', proposedOwnerId: owner, status: 'foreslaget', due: d(r.int(10, 40)) });
  return list;
}

function handovers(r: ReturnType<typeof rng>, d: D, iso: D, from: string, to: string, t: Tpl, phase: Phase, i: number): Handover[] {
  if (!r.chance(phase === 'pausad' ? 0.9 : 0.75)) return [];
  const statuses: Handover['status'][] = phase === 'avslutad' ? ['klar'] : ['skickad', 'skickad', 'bekraftad', 'bekraftad', 'klar', 'inte_nu', 'inte_vi', 'klar'];
  const s = r.pick(statuses);
  const sent = -r.int(6, 40);
  const due = s === 'skickad' ? (r.chance(0.45) ? -r.int(2, 22) : r.int(1, 12)) : sent + 14;
  const h: Handover = { id: `ov-${i}`, fromId: from, toId: to, question: t.q, wantedAnswer: t.w, due: d(due), status: s, supplements: [], history: [{ at: iso(sent), by: from, action: 'skickad' }] };
  if (s === 'skickad' && due < 0 && r.chance(0.6)) {
    // Påminnelser från stödteamet. Efter två utan svar kan frågan lyftas.
    const k = r.int(1, 2);
    for (let j = 0; j < k; j++) h.history.push({ at: iso(due + 2 + j * 4), by: from, action: 'paminnelse' });
  }
  if (s === 'bekraftad' || s === 'klar') { h.confirmedDue = d(s === 'bekraftad' ? (r.chance(0.3) ? -r.int(1, 10) : r.int(1, 14)) : sent + 10); h.history.push({ at: iso(sent + 2), by: to, action: 'bekrafta' }); }
  if (s === 'klar') { h.answer = 'Det går, men kräver en mindre beställning. Vi föreslår att ni testar manuellt först.'; h.history.push({ at: iso(sent + 8), by: to, action: 'besvara' }); }
  if (s === 'inte_nu') { h.notNowUntil = d(r.int(40, 120)); h.history.push({ at: iso(sent + 3), by: to, action: 'inte_nu' }); }
  if (s === 'inte_vi') { h.suggestion = 'Fråga förvaltningens verksamhetsutvecklare, som har gjort något liknande.'; h.history.push({ at: iso(sent + 3), by: to, action: 'inte_vi' }); }
  const out = [h];
  if (phase === 'pagar' && r.chance(0.2)) {
    const due2 = r.chance(0.4) ? -r.int(1, 10) : r.int(2, 15);
    const to2 = r.pick(['maria', 'goran', 'oskar', 'ali']);
    const ask = ({
      maria: ['Får vi använda uppgifter från journalsystemet i testet, eller behöver vi en ny bedömning?', 'Om testet kan göras med befintliga uppgifter eller måste vänta på en bedömning', 'Testet använder bara uppgifter som redan finns i tidboken.'],
      goran: ['Kräver förändringen en riskanalys innan vi testar på en enhet?', 'Om vi kan starta testet på en enhet nästa månad', 'En lokal avvikelseanalys från i våras.'],
      oskar: ['Ryms ett köp av färdig tjänst för testet i nuvarande avtal, eller krävs en upphandling?', 'Om vi testar med en färdig tjänst eller med det vi redan har', 'Ungefärlig kostnad under 50 000 kronor för tre månader.'],
      ali: ['Kan ekonomi räkna på vad den frigjorda tiden motsvarar, så att vi kan välja mellan två upplägg?', 'Vilket av två upplägg för testet vi väljer', 'Tidsåtgång mätt under två veckor.'],
    } as Record<string, [string, string, string]>)[to2];
    out.push({ id: `ov-${i}-b`, fromId: from, toId: to2, question: ask[0], affects: ask[1], basis: ask[2], wantedAnswer: 'Ja eller nej, och i så fall vad som krävs.', due: d(due2), status: 'skickad', supplements: [], history: [{ at: iso(-r.int(8, 20)), by: from, action: 'skickad' }] });
  }
  return out;
}

function prep(r: ReturnType<typeof rng>, by: string, decider: string, at: string, t: Tpl) {
  const answers: Record<string, string> = {
    berors: t.vem + ' Det märks mest när det är mycket att göra.',
    sett: `${t.sett} Att det beror på rutinen är fortfarande ett antagande.`,
    alternativ: r.chance(0.7) ? 'Att det handlar om bemanning snarare än rutin. Vi har jämfört dagar med olika bemanning.' : '',
    saknas: r.chance(0.6) ? 'Vi har inte pratat med dem som valde en annan väg.' : '',
    test: r.chance(0.8) ? 'Pröva en enkel förändring på en enhet i fyra veckor och följa måttet varje vecka.' : '',
  };
  return { answers: Object.fromEntries(Object.entries(answers).filter(([, v]) => v)), deciderId: decider, by, at };
}

function summaries(r: ReturnType<typeof rng>, by: string, at: string, t: Tpl, revised: boolean) {
  const first = { seen: t.sett, interpret: `Vi tror att ${t.idag.charAt(0).toLowerCase()}${t.idag.slice(1)}`, unknown: 'Hur vanligt det är på andra enheter.', propose: 'Intervjua fler och pröva en enkel förändring.', by, at };
  if (!revised) return [first];
  return [first, { ...first, interpret: r.pick(['Det handlar mindre om rutinen och mer om att informationen kommer för sent.', 'Det handlar om vem som äger nästa steg, inte om hur många som arbetar.']), unknown: 'Om förändringen håller över tid, och om den fungerar på kvällar.', propose: 'Testa att ge informationen tidigare, på en enhet i fyra veckor.', at: new Date(Date.parse(at) + 20 * 86400000).toISOString() }];
}

function refine(t: Tpl): string {
  return `${t.vem.replace(/\.$/, '')} behöver rätt information i rätt tid, inte ett nytt system.`;
}

function series(r: ReturnType<typeof rng>, d: D, start: number, n: number, level: number, step: number): TestPoint[] {
  return Array.from({ length: n }, (_, k) => ({ at: d(start + 7 * k), value: Math.max(0, Math.round(level + step * k + (r.next() - 0.5) * level * 0.2)) }));
}

function tests(r: ReturnType<typeof rng>, d: D, iso: D, owner: string, decider: string, phase: Phase, age: number): Test[] {
  if (phase === 'pagar' && r.chance(0.35)) return [];
  const level = r.int(12, 40);
  const startDay = -Math.min(age - 10, r.int(20, 60));
  const done = phase === 'avslutad' || r.chance(0.35);
  const t: Test = {
    id: `test-${Math.floor(r.next() * 1e8)}`, change: 'Ändra rutinen på en enhet i fyra veckor', prediction: `Måttet sjunker från omkring ${level} till under ${Math.round(level * 0.7)} i veckan.`, measure: 'Antal per vecka',
    confidenceBefore: r.int(40, 70), ownerId: owner, createdBy: owner, createdAt: iso(startDay - 10), plannedEnd: d(startDay + 28), startedAt: iso(startDay),
    baseline: series(r, d, startDay - 35, 5, level, 0), points: series(r, d, startDay, done ? 5 : r.int(1, 4), level, -level * 0.07),
    status: done ? (phase === 'avslutad' ? 'beslutat' : r.pick(['klart', 'beslutat'] as const)) : 'pagar',
  };
  if (done) {
    t.result = 'Måttet sjönk under fyra veckor i rad.'; t.predictionHeld = r.pick(['ja', 'delvis'] as const); t.confidenceAfter = r.int(60, 90);
    if (t.status === 'beslutat') { t.decision = phase === 'avslutad' ? 'infor' : r.pick(['fortsatt', 'justera'] as const); t.decisionText = 'Vi fortsätter och följer upp.'; t.decidedBy = decider; t.decidedAt = iso(startDay + 32); }
  }
  return [t];
}

/** Aktivitet i behoven: det som syns under Idag och i notiserna. */
export function scaleEvents(needs: Need[], iso: D): import('../domain/types').AppEvent[] {
  const r = rng(77);
  const out: import('../domain/types').AppEvent[] = [];
  for (const n of needs) {
    if (!n.id.startsWith('skala-') || n.status === 'avslutad') continue;
    const people = n.participants.map((p) => p.personId);
    const texts = [
      ...n.handovers.filter((h) => h.status === 'klar').map((h) => ({ actor: h.toId, text: `Besked på ”${h.question}” i ”${n.title}”.` })),
      ...n.handovers.filter((h) => h.status === 'inte_nu').map((h) => ({ actor: h.toId, text: `”Inte nu” på frågan ”${h.question}”. Kan prövas igen tidigast ${h.notNowUntil}.` })),
      ...n.commitments.filter((c) => c.status === 'klart').map((c) => ({ actor: c.ownerId ?? people[0], text: `Klart: ${c.what} i ”${n.title}”.` })),
      ...(n.tests ?? []).map((t) => ({ actor: t.ownerId, text: `Ny mätpunkt i testet ”${t.change}” i ”${n.title}”.` })),
      ...(n.summaries ?? []).slice(1).map((s) => ({ actor: s.by, text: `Sammanfattningen av utforskningen i ”${n.title}” är reviderad.` })),
    ];
    for (const x of texts.slice(0, 3)) {
      const notify = people.filter((p) => p !== x.actor);
      out.push({ id: `ev-${n.id}-${out.length}`, at: iso(-r.int(0, 20)), actorId: x.actor, needId: n.id, text: x.text, notify, read: notify.filter(() => r.chance(0.6)), kind: 'handelse' });
    }
  }
  return out.sort((a, b) => (a.at < b.at ? -1 : 1));
}

/* ---------------- Framsyn, signaler, hinder och redaktion ---------------- */

export function scaleForesight(iso: D): { challenges: ChallengeQuestion[]; signals: ExternalSignal[]; scenarios: Scenario[] } {
  const challenges: ChallengeQuestion[] = [
    { id: 'utm-storningar', by: 'malin', at: iso(-60), question: 'Hur påverkar tätare störningar i trafik, el och it tillgången till regionens tjänster?', why: 'Regionens beredskapsplan och prioriteringen av reservrutiner nästa år.', horizon: '1–3 år', status: 'oppen' },
    { id: 'utm-kompetens', by: 'ulla', at: iso(-48), question: 'Hur behåller och delar vi kompetens när fler går i pension och bemanningen förändras?', why: 'Kompetensförsörjningsplanen och hur vi fördelar utbildningsmedel.', horizon: '3–10 år', status: 'oppen' },
    { id: 'utm-resmonster', by: 'bengt', at: iso(-40), question: 'Hur påverkar ändrade resmönster att invånare når vård, kultur och utbildning?', why: 'Trafikförsörjningsprogrammet och lokaliseringen av vårdens mottagningar.', horizon: '3–10 år', status: 'oppen' },
    { id: 'utm-ai', by: 'peder', at: iso(-30), question: 'Var kan AI frigöra tid i nära vård utan att försämra mötet med patienten?', why: 'Vilka försök förvaltningen ska prioritera och finansiera under året.', horizon: 'Inom ett år', status: 'oppen' },
    { id: 'utm-varme', by: 'gunilla', at: iso(-200), question: 'Hur påverkas vårdens lokaler och patienter av fler värmeböljor?', why: 'Lokalförsörjningsplanen.', horizon: '3–10 år', status: 'stangd', outcome: 'Fastighet och service fick i uppdrag att kartlägga lokaler utan kylning. Två behov om värmerutiner kom in och pågår.' },
  ];
  const S = (id: string, by: string, at: number, seen: string, source: string, affected: string, uncertain: string, against: string, decision: string, trigger: string, challengeId?: string, supporters: string[] = [], linkedQuestion?: string, linkedNeedId?: string): ExternalSignal =>
    ({ id, by, at: iso(at), seen, source, affected, uncertain, against, decision, trigger, challengeId, supporters, linkedQuestion, linkedNeedId });
  const signals: ExternalSignal[] = [
    S('sig-elavbrott', 'hugo', -12, 'Två längre elavbrott i norra länet i höstas stoppade både kollektivtrafikens betalsystem och vårdcentralens telefoni samma dag.', 'Driftrapporter från UL och Nära vård och hälsa', 'Resenärer och patienter i norra länet, särskilt äldre utan smarta telefoner', 'Om det var en tillfällighet eller början på ett mönster', 'Båda avbrotten hade samma lokala orsak som nu är åtgärdad', 'Om vi behöver gemensamma reservrutiner för information', 'Om ett tredje avbrott inträffar inom ett år', 'utm-storningar', ['saga', 'karl', 'rasmus'], undefined, 'skala-007'),
    S('sig-pension', 'johan', -20, 'Fyra av tio specialistsjuksköterskor på barnsjukhuset går i pension inom fem år.', 'Personalstatistik och samtal på arbetsplatsträff', 'Barn och familjer som behöver specialistvård', 'Hur många som vill arbeta deltid efter pension', 'Rekryteringen har gått bättre än väntat i år', 'Hur vi planerar introduktion och handledning', 'Om två eller fler slutar under samma halvår', 'utm-kompetens', ['cecilia', 'helena']),
    S('sig-distans', 'viktor', -9, 'Fler deltagare på folkhögskolan vill läsa på distans, men avhoppen är fler bland dem.', 'Kursutvärderingar och antagningsstatistik', 'Deltagare på landsbygden och deltagare som arbetar', 'Om avhoppen beror på formen eller på deltagarnas situation', 'Avhoppen var lika många innan distansundervisningen började', 'Hur många platser som ska erbjudas på distans', 'Om avhoppen ökar två terminer i rad', 'utm-resmonster', ['alva'], undefined, 'skala-020'),
    S('sig-ai-journal', 'mira', -6, 'Andra regioner prövar tal till text för journalanteckningar och rapporterar mindre tid vid datorn.', 'Konferens om digital vård och kontakter i nätverket', 'Distriktssköterskor och läkare på vårdcentralerna', 'Om tidsvinsten håller när ovanan har lagt sig, och vad det betyder för dataskyddet', 'Studierna är små och gjorda av leverantörerna själva', 'Om vi ska be om ett försök på en vårdcentral', 'Om en oberoende utvärdering visar samma resultat', 'utm-ai', ['karl', 'ahmed', 'kristoffer', 'peder']),
    S('sig-varme', 'maja', -15, 'Temperaturen på två vårdavdelningar översteg 28 grader under elva dagar i somras.', 'Mätningar från fastighetsdriften', 'Patienter som är sköra och personal i tunga arbetsmoment', 'Om det blir vanligare de kommande åren', 'Sommaren var ovanligt varm', 'Vilka lokaler som prioriteras för kylning', 'Om det händer igen nästa sommar', undefined, ['leo', 'frida'], 'Vilka avdelningar behöver en värmerutin?'),
    S('sig-sjukresor', 'saga', -4, 'Fler sjukresor bokas till kvällstider sedan vissa mottagningar öppnat på kvällen.', 'Bokningsstatistik för sjukresor', 'Patienter som är beroende av sjukresor', 'Om det fortsätter när försöket med kvällsmottagning är slut', 'Ökningen gäller bara två mottagningar', 'Hur många fordon som behövs på kvällen', 'Om fler mottagningar inför kvällsöppet', 'utm-resmonster', ['hugo'], undefined, 'skala-013'),
    S('sig-tandvard-digital', 'elias', -25, 'Unga vuxna väljer bort tandvården när de inte kan boka digitalt.', 'Enkät till 18–23-åringar och samtal i receptionen', 'Unga vuxna som inte längre har fri tandvård', 'Om enkäten nådde dem som faktiskt uteblir', 'Uteblivandet var lika stort innan', 'Om digital bokning ska prioriteras i Folktandvården', 'Om andelen som uteblir ökar ytterligare', undefined, ['ida'], 'Hur når vi unga vuxna som slutar komma?'),
    S('sig-it-storning', 'robin', -3, 'Störningar i nätverket på morgonen gör att flera mottagningar inte kan öppna journalen.', 'Incidentrapporter från IT-centrum', 'Patienter med morgontider och personalen på mottagningarna', 'Om det är samma orsak varje gång', 'Leverantören har lovat en åtgärd i januari', 'Om mottagningarna behöver en reservrutin på papper', 'Om störningen återkommer efter januari', 'utm-storningar', ['anna', 'amir'], undefined, 'skala-023'),
    S('sig-overlamning', 'petra', -18, 'Nyutbildade sjuksköterskor stannar kortare tid om de inte får en fast handledare första året.', 'Avgångssamtal på akutmottagningen', 'Nyutbildade sjuksköterskor och deras kollegor', 'Hur stor del av avgångarna det förklarar', 'Lönen nämns oftare som skäl', 'Hur introduktionen ska organiseras', 'Om fler än tre slutar under första året', 'utm-kompetens', ['amir', 'annika', 'oskarl'], undefined, 'skala-021'),
  ];
  const scenarios: Scenario[] = [
    { id: 'scen-avbrott', by: 'samir', at: iso(-10), title: 'Återkommande störningar eller ett längre avbrott', challengeId: 'utm-storningar', signalIds: ['sig-elavbrott', 'sig-it-storning'],
      premise: 'Anta att flera verksamheter ser tecken på att invånare och besökare får svårare att ställa om vid störningar.',
      variants: [{ name: 'Återkommande lokala störningar', text: 'Korta avbrott i el, it eller trafik några gånger i månaden, ofta på morgonen. Var och en är liten, men de drabbar samma grupper om och om igen.' }, { name: 'Ett längre avbrott', text: 'Ett avbrott som varar i flera dagar i en del av länet. Telefoner, betalsystem och journaler fungerar inte, och informationen måste nå fram på andra sätt.' }],
      affected: 'Äldre utan smarta telefoner, patienter med morgontider, resenärer på landsbygden och besökare som inte talar svenska.', consequence: 'Ett gemensamt behov av alternativa kontakt- och informationsvägar när de vanliga inte fungerar.',
      next: { type: 'testa', text: 'Pröva en gemensam lapp med reservnummer på två vårdcentraler och vid två busshållplatser.', ownerId: 'samir', at: iso(-4) },
      comments: [{ id: 'k1', by: 'karl', at: iso(-8), text: 'På Gränby ringer patienterna växeln när telefonin ligger nere. Växeln vet inte vad de ska säga.' }, { id: 'k2', by: 'rasmus', at: iso(-7), text: 'För trafiken är det längre avbrottet det svåra. Kortare störningar har vi rutiner för.' }] },
    { id: 'scen-kompetens', by: 'jenny', at: iso(-22), title: 'Erfarna går i pension snabbare än väntat', challengeId: 'utm-kompetens', signalIds: ['sig-pension', 'sig-overlamning'],
      premise: 'Anta att fler erfarna medarbetare går i pension de kommande fem åren än vi räknat med.',
      variants: [{ name: 'Gradvis', text: 'Pensionsavgångarna sprids ut och många vill arbeta kvar deltid. Det finns tid att lära över.' }, { name: 'I klump', text: 'Flera på samma enhet slutar samma år. Rutiner som bara fanns i huvudet försvinner.' }],
      affected: 'Nyanställda, enheter med få specialister och patienter som behöver specialistvård.', consequence: 'Ett behov av att göra tyst kunskap synlig och dela den mellan enheter.',
      comments: [{ id: 'k3', by: 'cecilia', at: iso(-15), text: 'Vi har redan en kollega som skriver ner hur hon gör. Det har hjälpt de nya mycket.' }] },
    { id: 'scen-resor', by: 'nadia', at: iso(-30), title: 'Fler reser på kvällen, färre på morgonen', challengeId: 'utm-resmonster', signalIds: ['sig-sjukresor', 'sig-distans'],
      premise: 'Anta att fler verksamheter öppnar på kvällen och fler arbetar och studerar på distans.',
      variants: [{ name: 'Kvällen växer', text: 'Kvällsmottagningar och kvällskurser blir vanliga. Resandet sprids ut över dagen.' }, { name: 'Distans tar över', text: 'Många behöver inte resa alls, men de som måste resa får färre avgångar.' }],
      affected: 'Patienter som behöver sjukresa, deltagare på landsbygden och resenärer utan bil.', consequence: 'Ett behov av att planera trafik och öppettider tillsammans.',
      needId: 'skala-014', next: { type: 'bevaka', text: 'Vi agerar om fler än tre mottagningar inför kvällsöppet under året.', ownerId: 'nadia', at: iso(-20) }, comments: [] },
    { id: 'scen-ai', by: 'kristoffer', at: iso(-14), title: 'AI i dokumentationen', challengeId: 'utm-ai', signalIds: ['sig-ai-journal'],
      premise: 'Anta att tal till text för journalanteckningar blir vanligt i vården inom två år.',
      variants: [{ name: 'Tiden används för patienten', text: 'Tiden vid datorn minskar och används till fler eller längre besök.' }, { name: 'Tiden äts upp', text: 'Tiden vid datorn minskar, men granskning av texten och nya krav tar tiden i anspråk.' }],
      affected: 'Distriktssköterskor, läkare och patienter på vårdcentralerna.', consequence: 'Ett behov av att pröva i liten skala och följa var tiden faktiskt tar vägen.',
      next: { type: 'lyft', text: 'Förvaltningsledningen beslutar om ett försök på en vårdcentral under våren.', ownerId: 'kristoffer', at: iso(-5) },
      comments: [{ id: 'k4', by: 'mira', at: iso(-10), text: 'Vi skulle vilja vara med om det blir ett försök.' }, { id: 'k5', by: 'maria', at: iso(-9), text: 'Dataskyddet behöver vara med från början. Hör av er före försöket.' }] },
  ];
  return { challenges, signals, scenarios };
}

export function scaleObstacles(iso: D, needs: Need[]): Obstacle[] {
  const ids = (re: RegExp) => needs.filter((n) => re.test(n.title)).map((n) => n.id).slice(0, 6);
  return [
    { id: 'hinder-telefoni', description: 'Telefonsystemet kan inte erbjuda återuppringning eller visa kö. Flera vårdcentraler och kundservice har samma problem.', owningFunction: 'IT-centrum, telefoni', level: 'forvaltning', status: 'agt', needIds: ids(/Telefonkön|ersättning/), createdBy: 'nora', at: iso(-30), ownerId: 'anna' },
    { id: 'hinder-journalmall', description: 'Mallar i journalsystemet ändras bara två gånger per år. Behov av små ändringar väntar länge.', owningFunction: 'Systemförvaltningen för journalsystemet', level: 'regionledning', status: 'nytt', needIds: ids(/Remisser|Provsvar|Överrapportering/), createdBy: 'erik', at: iso(-14) },
    { id: 'hinder-behorighet', description: 'Behörigheter beställs manuellt av varje chef. Det finns ingen koppling till anställningen.', owningFunction: 'HR-avdelningen och IT-centrum', level: 'regionledning', status: 'pagar', needIds: ids(/behörigheter/), createdBy: 'samir', at: iso(-45), ownerId: 'ingrid', decision: { text: 'HR och IT tar fram ett gemensamt flöde. Klart till sommaren.', at: iso(-20), by: 'ingrid' } },
  ];
}

export const scaleContentEdits = (iso: D): ContentEdit[] => [
  { id: 'method:intervju', kind: 'method', targetId: 'intervju', fields: { tip: 'Be om den senaste konkreta händelsen, inte om åsikter i allmänhet. Fråga också någon som valde en annan väg.' }, by: 'linnea', at: iso(-12), history: [{ by: 'linnea', at: iso(-12), falt: ['tip'] }] },
  { id: 'support:vardhygien', kind: 'support', targetId: 'vardhygien', isNew: true, fields: { name: 'Vårdhygien', placement: 'Akademiska sjukhuset, för hela regionen', helpsWith: 'Hygienrutiner och smittskydd när ett arbetssätt eller en lokal ändras i vården', duration: 'Besked inom två veckor', requires: 'En beskrivning av ändringen och var den ska prövas' }, by: 'linnea', at: iso(-8), history: [{ by: 'linnea', at: iso(-8), falt: ['name', 'placement', 'helpsWith', 'duration', 'requires'] }] },
];
