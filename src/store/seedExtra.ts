// Fler påhittade behov så att översikter, signaler och mätning har något att visa.
// Alla personer och behov är påhittade. Inga patient- eller personuppgifter.
import type { Need, Person } from '../domain/types';

export const extraPeople: Person[] = [
  { id: 'helena', name: 'Helena Vik', title: 'Avdelningschef, hjärtmottagningen', unit: 'Hälso- och sjukvård', initials: 'HV' },
  { id: 'david', name: 'David Ros', title: 'Sjuksköterska, hjärtmottagningen', unit: 'Hälso- och sjukvård', initials: 'DR' },
  { id: 'fatima', name: 'Fatima Nur', title: 'Enhetschef, vårdcentralen Norr', unit: 'Primärvård', initials: 'FN' },
  { id: 'lars', name: 'Lars Öst', title: 'Enhetschef, kundservice', unit: 'Trafik och samhälle', initials: 'LÖ' },
];

type D = (n: number) => string;

const base = (over: Partial<Need> & Pick<Need, 'id' | 'title' | 'status' | 'authorId' | 'unit' | 'theme'>): Need => ({
  createdAt: '', answers: {}, formulations: [], participants: [], sharedWith: [], commitments: [], handovers: [], decisions: [], milestones: [],
  ...over,
});

