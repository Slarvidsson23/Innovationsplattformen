// Verktyg på plattformen: interaktiva mallar som ger en bild och en text, och som kan sparas i ett behov.
import type { IconName } from '../components/ui';

export type FieldKind = 'text' | 'long' | 'number' | 'lines' | 'rows';
export interface Column { id: string; label: string; kind: 'text' | 'select'; options?: string[] }
export interface ToolField { id: string; label: string; kind: FieldKind; help?: string; placeholder?: string; cols?: Column[]; unit?: string; preset?: string[] }
export type ToolView = 'problem' | 'stakeholders' | 'whys' | 'fishbone' | 'priority' | 'journey' | 'premortem' | 'benefit' | 'interview' | 'change';
export interface ToolDef { id: string; name: string; short: string; method?: string; icon: IconName; minutes: number; fields: ToolField[]; view: ToolView; ai?: string }

export type ToolData = Record<string, string | number | string[] | string[][]>;

const LH = ['Låg', 'Hög'];
const NIVA = ['Liten', 'Mellan', 'Stor'];

export const TOOLS: ToolDef[] = [
  { id: 'problem', name: 'Från lösning till behov', short: 'Gör om en idé om en lösning till en problemformulering som öppnar för fler vägar.', icon: 'pen', minutes: 10, view: 'problem', method: 'intervju',
    ai: 'Föreslå en problemformulering',
    fields: [
      { id: 'losning', label: 'Den lösning ni har tänkt på', kind: 'text', placeholder: 'Till exempel: en app för trafikstörningar' },
      { id: 'vem', label: 'Vem har problemet?', kind: 'text', placeholder: 'Till exempel: resenärer som ska byta vid en störning' },
      { id: 'situation', label: 'I vilken situation?', kind: 'text', placeholder: 'Till exempel: när en avgång ställs in på en mindre hållplats' },
      { id: 'behov', label: 'Vad behöver de kunna göra?', kind: 'text', placeholder: 'Till exempel: veta vilket byte som fortfarande fungerar' },
      { id: 'foljd', label: 'Vad händer i dag, och vad får det för följd?', kind: 'long' },
      { id: 'vetinte', label: 'Vad vet ni inte ännu?', kind: 'long' },
    ] },
  { id: 'intressenter', name: 'Intressentkarta', short: 'Vilka berörs, vilka kan påverka, och hur involverar ni dem?', icon: 'users', minutes: 15, view: 'stakeholders', method: 'intressentkarta',
    fields: [{ id: 'rader', label: 'Intressenter', kind: 'rows', cols: [{ id: 'namn', label: 'Intressent', kind: 'text' }, { id: 'berors', label: 'Hur berörs de', kind: 'text' }, { id: 'paverkan', label: 'Påverkan', kind: 'select', options: LH }, { id: 'intresse', label: 'Intresse', kind: 'select', options: LH }] }] },
  { id: 'femvarfor', name: 'Fem varför', short: 'Fråga varför tills ni når en orsak ni kan ändra.', icon: 'search', minutes: 10, view: 'whys', method: 'femvarfor',
    fields: [{ id: 'problem', label: 'Problemet, konkret', kind: 'text' }, { id: 'varfor', label: 'Varför? Ett svar per rad', kind: 'lines', help: 'Varje rad svarar på varför raden ovanför hände.' }, { id: 'atgard', label: 'Det vi kan ändra', kind: 'long' }] },
  { id: 'fiskben', name: 'Fiskbensdiagram', short: 'Sortera möjliga orsaker och markera dem ni har belägg för.', icon: 'grid', minutes: 20, view: 'fishbone', method: 'fiskben',
    fields: [{ id: 'problem', label: 'Problemet', kind: 'text' },
      ...['Människor', 'Metoder och rutiner', 'System och utrustning', 'Miljö och lokaler', 'Information', 'Organisation'].map((c, i) => ({ id: `k${i}`, label: c, kind: 'lines' as const, help: 'En orsak per rad. Skriv (belägg) efter de orsaker ni har sett.' }))] },
  { id: 'prioritering', name: 'Prioritering', short: 'Placera idéer efter nytta och insats. Börja med stor nytta och liten insats.', icon: 'target', minutes: 15, view: 'priority', method: 'prioritering',
    fields: [{ id: 'rader', label: 'Idéer', kind: 'rows', cols: [{ id: 'ide', label: 'Idé', kind: 'text' }, { id: 'nytta', label: 'Nytta', kind: 'select', options: NIVA }, { id: 'insats', label: 'Insats', kind: 'select', options: NIVA }] }] },
  { id: 'resa', name: 'Användarresa', short: 'Förloppet från den berördas håll, med var det blir svårt.', icon: 'route', minutes: 20, view: 'journey', method: 'anvandarresa',
    fields: [{ id: 'person', label: 'Vem och i vilken situation', kind: 'text' }, { id: 'rader', label: 'Steg', kind: 'rows', cols: [{ id: 'steg', label: 'Steg', kind: 'text' }, { id: 'gor', label: 'Vad personen gör', kind: 'text' }, { id: 'kanner', label: 'Hur det känns', kind: 'select', options: ['Bra', 'Okej', 'Svårt'] }, { id: 'vem', label: 'Vem i regionen', kind: 'text' }] }] },
  { id: 'forhandsobduktion', name: 'Förhandsobduktion', short: 'Föreställ er att testet misslyckats. Varför? Vad gör ni åt det nu?', icon: 'flag', minutes: 15, view: 'premortem', method: 'premortem',
    fields: [{ id: 'test', label: 'Testet', kind: 'text' }, { id: 'rader', label: 'Skäl till att det misslyckades', kind: 'rows', cols: [{ id: 'skal', label: 'Skäl', kind: 'text' }, { id: 'sannolikhet', label: 'Hur troligt', kind: 'select', options: ['Lite', 'Ganska', 'Mycket'] }, { id: 'atgard', label: 'Det gör vi nu', kind: 'text' }] }] },
  { id: 'nyttokalkyl', name: 'Nyttokalkyl', short: 'Tid och pengar som frigörs, kostnaden och när det betalar sig.', icon: 'chart', minutes: 10, view: 'benefit', method: 'nytta',
    fields: [
      { id: 'tillfallen', label: 'Hur många gånger per vecka händer det?', kind: 'number', unit: 'gånger' },
      { id: 'minuter', label: 'Hur många minuter sparas varje gång?', kind: 'number', unit: 'minuter' },
      { id: 'timkostnad', label: 'Kostnad per timme med sociala avgifter', kind: 'number', unit: 'kronor', help: 'Fråga en controller. Ofta mellan 400 och 700 kronor.' },
      { id: 'veckor', label: 'Arbetsveckor per år', kind: 'number', unit: 'veckor' },
      { id: 'engang', label: 'Engångskostnad', kind: 'number', unit: 'kronor' },
      { id: 'arlig', label: 'Kostnad per år efter införandet', kind: 'number', unit: 'kronor' },
      { id: 'annat', label: 'Nytta som inte går att räkna i kronor', kind: 'long' },
    ] },
  { id: 'intervjuguide', name: 'Intervjuguide', short: 'Gör en guide för samtal om en konkret händelse.', icon: 'book', minutes: 10, view: 'interview', method: 'intervju', ai: 'Föreslå följdfrågor',
    fields: [{ id: 'syfte', label: 'Vad vill ni förstå?', kind: 'text' }, { id: 'vem', label: 'Vilka pratar ni med?', kind: 'text' },
      { id: 'fragor', label: 'Frågor, en per rad', kind: 'lines', preset: ['Berätta om senaste gången det här hände.', 'Vad försökte du få gjort?', 'Vad kunde du se eller veta i stunden?', 'Vem behövde du fråga?', 'Vad gjorde du sedan?', 'Om du fick ändra en sak, vad skulle det vara?'] }] },
  { id: 'forandringsteori', name: 'Förändringsteori', short: 'Kedjan från mål till drivkrafter, idéer, antaganden och mått.', icon: 'hub', minutes: 30, view: 'change', method: 'forandringsteori',
    fields: [{ id: 'mal', label: 'Mål: vad, för vem, hur mycket och till när', kind: 'long' }, { id: 'drivkrafter', label: 'Det som driver målet', kind: 'lines' }, { id: 'ideer', label: 'Förändringsidéer att testa', kind: 'lines' }, { id: 'antaganden', label: 'Antaganden ni är minst säkra på', kind: 'lines' }, { id: 'matt', label: 'Mått', kind: 'lines' }] },
];

