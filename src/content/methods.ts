import { NEW_METHODS, NEW_PHASE, RICH } from './methodsRich';
// Metodkort och tips. Varje tips kan följas i fyra steg: tips, förklaring, metodkort, kunskapsgrund.

export interface Method {
  id: string;
  action: string;
  answers: string;
  tip: string;
  why: string;
  exercise: string[];
  template: string[];
  evidence: { text: string; url?: string }[];
  follows: string;
  /** Kort övning för hämtningsövning: en fråga, svarsalternativ och förklaring. */
  quiz: { q: string; options: string[]; correct: number; explain: string };
  /** Vilka roller metoden oftast hjälper. */
  for: ('chef' | 'ledare' | 'medarbetare' | 'samordnare' | 'specialist')[];
  /** Fördjupning: tid, deltagare, material, steg, frågor, fallgropar, exempel, varianter och relaterade metoder. */
  duration?: string; people?: string; materials?: string[]; level?: 'Grund' | 'Fördjupning';
  steps?: { title: string; text: string }[]; questions?: string[]; pitfalls?: string[];
  example?: { title: string; text: string }; variants?: string[]; related?: string[];
}

/** Faserna i upptäcktskartan, och arbetsmomentet i behovet där metoden används. */
export type Phase = 'forsta' | 'prova' | 'lara' | 'infora';
export const PHASES: { id: Phase; label: string; question: string }[] = [
  { id: 'forsta', label: 'Förstå', question: 'Vad händer egentligen, och för vem?' },
  { id: 'prova', label: 'Pröva', question: 'Vad händer om vi ändrar något litet?' },
  { id: 'lara', label: 'Besluta och lära', question: 'Vad betyder det vi såg?' },
  { id: 'infora', label: 'Införa', question: 'Räcker det för att göra det till vardag?' },
];
/** Grundinnehållet i koden. Redaktörens ändringar läggs ovanpå, se setMethodEdits. */
const CORE_PHASE: Record<string, { phase: Phase; moment: string; anchor: 'atagande' | 'tester' | 'aterblick' | 'inforande' }> = {
  intervju: { phase: 'forsta', moment: 'När ni ska förstå problemet, innan ni väljer lösning', anchor: 'atagande' },
  premortem: { phase: 'prova', moment: 'När ni planerar ett test, innan ni startar', anchor: 'tester' },
  test: { phase: 'prova', moment: 'När ni planerar och genomför ett test', anchor: 'tester' },
  styrdiagram: { phase: 'prova', moment: 'När ni matar in mätpunkter och tolkar ett test', anchor: 'tester' },
  omdaplan: { phase: 'prova', moment: 'När ett åtagande har stått still', anchor: 'atagande' },
  beslutsanteckning: { phase: 'lara', moment: 'När ni har fattat ett beslut, till exempel efter ett test', anchor: 'aterblick' },
  trygghet: { phase: 'lara', moment: 'När ni går igenom ett resultat tillsammans', anchor: 'aterblick' },
  nytta: { phase: 'infora', moment: 'När ni besvarar vägvalets fråga om nytta och kostnad', anchor: 'inforande' },
  oversikt: { phase: 'infora', moment: 'När ett test gått bra och ni överväger införande', anchor: 'inforande' },
};

