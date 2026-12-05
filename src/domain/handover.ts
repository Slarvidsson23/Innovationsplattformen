// Överlämningens kontrakt – utvecklingsspecifikationen, avsnitt 4.
// Varje övergång anges som handling, behörig aktör och nytt tillstånd.
// Funktionerna är rena: de returnerar en ny överlämning eller kastar DomainError.

import type { Handover, HandoverStatus } from './types';
import { DomainError, isPast, uid } from './util';

export type HandoverAction =
  | { type: 'bekrafta'; answerBy: string }
  | { type: 'lamna_till_kollega'; newRecipientId: string }
  | { type: 'inte_nu'; until: string }
  | { type: 'inte_vi'; suggestion: string }
  | { type: 'lamna_tillbaka'; text: string }
  | { type: 'besvara'; answer: string }
  | { type: 'komplettera'; text: string };

/** Skickad men fristen har passerat. Frågan går fortfarande att svara på. */
export function isUnanswered(h: Handover, now: Date = new Date()): boolean {
  return h.status === 'skickad' && isPast(h.due, now);
}

export function createHandover(input: {
  fromId: string;
  toId: string;
  question: string;
  wantedAnswer: string;
  due: string;
  now?: string;
}): Handover {
  if (!input.question.trim()) throw new DomainError('En överlämning behöver en konkret fråga.');
  if (input.fromId === input.toId) throw new DomainError('Avsändare och mottagare kan inte vara samma person.');
  const at = input.now ?? new Date().toISOString();
  return {
    id: uid('ov'),
    fromId: input.fromId,
    toId: input.toId,
    question: input.question.trim(),
    wantedAnswer: input.wantedAnswer.trim(),
    due: input.due,
    status: 'skickad',
    supplements: [],
    history: [{ at, by: input.fromId, action: 'skickad' }],
  };
}

/** Vilka handlingar en person får utföra på en överlämning just nu. */
export function allowedActions(h: Handover, actorId: string): HandoverAction['type'][] {
  const isRecipient = actorId === h.toId;
  const isSender = actorId === h.fromId;
  const out: HandoverAction['type'][] = [];
  if (isRecipient && h.status === 'skickad') out.push('bekrafta', 'lamna_till_kollega', 'inte_nu', 'inte_vi');
  if (isRecipient && h.status === 'bekraftad') out.push('besvara');
  if (isSender && (h.status === 'inte_nu' || h.status === 'inte_vi' || h.status === 'skickad')) out.push('lamna_tillbaka');
  if (isRecipient && (h.status === 'tillbakalamnad' || h.status === 'klar')) out.push('komplettera');
  return out;
}

const NEXT: Partial<Record<HandoverAction['type'], HandoverStatus>> = {
  bekrafta: 'bekraftad',
  lamna_till_kollega: 'skickad',
  inte_nu: 'inte_nu',
  inte_vi: 'inte_vi',
  lamna_tillbaka: 'tillbakalamnad',
  besvara: 'klar',
};

export function applyHandoverAction(h: Handover, action: HandoverAction, actorId: string, now?: string): Handover {
  if (!allowedActions(h, actorId).includes(action.type)) {
    throw new DomainError(explainRefusal(h, action.type, actorId));
  }
  const at = now ?? new Date().toISOString();
  const event = { at, by: actorId, action: action.type } as Handover['history'][number];
  const next: Handover = { ...h, history: [...h.history, event], supplements: [...h.supplements] };

  switch (action.type) {
    case 'bekrafta':
      if (!action.answerBy) throw new DomainError('Ange det datum du kan svara senast.');
      next.confirmedDue = action.answerBy;
      event.text = `Svarar senast ${action.answerBy}`;
      break;
    case 'lamna_till_kollega':
      if (action.newRecipientId === h.toId) throw new DomainError('Välj en annan kollega.');
      next.toId = action.newRecipientId;
      event.text = `Lämnad till ${action.newRecipientId}`;
      break;
    case 'inte_nu':
      if (!action.until) throw new DomainError('Ange när frågan tidigast kan prövas igen.');
      next.notNowUntil = action.until;
      event.text = `Kan prövas igen tidigast ${action.until}`;
      break;
    case 'inte_vi':
      if (!action.suggestion.trim()) throw new DomainError('Föreslå en annan väg.');
      next.suggestion = action.suggestion.trim();
      event.text = next.suggestion;
      break;
    case 'lamna_tillbaka':
      if (!action.text.trim()) throw new DomainError('Ett tillbakalämnande kräver ett besked.');
      next.returnText = action.text.trim();
      event.text = next.returnText;
      break;
    case 'besvara':
      if (!action.answer.trim()) throw new DomainError('Skriv ditt besked.');
      next.answer = action.answer.trim();
      event.text = next.answer;
      break;
    case 'komplettera':
      if (!action.text.trim()) throw new DomainError('Skriv din komplettering.');
      // Komplettering ändrar aldrig en avslutad överlämning – den läggs till separat.
      next.supplements.push({ at, by: actorId, text: action.text.trim() });
      event.text = action.text.trim();
      return next;
  }
  next.status = NEXT[action.type]!;
  return next;
}

export function explainRefusal(h: Handover, type: HandoverAction['type'], actorId: string): string {
  if (h.status === 'tillbakalamnad' && type !== 'komplettera') {
    return 'Frågan har redan lämnats tillbaka. Du kan skicka en komplettering till den ansvariga chefen.';
  }
  if (h.status !== 'skickad' && ['bekrafta', 'inte_nu', 'inte_vi', 'lamna_till_kollega'].includes(type)) {
    return 'Frågan har redan fått ett svar.';
  }
  if (actorId !== h.toId && actorId !== h.fromId) return 'Du är inte part i den här överlämningen.';
  return 'Den här handlingen är inte tillåten just nu.';
}

export const HANDOVER_LABEL: Record<HandoverStatus, string> = {
  skickad: 'Väntar på besked',
  bekraftad: 'Bekräftad',
  inte_nu: 'Svar: inte nu',
  inte_vi: 'Svar: inte vi',
  tillbakalamnad: 'Tillbakalämnad med besked',
  klar: 'Besvarad',
};
