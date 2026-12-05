// Etapp 2: test med förutsägelse, återblick, vägvalet för införandebeslut och uppföljning av förmågor.
// Reglerna gäller oavsett vilken sida handlingen görs från.

import type { Commitment, CapabilityState, Need, Test, TestDecision, TestPoint } from './types';
import { roleOf, ownerId, coordinatorId } from './access';
import { DomainError, addDays, todayISO, uid } from './util';

const canWork = (n: Need, personId: string) => {
  const r = roleOf(n, personId);
  return r === 'helhetsagare' || r === 'lokal' || r === 'samordnare';
};

export function tests(n: Need): Test[] { return n.tests ?? []; }

export function createTest(n: Need, personId: string, t: { change: string; prediction: string; measure: string; confidenceBefore: number; plannedEnd: string; baseline?: TestPoint[]; template?: Test['template']; previousTestId?: string }, now = new Date()): Need {
  if (!canWork(n, personId)) throw new DomainError('Bara de som arbetar med behovet kan planera ett test.');
  if (t.change.trim().length < 5) throw new DomainError('Beskriv vilken förändring ni testar.');
  if (t.prediction.trim().length < 10) throw new DomainError('Skriv vad ni tror kommer att hända innan testet börjar. Det är det som gör att ni kan bli överraskade.');
  if (!t.measure.trim()) throw new DomainError('Skriv hur ni märker skillnaden, till exempel ett mått per vecka.');
  const lead = n.assignment?.localLeadId ?? n.participants.find((p) => p.role === 'lokal')?.personId ?? personId;
  const test: Test = {
    id: uid('test'), change: t.change.trim(), prediction: t.prediction.trim(), measure: t.measure.trim(),
    confidenceBefore: Math.max(0, Math.min(100, Math.round(t.confidenceBefore))), ownerId: lead, createdBy: personId,
    createdAt: now.toISOString(), plannedEnd: t.plannedEnd, baseline: t.baseline ?? [], points: [], status: 'planerat',
    template: t.template, previousTestId: t.previousTestId,
  };
  if (t.template && (t.template.differs.trim().length < 5 || t.template.retest.trim().length < 5)) throw new DomainError('Skriv vad som skiljer sig hos er och vad ni behöver pröva på nytt. Det andra teamets resultat gäller inte automatiskt hos er.');
  return { ...n, tests: [...tests(n), test] };
}

function mapTest(n: Need, testId: string, fn: (t: Test) => Test): Need {
  const t = tests(n).find((x) => x.id === testId);
  if (!t) throw new DomainError('Testet finns inte längre.');
  return { ...n, tests: tests(n).map((x) => (x.id === testId ? fn(x) : x)) };
}

export function startTest(n: Need, testId: string, personId: string, now = new Date()): Need {
  if (!canWork(n, personId)) throw new DomainError('Bara de som arbetar med behovet kan starta testet.');
  return mapTest(n, testId, (t) => {
    if (t.status !== 'planerat') throw new DomainError('Testet har redan startat. Förutsägelsen är låst.');
    return { ...t, status: 'pagar', startedAt: now.toISOString() };
  });
}

export function addPoint(n: Need, testId: string, personId: string, p: TestPoint, phase: 'baseline' | 'test'): Need {
  if (!canWork(n, personId) && roleOf(n, personId) !== 'bidrag') throw new DomainError('Du deltar inte i behovet.');
  if (!Number.isFinite(p.value)) throw new DomainError('Mätpunkten behöver ett tal.');
  return mapTest(n, testId, (t) => {
    if (t.status === 'klart' || t.status === 'beslutat') throw new DomainError('Testet är avslutat. Starta ett nytt test för fler mätningar.');
    if (phase === 'test' && t.status !== 'pagar') throw new DomainError('Starta testet innan ni matar in mätpunkter under testet.');
    const list = [...(phase === 'baseline' ? t.baseline : t.points), p].sort((a, b) => a.at.localeCompare(b.at));
    return phase === 'baseline' ? { ...t, baseline: list } : { ...t, points: list };
  });
}

export function finishTest(n: Need, testId: string, personId: string, r: { result: string; predictionHeld?: 'ja' | 'delvis' | 'nej'; confidenceAfter: number; surprise?: string }): Need {
  if (!canWork(n, personId)) throw new DomainError('Bara de som arbetar med behovet kan avsluta testet.');
  return mapTest(n, testId, (t) => {
    if (t.status !== 'pagar') throw new DomainError('Bara ett pågående test kan avslutas.');
    if (!t.points.length) throw new DomainError('Mata in minst en mätpunkt från testet först.');
    if (r.result.trim().length < 10) throw new DomainError('Skriv vad ni såg, med egna ord.');
    if (!r.predictionHeld) throw new DomainError('Välj om förutsägelsen höll. Jämför med det ni skrev innan testet.');
    if (r.predictionHeld !== 'ja' && (r.surprise ?? '').trim().length < 5) throw new DomainError('Skriv vad som skilde sig från det ni trodde.');
    return { ...t, status: 'klart', result: r.result.trim(), predictionHeld: r.predictionHeld, surprise: r.surprise?.trim() || undefined, confidenceAfter: Math.max(0, Math.min(100, Math.round(r.confidenceAfter))) };
  });
}