export function extraNeeds(d: D, iso: D): Need[] {
  return [
    base({
      id: 'behov-kallelser', title: 'Patienter missar återbesök efter kallelse', status: 'pagar', authorId: 'david',
      unit: 'Hälso- och sjukvård', theme: 'Tillgänglighet', createdAt: d(-70), submittedAt: d(-69),
      answers: {
        vem: { text: 'Patienter som kallas till återbesök på hjärtmottagningen.', unknown: false },
        idag: { text: 'Kallelsen kommer, men många vet inte hur de bokar om tiden och uteblir i stället.', unknown: false },
        sett: { text: 'Var femte återbesök uteblir under två mätveckor.', unknown: false },
        provat: { text: 'En påminnelse per sms. Den hjälpte lite.', unknown: false },
        battre: { text: 'Färre uteblivna besök och fler ombokade tider.', unknown: false },
        hjalp: { text: 'Hur vi testar en tydligare kallelse.', unknown: false },
      },
      formulations: [
        { text: 'Patienter glömmer sina tider.', at: iso(-70), by: 'david' },
        { text: 'Patienter vet att de har en tid men inte hur de bokar om den.', at: iso(-40), by: 'david', reason: 'Fem samtal med patienter som uteblivit.' },
      ],
      participants: [{ personId: 'helena', role: 'helhetsagare' }, { personId: 'david', role: 'lokal' }, { personId: 'erik', role: 'samordnare' }, { personId: 'karin', role: 'bidrag' }],
      besked: { type: 'coachning', reason: 'Tydligt problem med mätbar effekt och en avdelning som vill lära sig testa själv.', nextStep: 'Förstå varför patienter uteblir och testa en ny kallelse.', givenBy: 'erik', at: d(-64) },
      commitments: [
        { id: 'k-1', what: 'Samtal med fem patienter som uteblivit', ownerId: 'david', status: 'klart', due: d(-45) },
        { id: 'k-2', what: 'Testa ny kallelse med tydlig ombokning under fyra veckor', ownerId: 'david', status: 'pagar', due: d(10) },
        { id: 'k-3', what: 'Följa uteblivna besök vecka för vecka', ownerId: 'karin', status: 'pagar', due: d(24) },
      ],
      handovers: [{
        id: 'ov-kval', fromId: 'erik', toId: 'karin', status: 'klar', due: d(-50), confirmedDue: d(-52),
        question: 'Hur följer vi uteblivna besök över tid utan extra registrering?', wantedAnswer: 'Ett enkelt sätt att mäta varje vecka.',
        answer: 'Ta ut uteblivna besök per vecka ur tidboken och visa dem i ett styrdiagram.',
        supplements: [], history: [{ at: iso(-58), by: 'erik', action: 'skickad' }, { at: iso(-57), by: 'karin', action: 'bekrafta' }, { at: iso(-53), by: 'karin', action: 'besvara' }],
      }],
      decisions: [{
        id: 'kd-1', at: iso(-40), by: 'david', decision: 'Vi testar kallelsen, inte fler påminnelser.',
        believed: 'Att patienter glömde tiden.', saw: 'De mindes tiden men visste inte hur de bokar om den.',
        changed: 'Problemet gäller ombokning, inte minne.', next: 'Testa en kallelse där ombokningen står först.',
      }],
      assignment: {
        goal: 'Minska uteblivna återbesök och lära avdelningen att testa själv.', localLeadId: 'david',
        capabilities: ['Avdelningen planerar och tolkar ett test', 'Avdelningen följer data över tid'], alreadyCan: 'Avdelningen följer upp väntetider.',
        endDate: d(40), timeFromBusiness: 'David 3 timmar i veckan', timeFromSupport: 'Erik 2 timmar i veckan', closure: 'pagar', observations: [],
      },
      milestones: [{ at: iso(-45), text: 'Första intervjun gjord' }, { at: iso(-30), text: 'Verksamheten tar över nästa moment' }],
    }),
    base({
      id: 'behov-kundservice', title: 'Kundservice får samma frågor vid inställda avgångar', status: 'besked', authorId: 'lars',
      unit: 'Trafik och samhälle', theme: 'Frigöra tid', createdAt: d(-20), submittedAt: d(-19),
      answers: {
        vem: { text: 'Resenärer som ringer kundservice när en avgång ställs in.', unknown: false },
        idag: { text: 'Samtalen ökar kraftigt vid varje störning, och resenärer frågar vilket byte som fungerar.', unknown: false },
        sett: { text: 'Tre gånger fler samtal under störningar.', unknown: false },
        provat: { text: '', unknown: true },
        battre: { text: 'Färre samtal om byten vid störning.', unknown: false },
        hjalp: { text: 'Vet inte vem vi ska prata med.', unknown: false },
      },
      formulations: [{ text: 'Kundservice får samma frågor vid inställda avgångar', at: iso(-20), by: 'lars' }],
      participants: [{ personId: 'lars', role: 'helhetsagare' }, { personId: 'erik', role: 'samordnare' }],
      besked: { type: 'vagvisning', reason: 'Samma problem som arbetet med byten vid störning. Bäst att ni pratar med varandra först.', nextStep: 'Erik bokar ett samtal med Sara Lind och Jonas Ahl.', givenBy: 'erik', at: d(-15) },
      commitments: [{ id: 'ks-1', what: 'Boka samtal med arbetet om byten vid störning', ownerId: 'erik', status: 'bekraftat', due: d(5) }],
    }),
    base({
      id: 'behov-ombokning', title: 'Invånare kan inte boka om sin tid digitalt', status: 'inskickat', authorId: 'fatima',
      unit: 'Primärvård', theme: 'Tillgänglighet', createdAt: d(-4), submittedAt: d(-3),
      answers: {
        vem: { text: 'Invånare som vill boka om en tid på vårdcentralen.', unknown: false },
        idag: { text: 'Den som fått en kallelse och inte kan komma måste ringa för att boka om. Telefonen är upptagen på morgonen, så många uteblir.', unknown: false },
        sett: { text: '', unknown: true },
        provat: { text: '', unknown: true },
        battre: { text: 'Fler bokar om i stället för att utebli.', unknown: false },
        hjalp: { text: 'Om det går att boka om digitalt i befintliga system.', unknown: false },
      },
      formulations: [{ text: 'Invånare kan inte boka om sin tid digitalt', at: iso(-4), by: 'fatima' }],
      participants: [{ personId: 'fatima', role: 'helhetsagare' }],
    }),
    base({
      id: 'behov-unga', title: 'Unga hittar inte kulturhusets aktiviteter', status: 'pagar', authorId: 'lina',
      unit: 'Kultur och bildning', theme: 'Delaktighet', createdAt: d(-35), submittedAt: d(-34),
      answers: {
        vem: { text: 'Unga mellan 15 och 20 år.', unknown: false },
        idag: { text: 'Aktiviteterna finns i en kalender på webben som unga sällan besöker.', unknown: false },
        sett: { text: 'Få unga deltagare trots fria aktiviteter.', unknown: false },
        provat: { text: 'Affischer på skolor.', unknown: false },
        battre: { text: '', unknown: true },
        hjalp: { text: 'Hur vi tar reda på var unga faktiskt hittar aktiviteter.', unknown: false },
      },
      formulations: [{ text: 'Unga hittar inte kulturhusets aktiviteter', at: iso(-35), by: 'lina' }],
      participants: [{ personId: 'omar', role: 'helhetsagare' }, { personId: 'lina', role: 'lokal' }, { personId: 'erik', role: 'samordnare' }],
      besked: { type: 'utforskning', reason: 'Vi vet för lite om var unga hittar aktiviteter.', nextStep: 'Prata med tio unga och se vad webbplatsen kan visa.', givenBy: 'erik', at: d(-30) },
      commitments: [
        { id: 'u-1', what: 'Prata med tio unga om hur de hittar aktiviteter', ownerId: 'lina', status: 'pagar', due: d(-2) },
        { id: 'u-2', what: 'Sammanställa samtalen till Omar', status: 'foreslaget', due: d(12) },
      ],
      handovers: [{
        id: 'ov-webb', fromId: 'erik', toId: 'per', status: 'skickad', due: d(-3),
        question: 'Kan evenemangskalendern visa aktiviteter för unga separat?', wantedAnswer: 'Om det går med befintliga inställningar.',
        supplements: [], history: [{ at: iso(-17), by: 'erik', action: 'skickad' }],
      }],
    }),
    base({
      id: 'behov-anslag', title: 'Personalen missar information på anslagstavlan', status: 'pausad', authorId: 'omar',
      unit: 'Kultur och bildning', theme: 'Arbetsmiljö', createdAt: d(-90), submittedAt: d(-89),
      answers: { vem: { text: 'Personal på kulturhuset.', unknown: false }, idag: { text: 'Viktig information sätts upp på papper och missas.', unknown: false } },
      formulations: [{ text: 'Personalen missar information på anslagstavlan', at: iso(-90), by: 'omar' }],
      participants: [{ personId: 'omar', role: 'helhetsagare' }, { personId: 'erik', role: 'samordnare' }],
      besked: { type: 'paus', reason: 'Regionens nya intranät införs i vår. Det kan lösa frågan.', nextStep: 'Pröva igen när intranätet är infört.', givenBy: 'erik', at: d(-85) },
      pause: { condition: 'När det nya intranätet är infört', ownerId: 'omar', until: d(60) },
    }),
    base({
      id: 'behov-telefon', title: 'Långa telefonköer på morgonen', status: 'avslutad', authorId: 'fatima',
      unit: 'Primärvård', theme: 'Tillgänglighet', createdAt: d(-200), submittedAt: d(-199),
      answers: { vem: { text: 'Invånare som ringer vårdcentralen.', unknown: false }, idag: { text: 'Alla ringer klockan åtta och kön blir lång.', unknown: false } },
      formulations: [
        { text: 'Vi behöver fler som svarar i telefon.', at: iso(-200), by: 'fatima' },
        { text: 'Många samtal gäller ombokning och provsvar som kan lösas på annat sätt.', at: iso(-160), by: 'fatima', reason: 'Två veckors samtalsräkning.' },
      ],
      participants: [{ personId: 'fatima', role: 'helhetsagare' }, { personId: 'erik', role: 'samordnare' }],
      besked: { type: 'coachning', reason: 'Stort problem och en enhet som ville lära sig testa.', nextStep: 'Räkna samtalen per ärende.', givenBy: 'erik', at: d(-190) },
      commitments: [{ id: 't-1', what: 'Räkna samtal per ärende i två veckor', ownerId: 'fatima', status: 'klart', due: d(-170) }],
      decisions: [{
        id: 'td-1', at: iso(-160), by: 'fatima', decision: 'Vi testar återuppringning för provsvar.',
        believed: 'Att vi hade för få som svarade.', saw: 'En tredjedel av samtalen gällde provsvar.', changed: 'Vi kan flytta provsvaren i stället för att förstärka telefonen.', next: 'Fyra veckors test.',
      }],
      assignment: {
        goal: 'Kortare telefonkö på morgonen.', localLeadId: 'fatima', capabilities: ['Enheten räknar och tolkar själv'], alreadyCan: '',
        endDate: d(-100), timeFromBusiness: '', timeFromSupport: '', closure: 'avslutat', closureProposedBy: 'erik', closureConfirmedBy: 'fatima',
        nextTimeAnswer: 'Räkna vad samtalen faktiskt gäller innan ni förstärker bemanningen. Det tog två veckor och ändrade hela frågan.',
        observations: ['Enheten genomförde ett andra test med ombokning helt själv.'],
      },
      milestones: [{ at: iso(-165), text: 'Första intervjun gjord' }, { at: iso(-120), text: 'Verksamheten har lett ett eget test', observation: 'Enheten genomförde ett andra test med ombokning helt själv.' }],
    }),
    base({
      id: 'behov-skift', title: 'Information tappas vid skiftbyte', status: 'avslutad', authorId: 'helena',
      unit: 'Hälso- och sjukvård', theme: 'Patientsäkerhet', createdAt: d(-150), submittedAt: d(-149),
      answers: { vem: { text: 'Sjuksköterskor vid skiftbyte.', unknown: false }, idag: { text: 'Muntlig rapport gör att detaljer tappas.', unknown: false } },
      formulations: [
        { text: 'Rapporten tar för lång tid.', at: iso(-150), by: 'helena' },
        { text: 'Det som tappas är det som inte har en fast plats i rapporten.', at: iso(-120), by: 'david', reason: 'Observation av tio rapporter.' },
      ],
      participants: [{ personId: 'helena', role: 'helhetsagare' }, { personId: 'david', role: 'lokal' }, { personId: 'erik', role: 'samordnare' }],
      besked: { type: 'coachning', reason: 'Viktigt för patientsäkerheten och avdelningen hade tid.', nextStep: 'Observera rapporterna.', givenBy: 'erik', at: d(-145) },
      decisions: [{
        id: 'sd-1', at: iso(-120), by: 'david', decision: 'Vi testar en fast struktur för rapporten.',
        believed: 'Att rapporten var för lång.', saw: 'Längden var inte problemet. Det som saknade fast plats tappades.', changed: 'Struktur i stället för kortare rapport.', next: 'Test i två veckor.',
      }],
      assignment: {
        goal: 'Färre tappade uppgifter vid skiftbyte.', localLeadId: 'david', capabilities: ['Avdelningen observerar och testar själv'], alreadyCan: '',
        endDate: d(-60), timeFromBusiness: '', timeFromSupport: '', closure: 'avslutat', closureProposedBy: 'erik', closureConfirmedBy: 'helena',
        nextTimeAnswer: 'Observera innan ni bestämmer vad problemet är. Vår första formulering var fel.', observations: ['Avdelningen justerade strukturen själv efter testet.'],
      },
      milestones: [{ at: iso(-90), text: 'Verksamheten har lett ett eget test', observation: 'Avdelningen justerade strukturen själv efter testet.' }],
    }),
  ];
}
