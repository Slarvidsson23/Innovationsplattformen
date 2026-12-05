// Logg, gallring och de registrerades rättigheter i demonstrationen.
// Med server gör databasen samma sak med triggrar och funktioner (supabase/migrations).

import type { Approval, AuditEntry, Database, Gallring, Need, SignupPolicy } from './types';
import { DomainError } from './util';

export const DEFAULT_GALLRING: Gallring = { utkastManader: 12, notiserManader: 24, loggManader: 36 };

function changedKeys(a: object, b: object): string[] {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...keys].filter((k) => JSON.stringify((a as Record<string, unknown>)[k]) !== JSON.stringify((b as Record<string, unknown>)[k])).sort();
}

let seq = 0;
const entry = (actor: string, tabell: string, rad: string, handling: AuditEntry['handling'], falt: string[] = [], beskrivning = '', at = new Date().toISOString()): AuditEntry =>
  ({ id: `a${Date.now().toString(36)}${(seq++).toString(36)}`, at, actor, tabell, rad, handling, falt, beskrivning });

/** Loggrader för det som ändrats mellan två versioner. Samma regler som databasens trigger. */
export function auditEntries(prev: Database, next: Database, actor: string): AuditEntry[] {
  const out: AuditEntry[] = [];
  const before = new Map(prev.needs.map((n) => [n.id, n]));
  for (const n of next.needs) {
    const p = before.get(n.id);
    if (p === n) continue;
    if (!p) { out.push(entry(actor, 'needs', n.id, 'skapad', [], `Status ${n.status}`)); continue; }
    const f = changedKeys(p, n);
    if (f.length) out.push(entry(actor, 'needs', n.id, 'andrad', f, p.status !== n.status ? `Status ${p.status} → ${n.status}` : ''));
  }
  const ids = new Set(next.needs.map((n) => n.id));
  for (const p of prev.needs) if (!ids.has(p.id)) out.push(entry(actor, 'needs', p.id, 'borttagen'));
  const people = new Map(prev.people.map((x) => [x.id, x]));
  for (const x of next.people) {
    const p = people.get(x.id);
    if (!p || p === x) continue;
    const roll = [!!p.isCoordinator !== !!x.isCoordinator ? `${x.isCoordinator ? 'Fick' : 'Förlorade'} rollen mottagning` : '', !!p.isEditor !== !!x.isEditor ? `${x.isEditor ? 'Fick' : 'Förlorade'} rollen redaktör` : '', !!p.isAdmin !== !!x.isAdmin ? `${x.isAdmin ? 'Fick' : 'Förlorade'} rollen administratör` : ''].filter(Boolean).join(', ');
    out.push(entry(actor, 'profiles', x.id, roll ? 'roll' : 'andrad', changedKeys(p, x), roll));
  }
  // Delat innehåll: signaler, utmaningsfrågor, scenarier och redaktörens ändringar.
  const shared: [keyof Database, string][] = [['externalSignals', 'Signal'], ['challenges', 'Utmaningsfråga'], ['scenarios', 'Scenario'], ['contentEdits', 'Innehåll']];
  for (const [k, label] of shared) {
    const a = (prev[k] ?? []) as { id: string }[]; const b = (next[k] ?? []) as { id: string }[];
    if (a === b) continue;
    const old = new Map(a.map((x) => [x.id, x]));
    for (const x of b) { const o = old.get(x.id); if (!o) out.push(entry(actor, 'shared_items', x.id, 'skapad', [], label)); else if (o !== x) { const f = changedKeys(o, x); if (f.length) out.push(entry(actor, 'shared_items', x.id, 'andrad', f, label)); } }
    const ids = new Set(b.map((x) => x.id));
    for (const x of a) if (!ids.has(x.id)) out.push(entry(actor, 'shared_items', x.id, 'borttagen', [], label));
  }
  return out;
}

/** Loggrad när ett behovskort lämnas ut som allmän handling. */
export function disclosureEntry(actor: string, needId: string, note: string): AuditEntry {
  return entry(actor, 'needs', needId, 'utlamnad', [], note);
}

export function withAudit(prev: Database, next: Database, actor: string): Database {
  const rows = auditEntries(prev, next, actor);
  return rows.length ? { ...next, audit: [...(next.audit ?? []), ...rows] } : next;
}

const monthsAgo = (now: Date, m: number) => { const d = new Date(now); d.setMonth(d.getMonth() - m); return d.toISOString(); };
const lastChange = (n: Need) => [n.createdAt, ...n.formulations.map((f) => f.at)].sort().at(-1) ?? n.createdAt;

/** Gallring: gamla utkast, notiser och loggrader. Inskickade behov och diariet gallras aldrig här. */
export function gallra(db: Database, by: string, now = new Date()): { db: Database; counts: { utkast: number; notiser: number; logg: number } } {
  const g = db.gallring ?? DEFAULT_GALLRING;
  const needs = db.needs.filter((n) => !(n.status === 'utkast' && lastChange(n) < monthsAgo(now, g.utkastManader)));
  const events = db.events.filter((e) => e.at >= monthsAgo(now, g.notiserManader));
  const audit = (db.audit ?? []).filter((a) => a.at >= monthsAgo(now, g.loggManader));
  const counts = { utkast: db.needs.length - needs.length, notiser: db.events.length - events.length, logg: (db.audit ?? []).length - audit.length };
  const row = entry(by, 'gallring', now.toISOString().slice(0, 10), 'gallrad', [], `${counts.utkast} utkast, ${counts.notiser} notiser och ${counts.logg} loggrader gallrade`, now.toISOString());
  return { db: { ...db, needs, events, audit: [...audit, row] }, counts };
}