/** Beslutet fattas av den ansvariga chefen eller den arbetsledaren, aldrig av stödet. */
export function decideTest(n: Need, testId: string, personId: string, decision: TestDecision, text: string, now = new Date()): Need {
  const r = roleOf(n, personId);
  if (r !== 'helhetsagare' && r !== 'lokal') throw new DomainError('Beslutet om testet fattas av verksamheten: den ansvariga chefen eller den arbetsledaren.');
  if (text.trim().length < 10) throw new DomainError(DECISION_FOLLOWUP[decision] + ' Skriv några ord.');
  let next = mapTest(n, testId, (t) => {
    if (t.status !== 'klart') throw new DomainError('Avsluta testet med ett resultat innan ni beslutar.');
    return { ...t, status: 'beslutat', decision, decisionText: text.trim(), decidedBy: personId, decidedAt: now.toISOString() };
  });
  const first = !tests(n).some((t) => t.status === 'beslutat');
  if (first) next = { ...next, milestones: [...next.milestones, { at: now.toISOString(), text: 'Första testet genomfört och beslutat' }] };
  if (decision === 'infor') next = startImplementation(next, personId, testId, now);
  return next;
}

/** Följdfrågan som hör till varje beslut, så att beslutet bygger på det som faktiskt hände. */
export const DECISION_FOLLOWUP: Record<TestDecision, string> = {
  fortsatt: 'Vad i utfallet talar för att fortsätta?',
  justera: 'Vad vill ni justera före nästa test?',
  avsluta: 'Vad i utfallet talar för att avsluta?',
  infor: 'Vad i utfallet talar för ett införande, och vad vet ni ännu inte?',
};

// ---------- Vägvalet för införandebeslut ----------

export const IMPLEMENTATION_QUESTIONS: { q: string; who: string; to: 'agare' | 'samordnare' }[] = [
  { q: 'Vem äger nyttan, och vem bär kostnaden?', who: 'Den ansvariga chefen med ekonomi', to: 'agare' },
  { q: 'Vad vet vi om användning, effekt, kostnad och oönskade följder, och på vilken nivå gäller resultaten?', who: 'Verksamheten med stöd i utvärdering', to: 'agare' },
  { q: 'Vilken finansiering och förvaltning krävs efter införandet?', who: 'Den ansvariga chefen med berörd förvaltningsorganisation', to: 'agare' },
  { q: 'Vilka specialistbesked behövs, till exempel juridik, dataskydd, informationssäkerhet eller upphandling?', who: 'Specialistfunktionerna, efter överlämning via samordnaren', to: 'samordnare' },
  { q: 'Vem fattar beslutet, och på vilken nivå?', who: 'Verksamheten inom eget mandat, annars ledningen', to: 'agare' },
];

/** Vilka av vägvalets frågor som behöver besvaras för en viss omfattning. */
export const SCOPE_QUESTIONS: Record<'enhet' | 'forvaltning' | 'region', number[]> = { enhet: [0, 1, 3, 4], forvaltning: [0, 1, 2, 3, 4], region: [0, 1, 2, 3, 4] };
export const SCOPE_LABEL: Record<'enhet' | 'forvaltning' | 'region', string> = { enhet: 'Den egna enheten', forvaltning: 'Flera enheter i förvaltningen', region: 'Hela regionen' };

export function startImplementation(n: Need, personId: string, testId?: string, now = new Date(), scope: 'enhet' | 'forvaltning' | 'region' = 'forvaltning'): Need {
  if (roleOf(n, personId) !== 'helhetsagare' && roleOf(n, personId) !== 'lokal') throw new DomainError('Vägvalet för införande startas av verksamheten.');
  if (n.implementation && !n.implementation.decisionId) throw new DomainError('Vägvalet för införande pågår redan.');
  const owner = ownerId(n), coord = coordinatorId(n);
  const steps: Commitment[] = IMPLEMENTATION_QUESTIONS.map((x, i) => ({ x, i })).filter(({ i }) => SCOPE_QUESTIONS[scope].includes(i)).map(({ x, i }) => ({
    id: uid('infor'), what: x.q, kind: 'infor', status: 'foreslaget',
    proposedOwnerId: x.to === 'samordnare' ? coord ?? owner : owner,
    due: addDays(todayISO(now), 14 + i * 7), prepares: 'Införandebeslut', reason: x.who,
  }));
  return { ...n, implementationScope: scope, implementation: { startedAt: now.toISOString(), startedBy: personId, testId }, commitments: [...n.commitments, ...steps] };
}

