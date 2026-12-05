// Tjänstens process från behov till spridning. Används av processkartan, behovets stegvisare och filtren.
// Varje steg har en ägare, metoder, platsen i verktyget och förankringen i styrdokumenten.

import type { Need } from '../domain/types';
import { tests } from '../domain/stage2';

export type ProcessStep = 'beskriv' | 'besked' | 'forsta' | 'testa' | 'besluta' | 'infora' | 'sprida';
export type Lane = 'verksamheten' | 'stodet' | 'specialister' | 'ledningen';
export type Involvement = 'leder' | 'stodjer' | 'vid_behov';

export interface StepDef {
  id: ProcessStep;
  n: number;
  label: string;
  question: string;
  what: string;
  done: string;
  icon: 'pen' | 'flag' | 'search' | 'spark' | 'check' | 'hub' | 'map';
  lanes: Partial<Record<Lane, Involvement>>;
  methods: string[];
  tool: { label: string; to: string };
  styr: { doc: string; text: string }[];
}

export const LANE_LABEL: Record<Lane, string> = {
  verksamheten: 'Verksamheten', stodet: 'Region Uppsala Innovation', specialister: 'Stödfunktioner', ledningen: 'Ledningen',
};
export const INVOLVEMENT_LABEL: Record<Involvement, string> = { leder: 'Leder', stodjer: 'Stödjer', vid_behov: 'Vid behov' };

export const STEPS: StepDef[] = [
  {
    id: 'beskriv', n: 1, label: 'Beskriv behovet', question: 'Vem har problemet, och vad vet vi?', icon: 'pen',
    what: 'Den som ser problemet beskriver det med egna ord i sex frågor. Det går bra att svara Det vet vi inte ännu.',
    done: 'Behovet är inskickat till mottagningen.',
    lanes: { verksamheten: 'leder' }, methods: [],
    tool: { label: 'Beskriv ett behov', to: '/guide?ny=1' },
    styr: [{ doc: 'innovationsstrategi', text: 'Innovation ska vara behovsdriven.' }],
  },
  {
    id: 'besked', n: 2, label: 'Få besked', question: 'Vilket stöd passar, och vem äger nästa steg?', icon: 'flag',
    what: 'Mottagningen bedömer behovet mot fem kriterier och lämnar besked inom en vecka: vägledning, vägvisning, coachning, paus eller inget stöd.',
    done: 'Ett besked med en namngiven ägare av nästa steg.',
    lanes: { stodet: 'leder', verksamheten: 'stodjer', specialister: 'vid_behov' }, methods: [],
    tool: { label: 'Inflödet i Samordning', to: '/samordning' },
    styr: [
      { doc: 'innovationsstrategi', text: 'Stödet anpassas efter verksamheternas behov, inte tvärtom.' },
      { doc: 'regionplan', text: 'Strategisk koppling till regionens mål är ett av kriterierna.' },
    ],
  },
  {
    id: 'forsta', n: 3, label: 'Förstå problemet', question: 'Vad händer egentligen, och för vem?', icon: 'search',
    what: 'Teamet pratar med dem som berörs om den senaste gången det hände, och prövar sin bild mot motexempel.',
    done: 'En formulering av problemet som teamet tror på, och ett förslag till första test.',
    lanes: { verksamheten: 'leder', stodet: 'stodjer' }, methods: ['intervju'],
    tool: { label: 'Intervjua dem som berörs', to: '/metod/intervju' },
    styr: [{ doc: 'innovationsstrategi', text: 'Hela kedjan från behov till implementering och utvärdering.' }],
  },
  {
    id: 'testa', n: 4, label: 'Pröva i liten skala', question: 'Vad händer om vi ändrar något litet?', icon: 'spark',
    what: 'Ett litet, återkalleligt test med en förutsägelse som låses innan start, och mätpunkter varje vecka.',
    done: 'Ett dokumenterat resultat som går att jämföra med förutsägelsen.',
    lanes: { verksamheten: 'leder', stodet: 'stodjer', specialister: 'vid_behov' }, methods: ['premortem', 'test', 'styrdiagram'],
    tool: { label: 'Planera ett test', to: '/metod/test' },
    styr: [
      { doc: 'innovationsstrategi', text: 'Korta förbättringscykler och trygga testmiljöer.' },
      { doc: 'innovationsstrategi', text: 'Experiment får inte ske på bekostnad av patientsäkerhet eller evidens.' },
    ],
  },
  {
    id: 'besluta', n: 5, label: 'Besluta och lära', question: 'Vad betyder det vi såg?', icon: 'check',
    what: 'Teamet beslutar att fortsätta, justera, avsluta eller gå mot införande, och gör en kort återblick.',
    done: 'Ett beslut med motivering och en lärdom som andra kan hitta.',
    lanes: { verksamheten: 'leder', stodet: 'stodjer' }, methods: ['beslutsanteckning', 'trygghet'],
    tool: { label: 'Gör en återblick', to: '/metod/beslutsanteckning' },
    styr: [
      { doc: 'innovationsstrategi', text: 'Insatser som inte ger resultat avvecklas, och lärdomarna tas med.' },
      { doc: 'kvalitetspolicy', text: 'Mätning och uppföljning som grund för förbättring.' },
    ],
  },
  {
    id: 'infora', n: 6, label: 'Införa', question: 'Räcker det för att göra det till vardag?', icon: 'hub',
    what: 'Vägvalet besvarar fem frågor om nytta, kunskapsläge, finansiering, förvaltning och specialistbesked. Ledningen beslutar när fler enheter berörs.',
    done: 'Ett införandebeslut på rätt nivå, eller ett hinder som ledningen äger.',
    lanes: { verksamheten: 'leder', ledningen: 'leder', specialister: 'stodjer', stodet: 'stodjer' }, methods: ['nytta', 'oversikt'],
    tool: { label: 'Vägvalet inför införande', to: '/metod/oversikt' },
    styr: [
      { doc: 'innovationsstrategi', text: 'Förändringsledning kompletterar projektledning.' },
      { doc: 'innovationsstrategi', text: 'Viktiga behov hanteras i regionplan- och budgetprocessen.' },
    ],
  },
  {
    id: 'sprida', n: 7, label: 'Fortsätta själva och sprida', question: 'Kan nästa team använda det vi lärde oss?', icon: 'map',
    what: 'Stödet avslutas när verksamheten kan fortsätta själv. Fallet publiceras så att andra kan använda det som mall.',
    done: 'Ett fall i regionens casebank och en verksamhet som leder nästa förändring själv.',
    lanes: { verksamheten: 'leder', stodet: 'stodjer', ledningen: 'vid_behov' }, methods: [],
    tool: { label: 'Fall från regionen', to: '/fall' },
    styr: [
      { doc: 'innovationsstrategi', text: 'Spridning av innovationer.' },
      { doc: 'innovationsstrategi', text: 'Årlig sammanställning av Region Uppsala Innovation och förvaltningarna.' },
    ],
  },
];

