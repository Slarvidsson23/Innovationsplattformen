// Färger för kategorier och taggar. Samma värde får alltid samma färg, i listor, filter, tavlor och kartor.
// Paletten är vald för att fungera med Region Uppsalas liljeröd och har mörk text på ljus botten (kontrast > 4.5:1).

export interface Hue { bg: string; ink: string; dot: string; line: string }

export const PALETTE: Hue[] = [
  { bg: '#f6e8ef', ink: '#5c0c3c', dot: '#9e1863', line: '#e9c6d8' }, // liljeröd
  { bg: '#e6eef8', ink: '#123c6b', dot: '#2d6db5', line: '#c6d8ef' }, // blå
  { bg: '#e3f2ef', ink: '#0f4a40', dot: '#1a8a76', line: '#bfe2da' }, // grönblå
  { bg: '#fbf0dc', ink: '#5e3d00', dot: '#c48a12', line: '#f0dbb0' }, // bärnsten
  { bg: '#eee8f7', ink: '#3b2366', dot: '#7350b0', line: '#d8cbee' }, // violett
  { bg: '#fde9e1', ink: '#6e2610', dot: '#d1572b', line: '#f6cbb9' }, // tegel
  { bg: '#e7f3ea', ink: '#1f4d2c', dot: '#3c8b51', line: '#c7e3cf' }, // grön
  { bg: '#ececec', ink: '#2b2b2b', dot: '#6b6b6b', line: '#d6d6d6' }, // grå
];

/** Fasta färger för kända värden, så att de är stabila mellan sidor. */
const FIXED: Record<string, number> = {
  // Teman
  'Tillgänglighet': 1, 'Frigöra tid': 3, 'Delaktighet': 4, 'Arbetsmiljö': 6, 'Patientsäkerhet': 5, 'Hållbarhet': 2,
  // Förvaltningar
  'Ledningskontoret': 0, 'Akademiska sjukhuset': 1, 'Lasarettet i Enköping': 2, 'Nära vård och hälsa': 6, 'Folktandvården': 4,
  'Trafik och samhälle': 3, 'Fastighet och service': 7, 'Kultur och bildning': 5,
  // Processteg
  'beskriv': 7, 'besked': 3, 'forsta': 1, 'testa': 4, 'besluta': 0, 'infora': 2, 'sprida': 6,
};

function hash(s: string): number { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }

export function hueFor(value: string): Hue {
  return PALETTE[FIXED[value] ?? hash(value) % PALETTE.length];
}

/** CSS-variabler för en tagg eller en kolumn med samma färg. */
export function tagStyle(value: string): Record<string, string> {
  const h = hueFor(value);
  return { '--tag-bg': h.bg, '--tag-ink': h.ink, '--tag-dot': h.dot, '--tag-line': h.line };
}