export function implementationSteps(n: Need): Commitment[] {
  return n.commitments.filter((c) => c.kind === 'infor');
}

export function implementationBlockers(n: Need): Commitment[] {
  return implementationSteps(n).filter((c) => c.status !== 'klart' && c.status !== 'avbrutet');
}

// ---------- Förmågor och avslut ----------

export const CAPABILITY_LABEL: Record<CapabilityState, string> = { ovar: 'Vi övar', med_stod: 'Vi gör det med stöd', sjalva: 'Vi gör det själva' };

export function setCapability(n: Need, personId: string, capability: string, state: CapabilityState, evidence: string, now = new Date()): Need {
  if (!n.assignment) throw new DomainError('Behovet har ingen uppdragsöverenskommelse.');
  if (!canWork(n, personId)) throw new DomainError('Bara de som arbetar i uppdraget kan uppdatera förmågorna.');
  if (state === 'sjalva' && evidence.trim().length < 10) throw new DomainError('Skriv vad som visar att ni gör det själva, till exempel ett arbete ni gjort.');
  return {
    ...n,
    assignment: { ...n.assignment, capabilityStatus: { ...(n.assignment.capabilityStatus ?? {}), [capability]: { state, evidence: evidence.trim(), at: now.toISOString(), by: personId } } },
  };
}

/** När avslutet bekräftas: avslutsbevis och en kort återkoppling några månader senare. */
export function afterClosure(n: Need, now = new Date()): Need {
  if (!n.assignment || n.assignment.closure !== 'avslutat' || n.assignment.certificateAt) return n;
  const coord = coordinatorId(n);
  const follow: Commitment = {
    id: uid('uppf'), kind: 'uppfoljning', what: 'Kort återkoppling: vad har ni gjort sedan stödet avslutades, och vem gjorde det?',
    ownerId: coord, status: 'bekraftat', due: addDays(todayISO(now), 90), reason: 'Ett samtal bokas bara när beslutet eller lärandet motiverar det.',
  };
  // Stödets del är klar. Behovet hamnar bland de avslutade, och behovsägaren kan väcka det igen.
  return { ...n, status: 'avslutad', closedAt: now.toISOString(), assignment: { ...n.assignment, certificateAt: now.toISOString() }, commitments: coord ? [...n.commitments, follow] : n.commitments };
}

// ---------- Besked som verksamheten ska agera på ----------

/** Besked där verksamheten själv tar nästa steg, utan fortsatt samordning. */
export const SELF_SERVE_BESKED = ['vagledning', 'vagvisning', 'inget_stod'];

export function needsBeskedAction(n: Need): boolean {
  return !!n.besked && SELF_SERVE_BESKED.includes(n.besked.type) && !n.beskedAck && n.status === 'besked';
}

export function ackBesked(n: Need, personId: string, asCommitment: boolean, now = new Date()): Need {
  if (n.authorId !== personId && ownerId(n) !== personId) throw new DomainError('Beskedet tas emot av den som skickade in behovet eller den ansvariga chefen.');
  if (!n.besked) throw new DomainError('Det finns inget besked att ta emot.');
  if (asCommitment && n.besked.nextStepOwnerId && n.besked.nextStepOwnerId !== personId) throw new DomainError('Nästa steg ägs redan av någon annan. Du behöver bara läsa beskedet.');
  const commitments = asCommitment
    ? [...n.commitments, { id: uid('c'), what: n.besked.nextStep, ownerId: personId, status: 'bekraftat' as const, due: addDays(todayISO(now), 14), kind: 'moment' as const }]
    : n.commitments;
  return { ...n, beskedAck: { by: personId, at: now.toISOString(), asCommitment }, commitments, status: asCommitment ? 'pagar' : n.status };
}

/** Mediansvärdet av mätpunkter. Används som mittlinje i kördiagrammet. */
export function median(points: TestPoint[]): number | undefined {
  if (!points.length) return undefined;
  const s = points.map((p) => p.value).sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** En enkel kördiagramsregel: sex punkter i rad på samma sida om baslinjens median tyder på en verklig förändring. */
export function shiftDetected(t: Test): 'over' | 'under' | undefined {
  const m = median(t.baseline);
  if (m === undefined || t.points.length < 6) return undefined;
  let run = 0, side: 'over' | 'under' | undefined;
  for (const p of t.points) {
    if (p.value === m) continue;
    const s = p.value > m ? 'over' : 'under';
    run = s === side ? run + 1 : 1;
    side = s;
    if (run >= 6) return side;
  }
  return undefined;
}
