// Avslutets kontrakt – utvecklingsspecifikationen, avsnitt 4.
// Tre skilda handlingar: stödet föreslår, verksamheten bekräftar, en begäran om mer stöd beslutas.

import type { Assignment, Need } from './types';
import { DomainError } from './util';
import { coordinatorId, roleOf } from './access';

/** Öppna åtaganden måste ha bekräftad ägare, vara klara eller avbrutna för att stödets del ska kunna avslutas. */
export function blockersForClosure(need: Need): string[] {
  const out: string[] = [];
  for (const c of need.commitments) {
    if ((c.status === 'foreslaget' || !c.ownerId) && c.status !== 'avbrutet' && c.status !== 'klart') {
      out.push(`”${c.what}” saknar bekräftad ägare`);
    }
  }
  for (const h of need.handovers) {
    if (h.status === 'skickad' || h.status === 'inte_nu' || h.status === 'inte_vi') {
      out.push(`Överlämningen ”${h.question}” väntar på besked`);
    }
  }
  return out;
}

function requireAssignment(need: Need): Assignment {
  if (!need.assignment) throw new DomainError('Behovet har ingen uppdragsöverenskommelse.');
  return need.assignment;
}

export function proposeClosure(need: Need, actorId: string): Assignment {
  const a = requireAssignment(need);
  if (coordinatorId(need) !== actorId) throw new DomainError('Bara stödsamordnaren kan föreslå avslut.');
  if (a.closure !== 'pagar') throw new DomainError('Avslut är redan föreslaget eller genomfört.');
  const blockers = blockersForClosure(need);
  if (blockers.length) throw new DomainError('Kan inte föreslå avslut än: ' + blockers.join('; '));
  return { ...a, closure: 'foreslaget', closureProposedBy: actorId };
}

export function confirmClosure(need: Need, actorId: string, nextTimeAnswer: string): Assignment {
  const a = requireAssignment(need);
  const role = roleOf(need, actorId);
  if (role !== 'lokal' && role !== 'helhetsagare') throw new DomainError('Bara lokal arbetsledare eller helhetsägare kan bekräfta mottagandet.');
  if (a.closure !== 'foreslaget') throw new DomainError('Avslut är inte föreslaget.');
  if (a.moreSupport?.status === 'vantar') throw new DomainError('En begäran om mer stöd väntar på beslut.');
  return { ...a, closure: 'avslutat', closureConfirmedBy: actorId, nextTimeAnswer: nextTimeAnswer.trim() || a.nextTimeAnswer };
}

export function requestMoreSupport(need: Need, actorId: string, text: string): Assignment {
  const a = requireAssignment(need);
  const role = roleOf(need, actorId);
  if (role !== 'lokal' && role !== 'helhetsagare') throw new DomainError('Bara lokal arbetsledare eller helhetsägare kan be om mer stöd.');
  if (a.closure === 'avslutat') throw new DomainError('Uppdraget är redan avslutat.');
  if (!text.trim()) throw new DomainError('Beskriv vad ni behöver stöd med.');
  return { ...a, moreSupport: { by: actorId, at: new Date().toISOString(), text: text.trim(), status: 'vantar' } };
}

export function decideMoreSupport(need: Need, actorId: string, grant: boolean, reply: string, newEndDate?: string): Assignment {
  const a = requireAssignment(need);
  if (coordinatorId(need) !== actorId) throw new DomainError('Bara stödsamordnaren kan besluta om mer stöd.');
  if (a.moreSupport?.status !== 'vantar') throw new DomainError('Det finns ingen begäran som väntar.');
  if (!reply.trim()) throw new DomainError('Ett beslut kräver ett besked.');
  const decided = { ...a.moreSupport, status: grant ? 'beviljad' : 'avslagen', reply: reply.trim(), decidedBy: actorId } as const;
  if (grant) return { ...a, moreSupport: decided, closure: 'pagar', endDate: newEndDate ?? a.endDate };
  return { ...a, moreSupport: decided, closure: 'avslutat', closureConfirmedBy: actorId };
}