const CORE_METHODS: Method[] = [
  {
    id: 'intervju',
    action: 'Intervjua dem som berörs',
    answers: 'Vad som faktiskt händer, för vem och varför det är svårt.',
    tip: 'Be om den senaste konkreta händelsen, inte om åsikter i allmänhet.',
    why: 'Människor minns en konkret händelse betydligt säkrare än de kan beskriva hur något brukar vara. Frågan ”berätta om senaste gången” ger detaljer som går att pröva.',
    exercise: [
      'Välj tre personer som nyligen mött problemet, och gärna en som valde en annan väg.',
      'Fråga: Berätta om senaste gången det här hände. Vad försökte du få gjort? Vad kunde du se? Vad gjorde du härnäst?',
      'Skriv ner ordagranna citat och det som förvånade dig.',
    ],
    template: ['Vem och när', 'Vad personen försökte göra', 'Vad som var svårt', 'Citat', 'Det som förvånade oss'],
    evidence: [
      { text: 'Erfarenhetsbaserad samskapande design och etnografiskt informerat behovsarbete. Malteruds begrepp information power för hur många intervjuer som behövs.' },
    ],
    follows: 'Om teamet ändrade sin bild av problemet efter intervjuerna.',
    quiz: { q: 'Vilken fråga ger mest användbara svar i en intervju om ett problem?', options: ['Vad tycker du om vår information?', 'Berätta om senaste gången det här hände.', 'Skulle du använda en app för det här?'], correct: 1, explain: 'En konkret, nyligen inträffad händelse går att minnas och pröva. Åsikter och hypotetiska frågor ger svar som ofta inte stämmer med vad folk gör.' },
    for: ['ledare', 'medarbetare'],
  },
  {
    id: 'test',
    action: 'Gör ett litet test',
    answers: 'Vad ett nytt arbetssätt faktiskt ger, innan ni bestämmer er.',
    tip: 'Skriv ner vad ni tror ska hända innan testet börjar.',
    why: 'En förutsägelse gör det möjligt att se om testet överraskade er. Utan den är det lätt att i efterhand tycka att resultatet var väntat.',
    exercise: [
      'Välj den minsta förändring som kan ge ett svar.',
      'Skriv förutsägelsen: vad tror ni händer, och hur märks det?',
      'Genomför under en avgränsad tid och samla data över tid, inte bara före och efter.',
      'Gör en beslutsanteckning: fortsätta, justera eller avsluta.',
    ],
    template: ['Förändring', 'Förutsägelse', 'Hur vi mäter', 'Resultat', 'Beslut'],
    evidence: [
      { text: 'PDSA-cykler. Taylor m.fl. visar att förutsägelse och data över tid ofta saknas i publicerade tillämpningar.', url: 'https://pubmed.ncbi.nlm.nih.gov/24025320/' },
    ],
    follows: 'Om testet ledde till ett beslut, även ett beslut att avsluta.',
    quiz: { q: 'Vad ska ni skriva ner innan ett test börjar?', options: ['Vem som ska presentera resultatet', 'Vad ni tror kommer att hända och hur det märks', 'Hur mycket en fullskalig lösning kostar'], correct: 1, explain: 'Förutsägelsen gör det möjligt att bli överraskad. Utan den är det lätt att i efterhand tycka att resultatet var väntat.' },
    for: ['ledare', 'chef'],
  },
  {
    id: 'beslutsanteckning',
    action: 'Gör en beslutsanteckning',
    answers: 'Varför ni valde som ni gjorde, så att andra kan förstå och lära.',
    tip: 'Skriv vad ni trodde innan, vad ni såg, vad som ändrades och vad ni gör härnäst.',
    why: 'Strukturerade återblickar efter verkliga händelser har stöd i forskning om teamreflektion. Anteckningen återanvänds vid avslut och i case.',
    exercise: ['Ta fem minuter i slutet av mötet där beslutet fattades.', 'Fyll i de fyra delarna tillsammans.', 'Om er bild av problemet ändrades: skriv den nya formuleringen.'],
    template: ['Vad trodde vi', 'Vad såg vi', 'Vad ändrades', 'Vad gör vi härnäst'],
    evidence: [{ text: 'Metaanalys om teamreflektion och debriefing.', url: 'https://pubmed.ncbi.nlm.nih.gov/23516804/' }],
    follows: 'Om anteckningarna används igen i nästa fråga.',
    quiz: { q: 'Vilka fyra delar har en beslutsanteckning?', options: ['Mål, budget, tidplan, risker', 'Vad vi trodde, vad vi såg, vad som ändrades, vad vi gör härnäst', 'Problem, lösning, ansvarig, datum'], correct: 1, explain: 'Att skriva vad man trodde innan gör lärandet synligt. Det är det som gör anteckningen användbar för nästa person.' },
    for: ['ledare', 'chef', 'samordnare'],
  },
  {
    id: 'nytta',
    action: 'Bedöm nyttan',
    answers: 'Vem som får nytta, vem som bär kostnaden och vad ett införande kräver.',
    tip: 'Börja med en enkel värdehypotes. Gör en fullständig kalkyl först när ett beslut ska fattas.',
    why: 'Nyttan kan uppstå i en del av regionen medan kostnaden och förvaltningen hamnar i en annan. Det behöver synas tidigt.',
    exercise: ['Skriv vem som får nytta och hur det märks.', 'Skriv vem som bär kostnaden och arbetet.', 'Lista vad ett införande skulle kräva av förvaltning och specialister.'],
    template: ['Nytta för vem', 'Kostnad för vem', 'Vad ett införande kräver', 'Osäkerheter'],
    evidence: [{ text: 'Värdemodellen: genomförandeanalys och nyttokalkyl (SKR).', url: 'https://skr.se/halsaochsjukvard/implementeringavinnovationerivarden/nyttoochgenomforandekalkylforinnovationerivarden/genomforandeanalysochnyttokalkylforinnovationer.9410.html' }],
    follows: 'Om införandebeslutet fattades med underlaget.',
    quiz: { q: 'När behövs en fullständig nyttokalkyl?', options: ['Innan ni gör den första intervjun', 'När ett beslut om införande ska fattas', 'Aldrig, en känsla räcker'], correct: 1, explain: 'Tidigt räcker en enkel värdehypotes. En fullständig kalkyl kostar tid och blir bättre när ni vet mer.' },
    for: ['chef', 'samordnare'],
  },
  {
    id: 'oversikt',
    action: 'Förbered ett införandebeslut',
    answers: 'Om ett test räcker som underlag för att införa brett.',
    tip: 'Ett test kan ge ett bra svar på en avgränsad fråga utan att räcka för ett brett införande.',
    why: 'Användning, effekt, kostnad och oönskade följder behöver bedömas på den nivå där beslutet ska gälla.',
    exercise: ['Vem äger nyttan?', 'Vad vet vi om användning, effekt och oönskade följder?', 'Vilken finansiering och förvaltning krävs?', 'Vilka specialistbesked behövs?'],
    template: ['Nyttoägare', 'Kunskapsläge', 'Förvaltning och finansiering', 'Specialistbesked', 'Beslutsfattare'],
    evidence: [{ text: 'MRC:s ramverk för komplexa interventioner.', url: 'https://www.bmj.com/content/374/bmj.n2061.full' }],
    follows: 'Om beslutet fattades på rätt nivå.',
    quiz: { q: 'Ett test på en enhet gick bra. Räcker det för att införa i hela regionen?', options: ['Ja, om resultatet var tydligt', 'Inte alltid. Användning, effekt, kostnad och följder behöver bedömas där beslutet ska gälla', 'Ja, om chefen vill'], correct: 1, explain: 'Ett test svarar på en avgränsad fråga. Ett brett införande kräver underlag på den nivå där beslutet gäller.' },
    for: ['chef', 'samordnare'],
  },
  {
    id: 'premortem',
    action: 'Gör en förhandsobduktion',
    answers: 'Vad som kan gå fel, innan det händer.',
    tip: 'Tänk er att testet har misslyckats. Skriv varför det gick så.',
    why: 'Att föreställa sig att något redan har hänt gör det lättare att se orsaker. Det ger också den tystaste i rummet en ursäkt att säga det som ingen vill säga.',
    exercise: ['Säg: det är tre månader senare och testet misslyckades.', 'Alla skriver i tysthet ner orsaker i fem minuter.', 'Gå laget runt, en orsak i taget.', 'Välj de två viktigaste och gör något åt dem nu.'],
    template: ['Det gick fel för att', 'Hur troligt', 'Vad vi gör nu', 'Vem'],
    evidence: [{ text: 'Klein (2007), förhandsobduktion. Mitchell, Russo och Pennington (1989): att föreställa sig ett utfall som redan inträffat ger fler förklaringar.' }],
    follows: 'Om ni ändrade något i planen efteråt.',
    quiz: { q: 'Hur inleds en förhandsobduktion?', options: ['Vi listar allt som kan gå bra', 'Vi tänker oss att det redan har misslyckats och skriver varför', 'Vi frågar chefen vad hen tror'], correct: 1, explain: 'Att utgå från att misslyckandet redan har skett gör det lättare att se och säga orsakerna.' },
    for: ['ledare', 'chef', 'samordnare'],
  },
  {
    id: 'omdaplan',
    action: 'Gör en om–då-plan',
    answers: 'Hur ett åtagande faktiskt blir av.',
    tip: 'Skriv när och var det ska göras: ”Om det är tisdag efter morgonmötet, då ringer jag tre resenärer.”',
    why: 'Planer som anger en konkret situation och en handling genomförs betydligt oftare än allmänna avsikter.',
    exercise: ['Välj ett åtagande som har stått still.', 'Skriv: Om (situation), då (handling).', 'Lägg in situationen i kalendern.'],
    template: ['Om', 'Då', 'Om något hindrar, då'],
    evidence: [{ text: 'Gollwitzer och Sheeran (2006), metaanalys av om–då-planer: medelstor till stor effekt på att mål blir av.' }],
    follows: 'Om åtagandet blev klart till sitt datum.',
    quiz: { q: 'Vilken formulering gör det mest troligt att åtagandet blir av?', options: ['Jag ska försöka intervjua några resenärer snart', 'Om det är tisdag efter morgonmötet, då ringer jag tre resenärer', 'Intervjuer är viktiga för oss'], correct: 1, explain: 'En konkret situation kopplad till en handling fungerar som en påminnelse när situationen uppstår.' },
    for: ['ledare', 'medarbetare', 'specialist'],
  },
  {
    id: 'styrdiagram',
    action: 'Följ data över tid',
    answers: 'Om en förändring verkligen gjorde skillnad.',
    tip: 'Mät varje vecka och rita en linje. Två mätpunkter, före och efter, kan lura er.',
    why: 'Allt varierar. Först när ni ser variationen över tid kan ni skilja en verklig förändring från slumpen.',
    exercise: ['Välj ett enkelt mått som redan finns, till exempel uteblivna besök per vecka.', 'Rita minst åtta veckor före testet.', 'Fortsätt rita under testet och markera när ni ändrade något.'],
    template: ['Mått', 'Var data finns', 'Vem ritar', 'Ändringar och datum'],
    evidence: [{ text: 'Benneyan, Lloyd och Plsek (2003): statistisk processtyrning för förbättringsarbete i vården.', url: 'https://qualitysafety.bmj.com/content/12/6/458' }],
    follows: 'Om beslutet byggde på data över tid.',
    quiz: { q: 'Uteblivna besök gick från 20 till 15 efter testet. Vad bör ni göra?', options: ['Konstatera att testet fungerade', 'Titta på hur måttet varierade vecka för vecka före och under testet', 'Avbryta, skillnaden är för liten'], correct: 1, explain: 'Utan att se den vanliga variationen går det inte att veta om 15 är en förändring eller en vanlig vecka.' },
    for: ['ledare', 'specialist', 'samordnare'],
  },
  {
    id: 'trygghet',
    action: 'Skapa trygghet att säga emot',
    answers: 'Hur teamet vågar säga att något inte fungerar.',
    tip: 'Fråga ”vad har vi missat?” och tacka för svaret, även när det är obekvämt.',
    why: 'Team där man vågar ta upp problem och misstag lär sig mer. Det är chefens och ledarens beteende som sätter tonen.',
    exercise: ['Börja nästa möte med att berätta om något du själv har haft fel om.', 'Fråga varje person: vad tror du att vi har missat?', 'Säg tack och skriv upp svaret utan att försvara dig.'],
    template: ['Vad vi har missat', 'Vem tog upp det', 'Vad vi gör'],
    evidence: [{ text: 'Edmondson (1999): psykologisk trygghet och lärande i arbetsgrupper.' }],
    follows: 'Om fler säger emot på mötena.',
    quiz: { q: 'Vad ökar mest chansen att teamet berättar om problem?', options: ['Att chefen själv berättar om något hen haft fel om och tackar för invändningar', 'Att problem rapporteras anonymt varje kvartal', 'Att bara goda resultat redovisas'], correct: 0, explain: 'Ledarens eget beteende visar om det är tryggt att säga emot.' },
    for: ['chef', 'ledare'],
  },
];