export const toolById = (id: string) => TOOLS.find((t) => t.id === id);

export function benefit(d: ToolData) {
  const n = (k: string) => Number(d[k] ?? 0) || 0;
  const hoursYear = (n('tillfallen') * n('minuter') * (n('veckor') || 44)) / 60;
  const kronorYear = hoursYear * n('timkostnad');
  const net = kronorYear - n('arlig');
  const payback = net > 0 ? n('engang') / net : Infinity;
  return { hoursYear, kronorYear, net, payback };
}

const rows = (v: unknown) => (Array.isArray(v) ? (v as string[][]).filter((r) => Array.isArray(r) && r.some((x) => x?.trim())) : []);
const lines = (v: unknown) => (Array.isArray(v) ? (v as string[]).filter((x) => x?.trim()) : typeof v === 'string' ? v.split('\n').filter((x) => x.trim()) : []);
const kr = (x: number) => `${Math.round(x).toLocaleString('sv-SE')} kronor`;

/** Resultatet som text, för att kopiera, skriva ut, ladda ned eller spara i ett behov. */
export function toolText(t: ToolDef, d: ToolData): string {
  const s = (k: string) => String(d[k] ?? '').trim();
  switch (t.view) {
    case 'problem': return [`${s('vem') || 'Någon'} behöver ${s('behov') || '…'} när ${s('situation') || '…'}.`, s('foljd') && `I dag: ${s('foljd')}`, s('vetinte') && `Vi vet inte ännu: ${s('vetinte')}`, s('losning') && `Lösningen vi först tänkte på: ${s('losning')}. Den är en möjlighet bland flera.`].filter(Boolean).join('\n\n');
    case 'whys': return [`Problem: ${s('problem')}`, ...lines(d.varfor).map((x, i) => `Varför ${i + 1}: ${x}`), `Det vi kan ändra: ${s('atgard')}`].join('\n');
    case 'fishbone': return [`Problem: ${s('problem')}`, ...t.fields.slice(1).map((f) => `${f.label}: ${lines(d[f.id]).join('; ') || '–'}`)].join('\n');
    case 'benefit': { const b = benefit(d); return [`Tid som frigörs: ${Math.round(b.hoursYear)} timmar per år`, `Värde: ${kr(b.kronorYear)} per år`, `Netto efter årlig kostnad: ${kr(b.net)} per år`, `Återbetalningstid: ${Number.isFinite(b.payback) ? `${b.payback.toFixed(1)} år` : 'betalar sig inte med dessa antaganden'}`, s('annat') && `Annan nytta: ${s('annat')}`].filter(Boolean).join('\n'); }
    case 'interview': return [`Syfte: ${s('syfte')}`, `Vi pratar med: ${s('vem')}`, '', ...lines(d.fragor ?? t.fields[2].preset).map((q, i) => `${i + 1}. ${q}`)].join('\n');
    case 'change': return [`Mål: ${s('mal')}`, `Drivkrafter: ${lines(d.drivkrafter).join('; ')}`, `Idéer: ${lines(d.ideer).join('; ')}`, `Antaganden: ${lines(d.antaganden).join('; ')}`, `Mått: ${lines(d.matt).join('; ')}`].join('\n');
    default: {
      const f = t.fields.find((x) => x.kind === 'rows')!;
      const head = t.fields.filter((x) => x.kind !== 'rows').map((x) => `${x.label}: ${s(x.id)}`);
      return [...head, ...rows(d[f.id]).map((r) => f.cols!.map((c, i) => `${c.label}: ${r[i] || '–'}`).join(' · '))].join('\n');
    }
  }
}

export { rows as toolRows, lines as toolLines };
