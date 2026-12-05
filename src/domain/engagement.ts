// Spelinslag och engagemang (etapp 4). Alla är hypoteser som prövas i liten skala.
// De förstärker framsteg i verkligt arbete. Inga poäng, topplistor, svitar eller förlustmekanik.

import type { Database, Need, Person } from './types';
import { DomainError, addDays, isPast, todayISO, uid } from './util';
import { roleOf } from './access';
import { tests } from './stage2';
import { experiencesOf } from './colleagues';
import { isUnanswered } from './handover';

export interface Milestone { text: string; at: string; observation?: string }

/** Milstolpar härleds ur händelser i behovet. Inga mätare som får ett behov att se moget ut. */
export function milestonesOf(n: Need): Milestone[] {
  const out: Milestone[] = [...n.milestones];
  const add = (text: string, at?: string) => { if (at && !out.some((m) => m.text === text)) out.push({ text, at }); };
  const interview = n.commitments.find((c) => c.status === 'klart' && /intervju|samtal|prata/i.test(c.what));
  if (interview) add('Första intervjun gjord', interview.due ?? n.createdAt);
  const confirmed = n.handovers.flatMap((h) => h.history.filter((e) => e.action === 'bekrafta')).sort((a, b) => a.at.localeCompare(b.at))[0];
  add('Första bekräftade överlämningen', confirmed?.at);
  const decided = tests(n).filter((t) => t.status === 'beslutat').sort((a, b) => (a.decidedAt ?? '').localeCompare(b.decidedAt ?? ''));
  if (decided[0]) add('Första testet genomfört och beslutat', decided[0].decidedAt);
  const stop = decided.find((t) => t.decision === 'avsluta');
  if (stop) add('Välgrundat beslut att avsluta', stop.decidedAt);
  const infor = n.decisions.find((d) => d.kind === 'infor');
  if (infor) add('Införandebeslut fattat', infor.at);
  const reframe = n.decisions.find((d) => d.doubleLoop === 'ompröva');
  if (reframe) add('Ett antagande omprövat', reframe.at);
  return out.sort((a, b) => a.at.localeCompare(b.at));
}

// ---------- Erkännande mellan kollegor ----------

export function thank(n: Need, fromId: string, toId: string, forWhat: string, now = new Date()): Need {
  if (!roleOf(n, fromId)) throw new DomainError('Du deltar inte i behovet.');
  if (fromId === toId) throw new DomainError('Tacka någon annan för deras bidrag.');
  if ((n.thanks ?? []).some((t) => t.fromId === fromId && t.toId === toId && t.for === forWhat)) throw new DomainError('Du har redan tackat för det här.');
  return { ...n, thanks: [...(n.thanks ?? []), { id: uid('tack'), fromId, toId, for: forWhat, at: now.toISOString() }] };
}

// ---------- Utmaningar som teamet väljer ----------

export const CHALLENGE_IDEAS = [
  'Intervjua tre berörda den här månaden',
  'Skriv en förutsägelse innan nästa möte',
  'Gör en återblick efter nästa beslut',
  'Fråga en kollega som gjort något liknande',
  'Följ en person genom hela flödet en gång',
];

export function chooseChallenge(n: Need, personId: string, text: string, days = 30, now = new Date()): Need {
  const r = roleOf(n, personId);
  if (r !== 'helhetsagare' && r !== 'lokal') throw new DomainError('Teamet väljer sina egna utmaningar: helhetsägaren eller den lokala arbetsledaren.');
  if ((n.challenges ?? []).filter((c) => !c.doneAt && c.until >= todayISO(now)).length >= 2) throw new DomainError('Ni har redan två pågående utmaningar. Avsluta en först.');
  return { ...n, challenges: [...(n.challenges ?? []), { id: uid('utm'), text: text.trim(), until: addDays(todayISO(now), days), chosenBy: personId }] };
}

export function completeChallenge(n: Need, personId: string, id: string, now = new Date()): Need {
  if (!roleOf(n, personId)) throw new DomainError('Du deltar inte i behovet.');
  return { ...n, challenges: (n.challenges ?? []).map((c) => (c.id === id ? { ...c, doneAt: now.toISOString() } : c)) };
}

/** En utmaning som passerat sitt datum försvinner bara, utan skuld. */
export function openChallenges(n: Need, now = new Date()) {
  return (n.challenges ?? []).filter((c) => !c.doneAt && !isPast(c.until, now));
}

// ---------- Gemensamt mål för stödnätverket ----------

/** Målet gäller nätverket som helhet. Det visar aldrig vem som ligger efter. */
export function networkGoal(db: Database, now = new Date()) {
  const open = db.needs.filter((n) => n.status !== 'avslutad').flatMap((n) => n.handovers.filter((h) => h.status === 'skickad'));
  const late = open.filter((h) => isUnanswered(h, now)).length;
  return { text: 'Inga överlämningar står obekräftade längre än avtalat', open: open.length, late, met: late === 0 };
}

// ---------- Lärandemärken ----------

export interface Badge { id: string; label: string; from: string; needId: string; published: boolean }

const BADGE_LABEL: Record<string, string> = { test: 'Ledde ett test', aterblick: 'Prövade ett antagande', infor: 'Förberedde ett införande', ledde: 'Tog över arbetet helt', specialist: 'Gav ett specialistbesked' };

/** Lärandemärken kopplade till verkligt arbete. Synliga för personen själv. */
export function badgesOf(db: Database, person: Person): Badge[] {
  const seen = new Set<string>();
  return experiencesOf(db, person.id).flatMap((e) => {
    const key = `${e.kind}-${e.needId}`;
    if (seen.has(key)) return [];
    seen.add(key);
    return [{ id: key, label: BADGE_LABEL[e.kind], from: e.needTitle, needId: e.needId, published: e.published }];
  });
}

/** Metoder som personen ännu inte har använt visas som outforskade på upptäcktskartan. */
export function exploredMethods(db: Database, personId: string, practised: string[]): Set<string> {
  const kinds = new Set(experiencesOf(db, personId).map((e) => e.kind));
  const used = new Set(practised);
  if (kinds.has('test')) { used.add('test'); used.add('styrdiagram'); }
  if (kinds.has('aterblick')) used.add('beslutsanteckning');
  if (kinds.has('infor')) { used.add('oversikt'); used.add('nytta'); }
  const n = db.needs.filter((x) => x.participants.some((p) => p.personId === personId));
  if (n.some((x) => x.commitments.some((c) => c.ownerId === personId && c.status === 'klart' && /intervju|samtal|prata/i.test(c.what)))) used.add('intervju');
  if (n.some((x) => x.decisions.some((d) => d.by === personId))) used.add('beslutsanteckning');
  return used;
}