const BASE_PHASE = { ...CORE_PHASE, ...NEW_PHASE };
const BASE_METHODS: Method[] = [...CORE_METHODS.map((m) => ({ ...m, ...RICH[m.id] })), ...NEW_METHODS];

/** Metodkorten som visas: grundinnehållet med redaktörens ändringar. Uppdateras av setMethodEdits. */
export let METHODS: Method[] = BASE_METHODS;
export let METHOD_PHASE: Record<string, { phase: Phase; moment: string; anchor: 'atagande' | 'tester' | 'aterblick' | 'inforande' }> = BASE_PHASE;
export const BASE_METHOD_LIST: readonly Method[] = BASE_METHODS;
export const BASE_METHOD_PHASE = BASE_PHASE;

export const methodById = (id: string) => METHODS.find((m) => m.id === id);

const EMPTY_METHOD: Omit<Method, 'id'> = { action: '', answers: '', tip: '', why: '', exercise: [], template: [], evidence: [], follows: '', quiz: { q: '', options: [], correct: 0, explain: '' }, for: ['medarbetare', 'ledare'] };

/** Lägger redaktörens ändringar ovanpå grundinnehållet. Dolda kort visas inte, nya kort läggs sist. */
export function setMethodEdits(edits: import('../domain/types').ContentEdit[] = []): void {
  const mine = edits.filter((e) => e.kind === 'method');
  const byId = new Map(mine.map((e) => [e.targetId, e]));
  const apply = (m: Method): Method => {
    const e = byId.get(m.id);
    if (!e) return m;
    const f = e.fields as Partial<Record<keyof Method, unknown>>;
    return { ...m, ...Object.fromEntries(Object.entries(f).filter(([k]) => k in EMPTY_METHOD && k !== 'quiz' && k !== 'evidence')) } as Method;
  };
  const added = mine.filter((e) => e.isNew && !BASE_METHODS.some((m) => m.id === e.targetId)).map((e) => apply({ ...EMPTY_METHOD, id: e.targetId }));
  METHODS = [...BASE_METHODS, ...added].filter((m) => !byId.get(m.id)?.hidden).map(apply);
  const phases = { ...BASE_PHASE };
  for (const e of mine) {
    const ph = e.fields.phase as Phase | undefined; const mo = e.fields.moment as string | undefined;
    if (ph || mo) phases[e.targetId] = { phase: ph ?? phases[e.targetId]?.phase ?? 'forsta', moment: mo ?? phases[e.targetId]?.moment ?? '', anchor: phases[e.targetId]?.anchor ?? 'atagande' };
  }
  METHOD_PHASE = phases;
}
