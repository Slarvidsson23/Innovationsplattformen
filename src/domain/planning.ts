// Kalender, tidslinje och inkorg: samma datum och frågor som i behoven, sorterade på tid och person.
import type { Database, Need } from './types';
import { roleOf, coordinatorId } from './access';
import { addDays } from './util';
import { BESKED_DAYS } from './actions';

export type ItemKind = 'atagande' | 'overlamning' | 'besked' | 'beslut' | 'test' | 'uppdrag' | 'paus';
export const KIND_LABEL: Record<ItemKind, string> = { atagande: 'Åtagande', overlamning: 'Svar på fråga', besked: 'Besked senast', beslut: 'Beslut', test: 'Test slutar', uppdrag: 'Stödet slutar', paus: 'Paus omprövas' };

export interface DatedItem { id: string; date: string; kind: ItemKind; title: string; need: Need; personId?: string; late: boolean; mine: boolean }

const day = (iso?: string) => (iso ? iso.slice(0, 10) : '');

/** Behov som räknas: mina, eller alla med full åtkomst för stödteamet. */
export function scopeNeeds(db: Database, me: string, scope: 'mina' | 'alla'): Need[] {
  const isCoord = !!db.people.find((p) => p.id === me)?.isCoordinator;
  return db.needs.filter((n) => n.status !== 'utkast' && n.status !== 'avslutad' && (!n._access || n._access === 'full')
    && (scope === 'alla' && isCoord ? true : !!roleOf(n, me) || n.authorId === me || coordinatorId(n) === me || n.handovers.some((h) => h.toId === me)));
}

