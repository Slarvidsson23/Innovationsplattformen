// Läget i en mening: var behovet är, vem som gör nästa steg och om du behöver göra något.
// Visas överst i varje behov, så att den som öppnar det förstår läget utan att läsa resten.

import type { Database, Need } from './types';
import { actionsFor, beskedDue } from './actions';
import { coordinatorId, ownerId } from './access';
import { formatDate } from './util';

export interface StatusLine { text: string; you: boolean }

export function statusLine(db: Database, n: Need, me?: string | null, now = new Date()): StatusLine {
  const name = (id?: string) => db.people.find((p) => p.id === id)?.name ?? 'någon';
  const first = (id?: string) => name(id).split(' ')[0];
  const mine = me ? actionsFor(db, n, me, now) : [];
  const todo = mine.length ? ` Du har ${mine.length === 1 ? 'en sak' : `${mine.length} saker`} att göra: ${mine[0].kind.toLowerCase()}.` : '';
  const coord = coordinatorId(n);
  const isOwner = !!me && (ownerId(n) ?? n.authorId) === me;
  switch (n.status) {
    case 'utkast':
      return { text: 'Utkast. Bara du och de du delat med ser det. Inget har skickats.', you: false };
    case 'inskickat': {
      const again = n.reopenings?.length ? 'Väckt igen. ' : '';
      const due = formatDate(beskedDue(n), true);
      if (me && coord === me) return { text: `${again}Du håller i beskedet. Lämna det senast ${due}.`, you: true };
      return { text: `${again}${coord ? `${first(coord)} på innovationsenheten` : 'Mottagningen'} läser behovet och lämnar besked senast ${due}.${isOwner ? ' Du behöver inte göra något under tiden.' : ''}`, you: false };
    }
    case 'avslutad':
      return { text: `Avslutat ${formatDate(n.closedAt ?? n.assignment?.endDate)}.${isOwner ? ' Du kan väcka det igen om något ändras.' : ''}${todo}`, you: !!todo };
    default: {
      let who = '';
      const open = n.handovers.find((h) => h.status === 'skickad' || h.status === 'bekraftad');
      if (n.status === 'pausad' && n.pause) who = `Pausat tills ${n.pause.condition.charAt(0).toLowerCase()}${n.pause.condition.slice(1)}. Prövas igen ${formatDate(n.pause.until)}.`;
      else if (open) who = `Väntar på ${name(open.toId)} om ”${open.question}”, svar senast ${formatDate(open.confirmedDue ?? open.due)}.`;
      else if (n.nextDecision) who = `${name(n.nextDecision.byId)} beslutar ${n.nextDecision.what.charAt(0).toLowerCase()}${n.nextDecision.what.slice(1).replace(/\?$/, '')} senast ${formatDate(n.nextDecision.due)}.`;
      else if (n.assignment && n.assignment.closure !== 'avslutat') who = `Coachning till ${formatDate(n.assignment.endDate)}. ${name(n.assignment.localLeadId)} leder arbetet.`;
      else if (n.besked?.nextStepOwnerId) who = `${name(n.besked.nextStepOwnerId)} gör nästa steg: ${n.besked.nextStep.charAt(0).toLowerCase()}${n.besked.nextStep.slice(1)}`;
      else if (n.besked) who = `Verksamheten gör nästa steg: ${n.besked.nextStep.charAt(0).toLowerCase()}${n.besked.nextStep.slice(1)}`;
      if (who && !/[.!?]$/.test(who)) who += '.';
      return { text: `${who}${todo || (me ? ' Inget väntar på dig just nu.' : '')}`.trim(), you: !!todo };
    }
  }
}
