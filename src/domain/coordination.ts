// Samordning för ett stödteam som delar på arbetet: gemensam bedömning, kapacitet och hinder.
// Omdömena räknas aldrig ihop till en poäng. De är ett gemensamt underlag för samtalet.

import type { Assessment, CriterionVerdict, Database, Need, Obstacle } from './types';
import { supportCatalog } from './content';
import { DomainError, uid } from './util';

/**
 * De sex kriterierna från tjänstebeskrivningen. Kopplingen till styrdokument är formulerad som exempel
 * och ska ersättas med regionens aktuella regionplan och förvaltningarnas verksamhetsplaner.
 */
export const CRITERIA: { id: string; label: string; question: string; steering: string }[] = [
  { id: 'strategi', label: 'Strategisk relevans', question: 'Hur kopplar behovet till regionplanen och förvaltningens mål?', steering: 'Regionplanen och förvaltningens verksamhetsplan. I praktiken: finns ett mål som blir lättare att nå om det här löses?' },
  { id: 'nytta', label: 'Nytta och jämlikhet', question: 'Vem får nytta, och vilka grupper riskerar att missgynnas?', steering: 'Regionens arbete för jämlik hälsa och tillgänglighet. I praktiken: hjälper det de som har svårast i dag, eller bara de som redan hittar rätt?' },
  { id: 'osakerhet', label: 'Osäkerhet att undersöka', question: 'Finns det något som verkligen behöver tas reda på?', steering: 'Innovationsstödets uppdrag. I praktiken: om svaret redan är känt behövs vägledning, inte coachning.' },
  { id: 'agarskap', label: 'Lokalt ägarskap', question: 'Finns en helhetsägare och en lokal arbetsledare med avsatt tid?', steering: 'Delegationsordningen och chefens ansvar för verksamheten. I praktiken: utan avsatt tid hos verksamheten blir stödet ett utförande i stället för en förmåga.' },
  { id: 'larande', label: 'Lärande för fler', question: 'Kan andra verksamheter återanvända det som undersöks?', steering: 'Regionens mål om en lärande organisation. I praktiken: kan det bli ett fall eller en metod som andra använder?' },
  { id: 'insats', label: 'Insats och risk', question: 'Vad krävs av stödet, och vad händer om det inte blir av?', steering: 'Stödteamets kapacitet och tak. I praktiken: vad måste vi säga nej till om vi säger ja?' },
];

export const VERDICT_LABEL: Record<CriterionVerdict, string> = { starkt: 'Starkt stöd', klarlaggas: 'Behöver klarläggas', svagt: 'Svagt stöd' };

export function addAssessment(n: Need, personId: string, a: Omit<Assessment, 'id' | 'by' | 'at'>, isCoordinator: boolean, now = new Date()): Need {
  if (!isCoordinator) throw new DomainError('Bedömningen görs av stödteamet.');
  if (n.status !== 'inskickat') throw new DomainError('Bedömningen görs mellan inflöde och besked.');
  const missing = CRITERIA.filter((c) => !a.criteria[c.id]?.verdict);
  if (missing.length) throw new DomainError(`Ge ett omdöme för ${missing.map((c) => c.label.toLowerCase()).join(', ')}.`);
  if (!a.nextDecision.trim()) throw new DomainError('Skriv vilket nästa beslut som behövs.');
  const others = (n.assessments ?? []).filter((x) => x.by !== personId);
  return { ...n, assessments: [...others, { ...a, id: uid('bed'), by: personId, at: now.toISOString() }] };
}

/** Sammanställer flera bedömningar per kriterium, utan att räkna ihop dem. */
export function verdictSummary(n: Need) {
  return CRITERIA.map((c) => {
    const vs = (n.assessments ?? []).map((a) => a.criteria[c.id]?.verdict).filter(Boolean) as CriterionVerdict[];
    const agree = vs.length > 0 && vs.every((v) => v === vs[0]);
    return { ...c, verdicts: vs, agree };
  });
}

// ---------- Kapacitet ----------

const hours = (text: string) => {
  const m = text.match(/(\d+(?:[.,]\d+)?)\s*timm/);
  return m ? Number(m[1].replace(',', '.')) : 0;
};

/** Hur mycket aktivt stöd teamet redan har lovat, och när uppdragen lämnas tillbaka. */
export function capacity(db: Database) {
  const team = db.people.filter((p) => p.isCoordinator);
  const active = db.needs.filter((n) => n.assignment && n.assignment.closure !== 'avslutat');
  const rows = team.map((p) => {
    const mine = active.filter((n) => n.participants.some((x) => x.personId === p.id && x.role === 'samordnare'));
    const backup = active.filter((n) => n.assignment?.backupId === p.id);
    return {
      person: p,
      assignments: mine.map((n) => ({ need: n, hours: hours(n.assignment!.timeFromSupport), endDate: n.assignment!.endDate, backupId: n.assignment!.backupId })),
      hours: mine.reduce((s, n) => s + hours(n.assignment!.timeFromSupport), 0),
      backupFor: backup.length,
    };
  });
  const cap = supportCatalog(db).find((a) => a.id === 'innovation')?.cap;
  return { rows, total: rows.reduce((s, r) => s + r.hours, 0), activeCount: active.length, cap, inflow: db.needs.filter((n) => n.status === 'inskickat').length };
}

// ---------- Hinder ----------

export function createObstacle(db: Database, personId: string, o: { description: string; owningFunction: string; level: Obstacle['level']; needIds: string[] }, now = new Date()): Obstacle {
  if (o.description.trim().length < 10) throw new DomainError('Beskriv hindret så att den som äger frågan förstår vad som stoppar arbetet.');
  if (!o.owningFunction.trim()) throw new DomainError('Ange vilken funktion som äger frågan.');
  if (!o.needIds.length) throw new DomainError('Koppla hindret till minst ett behov.');
  if (!db.people.find((p) => p.id === personId)) throw new DomainError('Okänd person.');
  return { id: uid('hinder'), description: o.description.trim(), owningFunction: o.owningFunction.trim(), level: o.level, status: 'nytt', needIds: [...new Set(o.needIds)], createdBy: personId, at: now.toISOString() };
}

export const OBSTACLE_STATUS: Record<Obstacle['status'], string> = { nytt: 'Nytt', agt: 'Har en ägare', pagar: 'Åtgärd pågår', lost: 'Löst' };

/** Frågor som fått ”inte vi” eller ”inte nu” i flera behov hos samma funktion är kandidater till hinder. */
export function obstacleCandidates(db: Database) {
  const byActor = new Map<string, { actor: string; needIds: Set<string>; questions: string[] }>();
  for (const n of db.needs) {
    for (const h of n.handovers) {
      if (!(h.status === 'inte_nu' || h.status === 'inte_vi' || (h.status === 'tillbakalamnad' && (h.notNowUntil || h.suggestion)))) continue;
      const actorId = db.people.find((p) => p.id === h.toId)?.supportActorId ?? 'ovrigt';
      const name = supportCatalog(db, true).find((a) => a.id === actorId)?.name ?? 'Övriga';
      const r = byActor.get(actorId) ?? { actor: name, needIds: new Set<string>(), questions: [] };
      r.needIds.add(n.id); r.questions.push(h.question);
      byActor.set(actorId, r);
    }
  }
  return [...byActor.values()].filter((r) => r.needIds.size >= 1).map((r) => ({ ...r, needIds: [...r.needIds] }));
}