export function datedItems(db: Database, me: string, scope: 'mina' | 'alla', today = day(new Date().toISOString())): DatedItem[] {
  const out: DatedItem[] = [];
  const push = (x: Omit<DatedItem, 'late' | 'mine'>, done = false) => { if (x.date) out.push({ ...x, late: !done && x.date < today, mine: x.personId === me }); };
  for (const n of scopeNeeds(db, me, scope)) {
    const recipientOnly = n._access === 'recipient' || (!roleOf(n, me) && n.handovers.some((h) => h.toId === me) && scope === 'mina');
    for (const h of n.handovers) {
      if (recipientOnly && h.toId !== me) continue;
      if (h.status === 'skickad' || h.status === 'bekraftad') push({ id: `h:${h.id}`, date: day(h.confirmedDue ?? h.due), kind: 'overlamning', title: h.question, need: n, personId: h.toId });
    }
    if (recipientOnly) continue;
    for (const c of n.commitments) if (c.due && c.status !== 'avbrutet') push({ id: `c:${c.id}`, date: day(c.due), kind: 'atagande', title: c.what, need: n, personId: c.ownerId ?? c.proposedOwnerId }, c.status === 'klart');
    if (n.status === 'inskickat') push({ id: `b:${n.id}`, date: addDays(day(n.submittedAt ?? n.createdAt), BESKED_DAYS), kind: 'besked', title: `Besked: ${n.title}`, need: n, personId: coordinatorId(n) });
    if (n.nextDecision) push({ id: `d:${n.id}`, date: day(n.nextDecision.due), kind: 'beslut', title: n.nextDecision.what, need: n, personId: n.nextDecision.byId });
    for (const t of n.tests ?? []) if (t.status === 'pagar' || t.status === 'planerat') push({ id: `t:${t.id}`, date: day(t.plannedEnd), kind: 'test', title: t.change, need: n, personId: t.ownerId });
    if (n.assignment && n.assignment.closure !== 'avslutat') push({ id: `u:${n.id}`, date: day(n.assignment.endDate), kind: 'uppdrag', title: `Stödet lämnas tillbaka: ${n.title}`, need: n, personId: n.assignment.localLeadId });
    if (n.status === 'pausad' && n.pause) push({ id: `p:${n.id}`, date: day(n.pause.until), kind: 'paus', title: `Ompröva pausen: ${n.pause.condition}`, need: n, personId: n.pause.ownerId });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

export interface GanttBar { kind: 'stod' | 'test' | 'paus'; start: string; end: string; label: string }
export interface GanttRow { need: Need; bars: GanttBar[]; marks: DatedItem[] }

export function ganttRows(db: Database, me: string, scope: 'mina' | 'alla', today = day(new Date().toISOString())): GanttRow[] {
  const items = datedItems(db, me, scope, today);
  return scopeNeeds(db, me, scope).filter((n) => n._access !== 'recipient').map((n) => {
    const bars: GanttBar[] = [];
    if (n.assignment && n.besked) bars.push({ kind: 'stod', start: day(n.besked.at), end: day(n.assignment.endDate), label: 'Stöd enligt överenskommelsen' });
    for (const t of n.tests ?? []) if (t.startedAt || t.createdAt) bars.push({ kind: 'test', start: day(t.startedAt ?? t.createdAt), end: day(t.decidedAt ?? t.plannedEnd), label: `Test: ${t.change}` });
    if (n.status === 'pausad' && n.pause) bars.push({ kind: 'paus', start: today, end: day(n.pause.until) > today ? day(n.pause.until) : today, label: `Paus: ${n.pause.condition}` });
    return { need: n, bars, marks: items.filter((x) => x.need.id === n.id && (x.kind === 'atagande' || x.kind === 'overlamning' || x.kind === 'beslut' || x.kind === 'besked')) };
  }).filter((r) => r.bars.length || r.marks.length);
}

/** Kalenderfil som kan läsas in i Outlook. Bara datum och rubriker, inga personuppgifter utöver det personen själv ser. */
export function toICS(items: DatedItem[], siteUrl: string): string {
  const esc = (s: string) => s.replace(/[\;,]/g, (m) => `\\${m}`).replace(/\n/g, '\\n');
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const ev = items.map((x) => {
    const d = x.date.replace(/-/g, ''); const next = addDays(x.date, 1).replace(/-/g, '');
    return ['BEGIN:VEVENT', `UID:${x.id}@innovationsplattformen`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${next}`, `SUMMARY:${esc(`${KIND_LABEL[x.kind]}: ${x.title}`)}`, `DESCRIPTION:${esc(`${x.need.title}\n${siteUrl}#/behov/${x.need.id}`)}`, 'END:VEVENT'].join('\r\n');
  });
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Region Uppsala//Innovationsplattformen//SV', 'CALSCALE:GREGORIAN', ...ev, 'END:VCALENDAR'].join('\r\n');
}

export interface InboxItem { id: string; kind: 'fraga' | 'kollega' | 'forslag' | 'besked' | 'notis'; at: string; title: string; detail: string; href: string; unread: boolean; eventId?: string }

/** Inkorgen: först det som behöver svar från personen, sedan notiserna. */
export function inbox(db: Database, me: string): InboxItem[] {
  const out: InboxItem[] = [];
  for (const n of db.needs) {
    for (const h of n.handovers) if (h.toId === me && (h.status === 'skickad' || h.status === 'bekraftad'))
      out.push({ id: `h:${h.id}`, kind: 'fraga', at: h.history[0]?.at ?? n.createdAt, title: h.question, detail: h.status === 'skickad' ? `Bekräfta eller svara inte nu eller inte vi. Svar önskas senast ${h.due}.` : `Du har lovat svar senast ${h.confirmedDue}.`, href: `/behov/${n.id}`, unread: h.status === 'skickad' });
    for (const c of n.commitments) if (c.proposedOwnerId === me && !c.ownerId && c.status === 'foreslaget')
      out.push({ id: `c:${c.id}`, kind: 'forslag', at: n.createdAt, title: c.what, detail: `Föreslaget åtagande i ”${n.title}”. Bekräfta eller föreslå någon annan.`, href: `/behov/${n.id}?till=atagande`, unread: true });
    if (n.besked && !n.beskedAck && (n.authorId === me || n.participants.some((p) => p.personId === me && p.role === 'helhetsagare')) && ['besked', 'pagar', 'pausad'].includes(n.status))
      out.push({ id: `b:${n.id}`, kind: 'besked', at: n.besked.at, title: `Besked: ${n.title}`, detail: 'Läs beskedet och ta emot det.', href: `/behov/${n.id}?till=besked`, unread: true });
  }
  for (const q of db.colleagueQuestions ?? []) if (q.toId === me && !q.answer)
    out.push({ id: `q:${q.id}`, kind: 'kollega', at: q.at, title: q.text, detail: `Fråga från en kollega om ${q.about}.`, href: '/kollegor', unread: true });
  for (const e of db.events) if (e.notify.includes(me))
    out.push({ id: `e:${e.id}`, kind: 'notis', at: e.at, title: e.text, detail: e.kind === 'paminnelse' ? 'Påminnelse' : 'Notis', href: e.href ?? (e.needId ? `/behov/${e.needId}` : '/idag'), unread: !e.read.includes(me), eventId: e.id });
  return out.sort((a, b) => Number(b.kind !== 'notis') - Number(a.kind !== 'notis') || (a.at < b.at ? 1 : -1));
}
