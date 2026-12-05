// GENERERAD av scripts/sync-functions.mjs från src/domain. Ändra i originalet och kör npm run sync:functions.
// Påminnelser. Samma regler används i webbläsaren (demonstrationen) och i serverns schemalagda funktion.
// Filen får bara importera typer, så att den kan kopieras till supabase/functions/_shared.

import type { AppEvent, Database } from './types.ts';

export interface Reminder { key: string; needId: string; href?: string; text: string; notify: string[] }

const day = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (iso: string, n: number) => { const d = new Date(iso.slice(0, 10) + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return day(d); };

/** Allt som ska påminnas om just nu. Nyckeln gör att varje påminnelse skickas en gång. */
export function dueReminders(db: Database, now = new Date()): Reminder[] {
  const today = day(now);
  const coords = db.people.filter((p) => p.isCoordinator).map((p) => p.id);
  const out: Reminder[] = [];
  for (const n of db.needs) {
    if (n.status === 'utkast' || n.status === 'avslutad') continue;
    if (n.status === 'inskickat' && n.submittedAt && addDays(n.submittedAt, 7) <= today) {
      out.push({ key: `besked-sent:${n.id}`, needId: n.id, text: `Besked på ”${n.title}” skulle ha lämnats senast ${addDays(n.submittedAt, 7)}.`, notify: coords });
    }
    for (const h of n.handovers) {
      if (h.status === 'skickad' && addDays(h.due, -2) === today) out.push({ key: `ov-snart:${h.id}`, needId: n.id, text: `Om två dagar vill ${nameOf(db, h.fromId)} ha svar på: ”${h.question}”.`, notify: [h.toId] });
      if (h.status === 'skickad' && h.due < today) out.push({ key: `ov-sen:${h.id}`, needId: n.id, text: `Fristen för ”${h.question}” har gått ut utan svar.`, notify: [h.toId, h.fromId] });
      if (h.status === 'bekraftad' && h.confirmedDue && h.confirmedDue < today) out.push({ key: `ov-lofte:${h.id}`, needId: n.id, text: `Du lovade svar på ”${h.question}” senast ${h.confirmedDue}.`, notify: [h.toId] });
    }
    for (const c of n.commitments) {
      if (!c.ownerId || !c.due || c.status === 'klart' || c.status === 'avbrutet') continue;
      if (addDays(c.due, -1) === today) out.push({ key: `at-imorgon:${c.id}`, needId: n.id, text: `I morgon: ${c.what}`, notify: [c.ownerId] });
      if (c.due < today) out.push({ key: `at-sen:${c.id}`, needId: n.id, text: `Datumet har passerat: ${c.what}. Klart, nytt datum eller avbryt?`, notify: [c.ownerId] });
    }
    if (n.status === 'pausad' && n.pause && n.pause.until <= today) {
      out.push({ key: `paus:${n.id}:${n.pause.until}`, needId: n.id, text: `Pausen för ”${n.title}” har nått sitt datum. Gäller villkoret fortfarande: ${n.pause.condition}?`, notify: [n.pause.ownerId] });
    }
    if (n.nextDecision && addDays(n.nextDecision.due, -2) === today) {
      out.push({ key: `beslut:${n.id}:${n.nextDecision.due}`, needId: n.id, text: `Om två dagar ska du besluta: ${n.nextDecision.what}`, notify: [n.nextDecision.byId] });
    }
  }
  const sent = new Set(db.events.filter((e) => e.key).map((e) => e.key));
  return out.filter((r) => !sent.has(r.key) && r.notify.length > 0);
}

function nameOf(db: Database, id: string) { return db.people.find((p) => p.id === id)?.name ?? 'någon'; }

export function toEvents(rs: Reminder[], now = new Date()): AppEvent[] {
  return rs.map((r) => ({ id: `p-${r.key}`, at: now.toISOString(), actorId: 'system', needId: r.needId, href: r.href, text: r.text, notify: [...new Set(r.notify)], read: [], kind: 'paminnelse', key: r.key }));
}
