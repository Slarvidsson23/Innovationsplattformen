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
}

export const METHODS: Method[] = [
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
  },
];

export const methodById = (id: string) => METHODS.find((m) => m.id === id);
