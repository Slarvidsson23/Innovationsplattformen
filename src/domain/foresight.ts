// Idékraft och framsyn: utmaningsfrågor från ledningen, signalkort och scenarier.
// En spaning blir användbar när den ändrar en fråga, ett antagande eller ett beslut i en verksamhet.

import type { ChallengeQuestion, Database, ExternalSignal, Person, Scenario } from './types';
import { DomainError, uid } from './util';
import { isLedning } from './org';

export const FORESIGHT_FLOW = [
  { id: 'fanga', label: 'Fånga en signal', text: 'En observation och dess källa.' },
  { id: 'tolka', label: 'Tolka med verksamheten', text: 'Vilka berörs, vad är osäkert, vad talar emot?' },
  { id: 'scenarier', label: 'Pröva flera scenarier', text: 'Minst två möjliga framtider bredvid varandra.' },
  { id: 'behov', label: 'Formulera ett behov', text: 'En fråga som en verksamhet känner igen.' },
  { id: 'handla', label: 'Bevaka, testa eller lyft beslut', text: 'Med en ansvarig och ett villkor.' },
] as const;
export type FlowStep = (typeof FORESIGHT_FLOW)[number]['id'];

export const NEXT_LABEL: Record<NonNullable<Scenario['next']>['type'], string> = { bevaka: 'Bevaka', testa: 'Testa i liten skala', lyft: 'Lyft till beslut' };

/** Ledningen, från verksamhetschef och uppåt, och stödteamet ställer utmaningsfrågor. */
export function canAskChallenge(p: Person | null | undefined): boolean {
  return !!p && (isLedning(p) || !!p.isCoordinator);
}

export function createChallenge(db: Database, by: Person, f: { question: string; why: string; horizon: string }, at: string): ChallengeQuestion {
  if (!canAskChallenge(by)) throw new DomainError('Utmaningsfrågor ställs av ledningen, från verksamhetschef och uppåt, eller av stödteamet.');
  if (f.question.trim().length < 10) throw new DomainError('Skriv frågan med några ord.');
  if (f.why.trim().length < 5) throw new DomainError('Skriv vilket beslut frågan förbereder.');
  if ((db.challenges ?? []).some((c) => c.status === 'oppen' && c.question.trim().toLowerCase() === f.question.trim().toLowerCase())) throw new DomainError('Frågan finns redan.');
  return { id: uid('utm'), by: by.id, at, question: f.question.trim(), why: f.why.trim(), horizon: f.horizon.trim() || '1–3 år', status: 'oppen' };
}

/** Kontroll av signalkortet. Vad som är osäkert är obligatoriskt: en signal är ett förslag att titta närmare, inte en slutsats. */
export function validateSignal(f: Pick<ExternalSignal, 'seen' | 'source' | 'decision' | 'trigger'> & { uncertain?: string }): void {
  const missing: string[] = [];
  if (f.seen.trim().length < 10) missing.push('vad ni såg');
  if (!f.source.trim()) missing.push('varifrån');
  if (!(f.uncertain ?? '').trim()) missing.push('vad som är osäkert');
  if (!f.decision.trim()) missing.push('vilket beslut det kan påverka');
  if (!f.trigger.trim()) missing.push('vad som skulle få er att agera');
  if (missing.length) throw new DomainError(`Signalkortet behöver ${missing.join(', ')}.`);
}

export function createScenario(by: string, f: { title: string; premise: string; variants: { name: string; text: string }[]; affected: string; consequence: string; challengeId?: string; signalIds?: string[] }, at: string): Scenario {
  const variants = f.variants.map((v) => ({ name: v.name.trim(), text: v.text.trim() })).filter((v) => v.name || v.text);
  if (f.title.trim().length < 4) throw new DomainError('Ge scenariot en rubrik.');
  if (f.premise.trim().length < 10) throw new DomainError('Skriv vad ni antar: ”Anta att …”.');
  if (variants.length < 2 || variants.some((v) => !v.name || v.text.length < 10)) throw new DomainError('Pröva minst två varianter, med namn och några meningar var.');
  if (f.affected.trim().length < 5) throw new DomainError('Skriv vilka grupper som berörs.');
  if (f.consequence.trim().length < 5) throw new DomainError('Skriv en möjlig följd för verksamheten.');
  return { id: uid('scen'), by, at, title: f.title.trim(), premise: f.premise.trim(), variants, affected: f.affected.trim(), consequence: f.consequence.trim(), challengeId: f.challengeId || undefined, signalIds: f.signalIds ?? [], comments: [] };
}

/** Var i flödet scenariot är. */
export function scenarioStep(s: Scenario): FlowStep {
  if (s.next) return 'handla';
  if (s.needId) return 'behov';
  return 'scenarier';
}

/** Hur mycket en utmaningsfråga har fått för svar: signaler, scenarier och behov. */
export function challengeReach(db: Database, id: string): { signals: ExternalSignal[]; scenarios: Scenario[]; needIds: string[] } {
  const signals = (db.externalSignals ?? []).filter((s) => s.challengeId === id);
  const scenarios = (db.scenarios ?? []).filter((s) => s.challengeId === id);
  const needIds = [...new Set([...signals.map((s) => s.linkedNeedId), ...scenarios.map((s) => s.needId)].filter((x): x is string => !!x))];
  return { signals, scenarios, needIds };
}

/** Text som kan föras in i behovsguiden när ett scenario blir ett behov. */
export function needStarter(s: Scenario): string {
  return `${s.consequence} (utifrån scenariot ”${s.title}”: ${s.affected})`;
}