export function step(id: ProcessStep): StepDef { return STEPS.find((s) => s.id === id)!; }

/** Var i processen ett behov befinner sig. Pausade behov räknas till besked, där de prövas igen. */
export function processStepOf(n: Need): ProcessStep {
  if (n.status === 'utkast') return 'beskriv';
  if (n.status === 'inskickat' || n.status === 'besked' || n.status === 'pausad') return 'besked';
  if (n.status === 'avslutad') return 'sprida';
  if (n.implementation) return 'infora';
  if (n.assignment?.closure === 'foreslaget' || n.assignment?.closure === 'avslutat') return 'sprida';
  const t = tests(n);
  if (t.some((x) => x.status === 'pagar' || x.status === 'planerat')) return 'testa';
  if (t.some((x) => x.status === 'klart' || x.status === 'beslutat')) return 'besluta';
  return 'forsta';
}

/** Ett lärsteg per arbetssteg: en kort lektion, ett verktyg och ett metodkort som hjälper i just det steget.
 *  Visas vid uppgiften i behovet, så att lärandet kommer när det behövs. */
export const LEARN_BY_STEP: Record<ProcessStep, { lesson: [string, string]; lessonTitle: string; tool?: string; toolName?: string; method: string; methodName: string; why: string }> = {
  beskriv: { lesson: ['grunderna', 'g1'], lessonTitle: 'Börja med problemet, inte lösningen', tool: 'problem', toolName: 'Från lösning till behov', method: 'intervju', methodName: 'Intervjua dem som berörs', why: 'Ett problem som är beskrivet utan lösning ger fler vägar framåt.' },
  besked: { lesson: ['grunderna', 'g2'], lessonTitle: 'Besked inom sju dagar', method: 'intervju', methodName: 'Intervjua dem som berörs', why: 'Vet du vad de olika beskeden betyder vet du vad du kan förvänta dig.' },
  forsta: { lesson: ['forsta', 'f1'], lessonTitle: 'Fråga om senaste gången', tool: 'intervjuguide', toolName: 'Intervjuguide', method: 'intervju', methodName: 'Intervjua dem som berörs', why: 'Tre samtal om en konkret händelse ger mer än en enkät.' },
  testa: { lesson: ['testa', 't2'], lessonTitle: 'Skriv förutsägelsen innan', tool: 'forhandsobduktion', toolName: 'Förhandsobduktion', method: 'test', methodName: 'Gör ett litet test', why: 'En förutsägelse som skrivs före testet gör att ni lär er av resultatet.' },
  besluta: { lesson: ['testa', 't4'], lessonTitle: 'Besluta och lära', tool: 'prioritering', toolName: 'Prioritering', method: 'beslutsanteckning', methodName: 'Gör en beslutsanteckning', why: 'Skriv ned vad ni trodde, såg och ändrade, så kan nästa team börja där ni slutade.' },
  infora: { lesson: ['chef', 'c2'], lessonTitle: 'Vägvalet för införande', tool: 'nyttokalkyl', toolName: 'Nyttokalkyl', method: 'oversikt', methodName: 'Följ data över tid', why: 'Ett införande håller om nyttan, kostnaden och ägarskapet är klara.' },
  sprida: { lesson: ['chef', 'c4'], lessonTitle: 'Sprid frågan, inte bara lösningen', tool: 'forandringsteori', toolName: 'Förändringsteori', method: 'spridning', methodName: 'Sprid det som fungerar', why: 'Nästa team har sällan samma problem. Dela frågan ni ställde och vad ni lärde er.' },
};
