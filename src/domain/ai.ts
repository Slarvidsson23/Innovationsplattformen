// AI-stöd i demonstrationen. Förslagen räknas fram med enkla regler och ordlikhet i webbläsaren,
// utan någon AI-tjänst och utan att text lämnar enheten. I drift kan samma gränssnitt använda en språkmodell
// som regionen har godkänt enligt Policy för digitalisering och AI. Personen avgör alltid.

import type { Database, Need } from './types';
import { similarity, tokens } from './insights';

export interface ThemeGuess { theme: string; why: string[] }

const THEMES: { theme: string; words: string[] }[] = [
  { theme: 'Tillgänglighet', words: ['boka', 'bokning', 'hitta', 'tid', 'telefon', 'kö', 'köer', 'information', 'digital', 'ombokning', 'byte', 'resenär', 'invånare', 'nå', 'kontakt'] },
  { theme: 'Frigöra tid', words: ['manuell', 'manuellt', 'dubbel', 'samma', 'frågor', 'administration', 'blankett', 'beställning', 'tar tid', 'ringer', 'flera gånger', 'onödig'] },
  { theme: 'Patientsäkerhet', words: ['patient', 'läkemedel', 'avvikelse', 'risk', 'skada', 'överrapport', 'skift', 'journal', 'missar', 'fel'] },
  { theme: 'Arbetsmiljö', words: ['personal', 'medarbetare', 'stress', 'arbetsmiljö', 'belastning', 'introduktion', 'nyanställd', 'schema'] },
  { theme: 'Delaktighet', words: ['unga', 'förening', 'medborgare', 'delta', 'inflytande', 'aktivitet', 'kultur', 'engagemang'] },
  { theme: 'Hållbarhet', words: ['energi', 'miljö', 'klimat', 'avfall', 'resurs', 'transporter', 'återbruk'] },
];

const text = (n: Pick<Need, 'title' | 'answers'>) => [n.title, ...Object.values(n.answers).map((a) => a.text)].join(' ').toLowerCase();

/** Föreslår tema utifrån orden i beskrivningen, med de ord som gav förslaget. */
export function suggestTheme(n: Pick<Need, 'title' | 'answers'>): ThemeGuess[] {
  const t = text(n);
  return THEMES.map((x) => ({ theme: x.theme, why: x.words.filter((w) => t.includes(w)) }))
    .filter((x) => x.why.length > 0).sort((a, b) => b.why.length - a.why.length).slice(0, 2);
}

/** Känner igen när ett behov beskrivs som en lösning, till exempel en app eller ett system. */
export function solutionLanguage(s: string): string | undefined {
  const m = s.match(/\b(vi behöver|vi vill ha|vi ska ha|köpa in|ta fram|bygga|införa) (en |ett |nytt |ny )?(app|appen|system|systemet|plattform|chattbot|ai|verktyg|portal|digital lösning|e-tjänst)\b/i);
  return m ? m[0] : undefined;
}

/** Liknande behov och fall som personen får se, med de ord de har gemensamt. */
export function similarTo(db: Database, draft: Need, canSee: (n: Need) => boolean, limit = 3) {
  return db.needs.filter((n) => n.id !== draft.id && n.status !== 'utkast' && canSee(n))
    .map((n) => ({ n, ...similarity(draft, n) })).filter((x) => x.score >= 0.08).sort((a, b) => b.score - a.score).slice(0, limit);
}

/** Kort sammanfattning inför besked, byggd av behovskortets egna ord. */
export function beskedSummary(n: Need): string[] {
  const a = (k: string) => (n.answers[k]?.unknown ? 'Det vet de inte ännu' : n.answers[k]?.text?.trim());
  const unknown = Object.entries(n.answers).filter(([, v]) => v.unknown).length;
  return [
    a('vem') ? `Berör: ${a('vem')}` : '',
    a('idag') ? `Idag: ${a('idag')}` : '',
    a('hjalp') ? `Vill ha hjälp med: ${a('hjalp')}` : '',
    unknown ? `${unknown} av sex frågor är ännu inte besvarade. Det talar för vägledning eller en kort utforskning först.` : 'Alla sex frågor är besvarade.',
    solutionLanguage(text(n)) ? 'Behovet är delvis beskrivet som en lösning. Fråga efter problemet bakom.' : '',
  ].filter(Boolean);
}

export const AI_NOTE = 'Tema, förvaltning och liknande behov räknas fram med regler i verktyget. Knapparna med AI använder Claude i demonstrationen, eller regionens godkända AI-tjänst. Text med personnummer skickas aldrig. Du avgör alltid.';
export { tokens };
