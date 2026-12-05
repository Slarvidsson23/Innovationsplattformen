// Vem står på tur, och vem behöver en påminnelse. Stödteamets arbetskö när behoven blir många.
// Rena funktioner: samma regler i demonstrationen och med server.

import type { Database, Need, Person } from './types';
import { addDays, DomainError } from './util';
import { BESKED_DAYS } from './actions';
import { coordinatorId, ownerId } from './access';

const dayOf = (iso: string) => iso.slice(0, 10);
const daysBetween = (a: string, b: string) => Math.round((Date.parse(dayOf(b) + 'T12:00:00Z') - Date.parse(dayOf(a) + 'T12:00:00Z')) / 86400000);

/** Efter så många påminnelser utan svar föreslås att frågan lyfts. */
export const ESCALATE_AFTER = 2;

export interface InflowItem { need: Need; due: string; daysLeft: number; claimedBy?: string; assessments: number }

/** Inflödet i den ordning det står på tur: närmast eller längst över beskedsfristen först. */
export function inflowQueue(db: Database, now = new Date()): InflowItem[] {
  const today = dayOf(now.toISOString());
  return db.needs.filter((n) => n.status === 'inskickat').map((n) => {
    const due = addDays(dayOf(n.submittedAt ?? n.createdAt), BESKED_DAYS);
    return { need: n, due, daysLeft: daysBetween(today, due), claimedBy: coordinatorId(n), assessments: (n.assessments ?? []).length };
  }).sort((a, b) => a.daysLeft - b.daysLeft || a.need.title.localeCompare(b.need.title, 'sv'));
}

export type FollowKind = 'overlamning' | 'lofte' | 'atagande' | 'beslut' | 'paus';
export const FOLLOW_LABEL: Record<FollowKind, string> = { overlamning: 'Obesvarad fråga', lofte: 'Utlovat svar', atagande: 'Åtagande efter datum', beslut: 'Beslut som väntar', paus: 'Paus att ompröva' };

export interface FollowItem {
  key: string; kind: FollowKind; need: Need; text: string;
  /** Den som behöver göra något. */
  personId: string;
  due: string; daysLate: number;
  reminders: { at: string; by: string; escalatedTo?: string }[];
  ref: { handoverId?: string; commitmentId?: string };
  /** Sant när påminnelserna inte har hjälpt och frågan bör lyftas. */
  escalate: boolean;
}

/** Allt som har passerat sitt datum, med flest dagar sent först. Visar kapacitet, inte vem som är långsam. */
export function followUpQueue(db: Database, now = new Date()): FollowItem[] {
  const today = dayOf(now.toISOString());
  const out: FollowItem[] = [];
  for (const n of db.needs) {
    // Med server ser stödteamet bara en anonym sammanfattning av behov de inte själva samordnar. De ingår inte i kön.
    if (n.status === 'utkast' || n.status === 'avslutad' || (n._access && n._access !== 'full')) continue;
    for (const h of n.handovers) {
      const due = h.status === 'skickad' ? h.due : h.status === 'bekraftad' ? h.confirmedDue : undefined;
      if (!due || due >= today) continue;
      const reminders = h.history.filter((e) => e.action === 'paminnelse').map((e) => ({ at: e.at, by: e.by, escalatedTo: e.text?.startsWith('lyft:') ? e.text.slice(5) : undefined }));
      out.push({ key: `h:${h.id}`, kind: h.status === 'skickad' ? 'overlamning' : 'lofte', need: n, text: h.question, personId: h.toId, due, daysLate: daysBetween(due, today), reminders, ref: { handoverId: h.id }, escalate: reminders.filter((r) => !r.escalatedTo).length >= ESCALATE_AFTER && !reminders.some((r) => r.escalatedTo) });
    }
    for (const c of n.commitments) {
      if (!c.ownerId || !c.due || c.status === 'klart' || c.status === 'avbrutet' || c.due >= today) continue;
      const reminders = c.reminders ?? [];
      out.push({ key: `c:${c.id}`, kind: 'atagande', need: n, text: c.what, personId: c.ownerId, due: c.due, daysLate: daysBetween(c.due, today), reminders, ref: { commitmentId: c.id }, escalate: reminders.filter((r) => !r.escalatedTo).length >= ESCALATE_AFTER && !reminders.some((r) => r.escalatedTo) });
    }
    if (n.nextDecision && n.nextDecision.due < today) out.push({ key: `b:${n.id}`, kind: 'beslut', need: n, text: n.nextDecision.what, personId: n.nextDecision.byId, due: n.nextDecision.due, daysLate: daysBetween(n.nextDecision.due, today), reminders: [], ref: {}, escalate: false });
    if (n.status === 'pausad' && n.pause && n.pause.until < today) out.push({ key: `p:${n.id}`, kind: 'paus', need: n, text: `Gäller villkoret fortfarande: ${n.pause.condition}?`, personId: n.pause.ownerId, due: n.pause.until, daysLate: daysBetween(n.pause.until, today), reminders: [], ref: {}, escalate: false });
  }
  return out.sort((a, b) => b.daysLate - a.daysLate);
}

/** Vem en fråga lyfts till: närmaste chef i samma enhet, annars den ansvariga chefen. */
export function escalationTarget(db: Database, item: FollowItem): Person | undefined {
  const p = db.people.find((x) => x.id === item.personId);
  const chefs = db.people.filter((x) => x.id !== p?.id && x.forvaltningId === p?.forvaltningId && x.enhet === p?.enhet && ['enhetschef', 'avdelningschef', 'verksamhetschef'].includes(x.level ?? ''));
  return chefs[0] ?? db.people.find((x) => x.id === ownerId(item.need) && x.id !== p?.id);
}

/** Lägger till en påminnelse, eller en lyft fråga, i behovet. */
export function addReminder(n: Need, item: Pick<FollowItem, 'ref'>, by: string, at: string, escalatedTo?: string): Need {
  if (item.ref.handoverId) {
    if (!n.handovers.some((h) => h.id === item.ref.handoverId)) throw new DomainError('Frågan finns inte längre.');
    return { ...n, handovers: n.handovers.map((h) => (h.id === item.ref.handoverId ? { ...h, history: [...h.history, { at, by, action: 'paminnelse', text: escalatedTo ? `lyft:${escalatedTo}` : undefined }] } : h)) };
  }
  if (item.ref.commitmentId) {
    if (!n.commitments.some((c) => c.id === item.ref.commitmentId)) throw new DomainError('Åtagandet finns inte längre.');
    return { ...n, commitments: n.commitments.map((c) => (c.id === item.ref.commitmentId ? { ...c, reminders: [...(c.reminders ?? []), { at, by, escalatedTo }] } : c)) };
  }
  throw new DomainError('Det går bara att påminna om frågor och åtaganden.');
}

/** Tar ett behov i inflödet, eller fördelar det till en kollega i stödteamet. */
export function claimNeed(n: Need, coordId: string): Need {
  if (n.status !== 'inskickat') throw new DomainError('Bara nya behov fördelas i inflödet.');
  const rest = n.participants.filter((p) => p.role !== 'samordnare' && !(p.personId === coordId && p.role === 'bidrag'));
  return { ...n, participants: [...rest, { personId: coordId, role: 'samordnare' }] };
}
