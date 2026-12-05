// Åtkomst knyts till det specifika behovet, åtagandet och underlaget – inte till personen.
// Utvecklingsspecifikationen, avsnitt 5. Samma regler används i sök, notiser och länkar.

import type { Handover, Need, ParticipantRole } from './types';

export type Access =
  | { kind: 'ingen' }
  | { kind: 'forfattare' } // utkast eller inskickat av personen själv
  | { kind: 'deltagare'; role: ParticipantRole }
  | { kind: 'mottagare'; handovers: Handover[] } // bara de frågor personen tagit emot
  | { kind: 'mottagning' }; // mottagningen ser inskickade behov tills besked är lämnat

export function accessTo(need: Need, personId: string | null, opts: { isReception?: boolean } = {}): Access {
  if (!personId) return { kind: 'ingen' };
  const part = need.participants.find((p) => p.personId === personId);
  if (part) return { kind: 'deltagare', role: part.role };
  if (need.authorId === personId) return { kind: 'forfattare' };
  if (need.status === 'utkast' && need.sharedWith.includes(personId)) return { kind: 'forfattare' };
  const received = need.handovers.filter(
    (h) => h.toId === personId || h.history.some((e) => e.action === 'lamna_till_kollega' && e.by === personId),
  );
  if (received.length) return { kind: 'mottagare', handovers: received };
  if (opts.isReception && need.status === 'inskickat') return { kind: 'mottagning' };
  return { kind: 'ingen' };
}

export function canSeeWholeNeed(a: Access): boolean {
  return a.kind === 'deltagare' || a.kind === 'forfattare' || a.kind === 'mottagning';
}

export function roleOf(need: Need, personId: string | null): ParticipantRole | undefined {
  if (!personId) return undefined;
  return need.participants.find((p) => p.personId === personId)?.role;
}

export function ownerId(need: Need): string | undefined {
  return need.participants.find((p) => p.role === 'helhetsagare')?.personId;
}

export function coordinatorId(need: Need): string | undefined {
  return need.participants.find((p) => p.role === 'samordnare')?.personId;
}

export function isOwnerOrLead(need: Need, personId: string | null): boolean {
  const r = roleOf(need, personId);
  return r === 'helhetsagare' || r === 'lokal';
}

/** Bara den ansvariga chefen kan avsluta behovet. */
export function canCloseNeed(need: Need, personId: string | null): boolean {
  return roleOf(need, personId) === 'helhetsagare';
}

/** Visar bara det en sökträff får visa för just den här personen. */
export function searchableText(need: Need, personId: string | null): string {
  const a = accessTo(need, personId);
  if (canSeeWholeNeed(a)) {
    return [need.title, ...Object.values(need.answers).map((x) => x.text), need.formulations.at(-1)?.text ?? ''].join(' ');
  }
  if (a.kind === 'mottagare') return a.handovers.map((h) => h.question).join(' ');
  return '';
}

/** Den som får ett åtagande eller ett test blir deltagare och kan se behovet. Annars leder Idag till en sida personen inte får öppna. */
export function withWorkers(need: Need): Need {
  const ids = new Set(need.participants.map((p) => p.personId));
  const add: string[] = [];
  const take = (id?: string) => { if (id && !ids.has(id)) { ids.add(id); add.push(id); } };
  for (const c of need.commitments) if (c.status !== 'avbrutet') { take(c.ownerId); take(c.proposedOwnerId); }
  for (const t of need.tests ?? []) take(t.ownerId);
  return add.length ? { ...need, participants: [...need.participants, ...add.map((personId) => ({ personId, role: 'bidrag' as const }))] } : need;
}
