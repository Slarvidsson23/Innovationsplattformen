// Hitta en kollega. Erfarenhet härleds ur det personer faktiskt har gjort i behoven,
// aldrig ur bedömningar. Bara personer som valt att synas visas, och pågående arbete
// visas med namn bara för den som redan har tillgång till behovet.

import type { Database, Need, Person, Preferences } from './types';
import { tests } from './stage2';
import { visibleInOverview } from './insights';

export interface Experience { label: string; needId: string; needTitle: string; theme: string; published: boolean; kind: 'test' | 'aterblick' | 'infor' | 'ledde' | 'besked' | 'specialist' }
export interface Colleague { person: Person; experiences: Experience[]; themes: string[] }

const published = (n: Need) => n.status === 'avslutad' && !!n.assignment?.nextTimeAnswer;

export function experiencesOf(db: Database, personId: string): Experience[] {
  const out: Experience[] = [];
  for (const n of db.needs) {
    if (n.status === 'utkast') continue;
    const base = { needId: n.id, needTitle: n.title, theme: n.theme, published: published(n) };
    for (const t of tests(n)) {
      if (t.ownerId === personId && (t.status === 'beslutat' || t.status === 'klart')) out.push({ ...base, kind: 'test', label: `Ledde ett test med förutsägelse: ${t.change.toLowerCase()}` });
    }
    if (n.decisions.some((d) => d.by === personId && d.kind === 'aterblick')) out.push({ ...base, kind: 'aterblick', label: 'Gjorde en återblick och prövade antagandet bakom arbetet' });
    if (n.decisions.some((d) => d.by === personId && d.kind === 'infor')) out.push({ ...base, kind: 'infor', label: 'Fattade ett införandebeslut efter vägvalet' });
    if (n.assignment?.localLeadId === personId && n.assignment.closure === 'avslutat') out.push({ ...base, kind: 'ledde', label: 'Ledde arbetet tills verksamheten tog över helt' });
    if (n.handovers.some((h) => h.toId === personId && (h.status === 'klar' || h.answer))) out.push({ ...base, kind: 'specialist', label: `Gav specialistbesked: ${n.handovers.find((h) => h.toId === personId && h.answer)?.question ?? ''}`.trim() });
  }
  return out;
}

/** Vad den som söker får se om en erfarenhet. */
export function visibleExperience(e: Experience, viewer: Person | null, db: Database): { text: string; link?: string } {
  const n = db.needs.find((x) => x.id === e.needId)!;
  if (e.published) return { text: `${e.label} (${e.needTitle})`, link: `/fall/${e.needId}` };
  if (visibleInOverview(n, viewer)) return { text: `${e.label} (${e.needTitle})`, link: `/behov/${e.needId}` };
  return { text: `${e.label.split(':')[0]}, inom ${e.theme.toLowerCase()}` };
}

export function colleagues(db: Database, viewerId: string, prefsOf: (id: string) => Preferences): Colleague[] {
  return db.people
    .filter((p) => p.id !== viewerId && prefsOf(p.id).findable)
    .map((p) => {
      const experiences = experiencesOf(db, p.id);
      return { person: p, experiences, themes: [...new Set(experiences.map((e) => e.theme))] };
    })
    .filter((c) => c.experiences.length > 0)
    .sort((a, b) => b.experiences.length - a.experiences.length);
}

export function matches(c: Colleague, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const hay = [c.person.name, c.person.title, c.person.unit, ...c.themes, ...c.experiences.flatMap((e) => [e.label, e.published ? e.needTitle : ''])].join(' ').toLowerCase();
  return q.split(/\s+/).every((w) => hay.includes(w));
}
