// Underlag inför test: de fem frågorna före första test och överlämningens fyra fält.
// Frågorna är stöd för omdömet, ingen grind. Den som beslutar om testet anges uttryckligen.

import type { ExplorationSummary, Need, PrepQuestionId, TestPreparation } from './types';
import { DomainError } from './util';

export const PREP_QUESTIONS: { id: PrepQuestionId; q: string; help: string }[] = [
  { id: 'berors', q: 'Vem berörs, i vilken situation och med vilken följd?', help: 'Beskriv en konkret situation, inte en målgrupp i allmänhet.' },
  { id: 'sett', q: 'Vad har vi sett i verkliga händelser, och vad bygger fortfarande på antaganden?', help: 'Skilj på det ni har observerat och det ni tror.' },
  { id: 'alternativ', q: 'Vilka alternativa förklaringar har vi tagit på allvar?', help: 'Ett väl valt motexempel kan ändra problemformuleringen.' },
  { id: 'saknas', q: 'Vilka personers erfarenheter saknas, och kan det ändra vad vi väljer att testa?', help: 'Tänk på dem som avstod, gav upp eller tog en annan väg.' },
  { id: 'test', q: 'Vilket litet och återkalleligt test skulle hjälpa oss att fatta nästa beslut?', help: 'Litet nog att kunna avbrytas, tydligt nog att ge ett besked.' },
];

export const SUMMARY_FIELDS: { id: keyof ExplorationSummary; label: string; help: string }[] = [
  { id: 'seen', label: 'Vad vi har sett', help: 'Observationer, intervjuer och data. Inte tolkningar.' },
  { id: 'interpret', label: 'Hur vi tolkar det', help: 'Vad ni tror att det betyder, och varför.' },
  { id: 'unknown', label: 'Vad vi ännu inte vet', help: 'Det som fortfarande är osäkert.' },
  { id: 'propose', label: 'Vad vi föreslår att undersöka', help: 'Nästa fråga, test eller beslut.' },
];

/** Hur långt teamet har kommit med de fem frågorna. */
export function prepProgress(n: Need): { answered: number; total: number; latest?: TestPreparation } {
  const latest = n.testPrep?.at(-1);
  const answered = latest ? PREP_QUESTIONS.filter((q) => (latest.answers[q.id] ?? '').trim().length > 0).length : 0;
  return { answered, total: PREP_QUESTIONS.length, latest };
}

/** Sparar en ny version av svaren. Det räcker att svara på en fråga: resten kan vara öppna. */
export function addPreparation(n: Need, answers: Partial<Record<PrepQuestionId, string>>, deciderId: string | undefined, by: string, at: string): Need {
  const clean: Partial<Record<PrepQuestionId, string>> = {};
  for (const q of PREP_QUESTIONS) { const v = (answers[q.id] ?? '').trim(); if (v) clean[q.id] = v; }
  if (Object.keys(clean).length === 0) throw new DomainError('Svara på minst en av frågorna. Ni kan fylla på resten senare.');
  if (!deciderId) throw new DomainError('Skriv vem som beslutar om testet.');
  return { ...n, testPrep: [...(n.testPrep ?? []), { answers: clean, deciderId, by, at }] };
}

/** Råd utifrån svaren: fortsätt utforska eller gå vidare till ett test. Det är ett råd, inget beslut. */
export function prepAdvice(p?: TestPreparation): { kind: 'utforska' | 'testa' | 'tomt'; text: string } {
  if (!p) return { kind: 'tomt', text: 'Frågorna hjälper er att inte enas för tidigt. De är stöd för omdömet, inte ett krav före test.' };
  const open = PREP_QUESTIONS.filter((q) => !(p.answers[q.id] ?? '').trim());
  if (!p.answers.test) return { kind: 'utforska', text: 'Ni har inte formulerat något litet test ännu. Fortsätt utforska om svaren kan ändra vilken grupp ni behöver nå eller vilken åtgärd ni väljer.' };
  if (open.length >= 2) return { kind: 'utforska', text: `${open.length} frågor är öppna. Gå vidare till ett test när den återstående osäkerheten bäst undersöks genom att pröva något.` };
  return { kind: 'testa', text: 'Underlaget räcker för ett första avgränsat test. Inför ett större införande behövs fler svar om effekt, risk och genomförbarhet.' };
}

export function addSummary(n: Need, s: ExplorationSummary, by: string, at: string): Need {
  const t: ExplorationSummary = { seen: s.seen.trim(), interpret: s.interpret.trim(), unknown: s.unknown.trim(), propose: s.propose.trim() };
  const empty = SUMMARY_FIELDS.filter((f) => t[f.id].length < 3);
  if (empty.length) throw new DomainError(`Fyll i ${empty.map((f) => f.label.toLowerCase()).join(', ')}.`);
  const last = n.summaries?.at(-1);
  if (last && SUMMARY_FIELDS.every((f) => last[f.id] === t[f.id])) throw new DomainError('Inget har ändrats sedan förra versionen.');
  return { ...n, summaries: [...(n.summaries ?? []), { ...t, by, at }] };
}

/** Vad utforskningen tillförde: fälten som skiljer den första formuleringen från den senaste. */
export function summaryChange(n: Need): { field: (typeof SUMMARY_FIELDS)[number]; first: string; latest: string }[] {
  const list = n.summaries ?? [];
  if (list.length < 2) return [];
  const first = list[0]; const latest = list.at(-1)!;
  return SUMMARY_FIELDS.filter((f) => first[f.id] !== latest[f.id]).map((field) => ({ field, first: first[field.id], latest: latest[field.id] }));
}

export function latestSummary(n: Need): ExplorationSummary | undefined {
  const s = n.summaries?.at(-1);
  return s ? { seen: s.seen, interpret: s.interpret, unknown: s.unknown, propose: s.propose } : undefined;
}