/** Registerutdrag: allt verktyget har om personen, i maskinläsbar form. */
export function exportMyData(db: Database, me: string) {
  const p = db.people.find((x) => x.id === me);
  return {
    utdrag: new Date().toISOString(),
    profil: p ? { ...p, isAdmin: undefined } : null,
    installningar: db.preferences[me] ?? null,
    behov: db.needs.filter((n) => n.authorId === me || n.participants.some((x) => x.personId === me) || n.handovers.some((h) => h.toId === me)),
    notiser: db.events.filter((e) => e.notify.includes(me) || e.actorId === me),
    fragor: (db.colleagueQuestions ?? []).filter((q) => q.fromId === me || q.toId === me),
    logg: (db.audit ?? []).filter((a) => a.actor === me).map(({ at, tabell, handling, falt }) => ({ at, tabell, handling, falt })),
  };
}

/** Borttaget konto: namnet ersätts, inställningar och utkast tas bort. Inskickade behov finns kvar som allmänna handlingar. */
export function deleteAccount(db: Database, me: string): Database {
  const p = db.people.find((x) => x.id === me);
  if (!p) throw new DomainError('Personen finns inte.');
  if (p.isAdmin && db.people.filter((x) => x.isAdmin).length <= 1) throw new DomainError('Du är den enda administratören. Ge rollen till någon annan först.');
  const { [me]: _gone, ...preferences } = db.preferences; void _gone;
  return {
    ...db,
    preferences,
    needs: db.needs.filter((n) => !(n.authorId === me && n.status === 'utkast')),
    people: db.people.map((x) => (x.id === me ? { ...x, name: 'Borttagen användare', initials: '–', title: '', enhet: undefined, jobTitle: undefined, stodrollId: undefined, supportActorId: undefined, isCoordinator: false, isAdmin: false } : x)),
    themeWatches: Object.fromEntries(Object.entries(db.themeWatches ?? {}).map(([t, ids]) => [t, ids.filter((x) => x !== me)])),
    audit: [...(db.audit ?? []), entry(me, 'profiles', me, 'konto_borttaget', [], 'Kontot togs bort på personens begäran')],
  };
}

export function setRolesLocal(db: Database, by: string, person: string, roles: { isCoordinator: boolean; isAdmin: boolean; isEditor?: boolean }): Database {
  if (!db.people.find((x) => x.id === by)?.isAdmin) throw new DomainError('Bara administratörer ger roller.');
  if (person === by && !roles.isAdmin && db.people.filter((x) => x.isAdmin).length <= 1) throw new DomainError('Det måste finnas minst en administratör.');
  return { ...db, people: db.people.map((x) => (x.id === person ? { ...x, ...roles } : x)) };
}

/** Godkänn, neka eller sätt en registrering att vänta. Bara administratörer, och beslutet loggas. */
export function decideRegistration(db: Database, by: string, id: string, approval: Approval, note: string | undefined, now: string): Database {
  if (!db.people.find((x) => x.id === by)?.isAdmin) throw new DomainError('Bara administratörer godkänner konton.');
  if (id === by) throw new DomainError('Du kan inte ändra ditt eget godkännande.');
  const r = (db.registrations ?? []).find((x) => x.id === id);
  if (!r) throw new DomainError('Registreringen finns inte.');
  const text = approval === 'godkand' ? 'Kontot godkändes' : approval === 'nekad' ? 'Kontot nekades' : 'Kontot sattes att vänta';
  const entry: AuditEntry = { id: `a-reg-${id}-${now}`, at: now, actor: by, tabell: 'profiles', rad: id, handling: 'roll', falt: ['approval'], beskrivning: `${text}: ${r.email}${note ? ` (${note})` : ''}` };
  return {
    ...db,
    registrations: (db.registrations ?? []).map((x) => (x.id === id ? { ...x, approval, note: note || undefined, decidedBy: by, decidedAt: now } : x)),
    audit: [...(db.audit ?? []), entry],
  };
}

/** Om en ny adress godkänns direkt enligt regeln. Samma logik som app.on_new_user i databasen. */
export function autoApproved(policy: SignupPolicy | undefined, email: string): boolean {
  const p = policy ?? { mode: 'oppen', domains: [] };
  if (p.mode === 'oppen') return true;
  if (p.mode === 'alla_granskas') return false;
  const dom = email.split('@')[1]?.toLowerCase() ?? '';
  return p.domains.map((d) => d.trim().toLowerCase().replace(/^@/, '')).includes(dom);
}

export const HANDLING_LABEL: Record<AuditEntry['handling'], string> = {
  skapad: 'Skapade', andrad: 'Ändrade', borttagen: 'Tog bort', gallrad: 'Gallring', roll: 'Ändrade roller', konto_borttaget: 'Tog bort sitt konto', export: 'Registerutdrag', utlamnad: 'Lämnade ut handling',
};
export const TABELL_LABEL: Record<string, string> = { needs: 'Behov', profiles: 'Person', shared_items: 'Delat', gallring: 'Gallring', diarium: 'Diarium' };
