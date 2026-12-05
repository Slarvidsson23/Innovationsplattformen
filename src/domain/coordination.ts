// Samordning för ett stödteam som delar på arbetet: gemensam bedömning, kapacitet och hinder.
// Omdömena räknas aldrig ihop till en poäng. De är ett gemensamt underlag för samtalet.

import type { Assessment, CriterionVerdict, Database, Need, Obstacle } from './types';
import { supportCatalog } from './content';
import { DomainError, formatDate, uid } from './util';
import { forvaltning } from '../content/organisation';
const forvaltningName = (id?: string) => forvaltning(id)?.name;

/**
 * De sex kriterierna från tjänstebeskrivningen. Kopplingen till styrdokument är formulerad som exempel
 * och ska ersättas med regionens aktuella regionplan och förvaltningarnas verksamhetsplaner.
 */
export const CRITERIA: { id: string; label: string; question: string; steering: string }[] = [
  { id: 'strategi', label: 'Strategisk relevans', question: 'Hur kopplar behovet till regionplanen och förvaltningens mål?', steering: 'Regionplanen och förvaltningens verksamhetsplan. I praktiken: finns ett mål som blir lättare att nå om det här löses?' },
  { id: 'nytta', label: 'Nytta och jämlikhet', question: 'Vem får nytta, och vilka grupper riskerar att missgynnas?', steering: 'Regionens arbete för jämlik hälsa och tillgänglighet. I praktiken: hjälper det de som har svårast i dag, eller bara de som redan hittar rätt?' },
  { id: 'osakerhet', label: 'Osäkerhet att undersöka', question: 'Finns det något som verkligen behöver tas reda på?', steering: 'Innovationsstödets uppdrag. I praktiken: om svaret redan är känt behövs vägledning, inte coachning.' },
  { id: 'agarskap', label: 'Lokalt ägarskap', question: 'Finns en ansvarig chef och en arbetsledare med avsatt tid?', steering: 'Delegationsordningen och chefens ansvar för verksamheten. I praktiken: utan avsatt tid hos verksamheten blir stödet ett utförande i stället för en förmåga.' },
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
  const out: Obstacle = { id: uid('hinder'), description: o.description.trim(), owningFunction: o.owningFunction.trim(), level: o.level, status: 'nytt', needIds: [...new Set(o.needIds)], createdBy: personId, at: now.toISOString() };
  return { ...out, forvaltningId: obstacleForvaltning(db, out) };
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

/** Vem som har mandat att besluta om ett hinder. Andra ser hindret och kan läsa underlag, begära komplettering
 *  eller skicka frågan till rätt nivå, men inte spara ett beslut. */
export function obstacleDecider(db: Database, o: Obstacle): { personIds: string[]; label: string } {
  const name = (id: string) => db.people.find((p) => p.id === id)?.name ?? id;
  if (o.deciderId) return { personIds: [o.deciderId], label: name(o.deciderId) };
  if (o.level === 'regionledning') {
    const ids = db.people.filter((p) => p.level === 'direktor' && p.forvaltningId === 'ledningskontoret').map((p) => p.id);
    return { personIds: ids, label: ids.length ? `Regiondirektören (${ids.map(name).join(', ')})` : 'Regiondirektören' };
  }
  const f = o.forvaltningId ?? obstacleForvaltning(db, o);
  const ids = db.people.filter((p) => p.level === 'direktor' && f && p.forvaltningId === f).map((p) => p.id);
  const fname = forvaltningName(f);
  return { personIds: ids, label: ids.length ? `${ids.map(name).join(', ')}, direktör ${fname ? `för ${fname}` : ''}`.trim() : `Förvaltningsdirektören${fname ? ` för ${fname}` : ''}` };
}

/** Den förvaltning där flest av hindrets behov hör hemma, räknat på de ansvariga cheferna. */
export function obstacleForvaltning(db: Database, o: Obstacle): string | undefined {
  const count = new Map<string, number>();
  for (const id of o.needIds) {
    const n = db.needs.find((x) => x.id === id);
    const owner = n && db.people.find((p) => p.id === (n.participants.find((x) => x.role === 'helhetsagare')?.personId ?? n.authorId));
    if (owner?.forvaltningId) count.set(owner.forvaltningId, (count.get(owner.forvaltningId) ?? 0) + 1);
  }
  return [...count.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
}

export function canDecideObstacle(db: Database, o: Obstacle, personId?: string | null): boolean {
  return !!personId && obstacleDecider(db, o).personIds.includes(personId);
}

/** Vad stödteamet kan göra när kapaciteten är full: uppdrag som kan lämnas tillbaka, behov som kan få vägledning direkt
 *  och åtaganden som kräver ett gemensamt omprioriteringsbeslut. Underlag till veckans genomgång. */
export function capacityLevers(db: Database, today = new Date().toISOString().slice(0, 10)) {
  const c = capacity(db);
  const soon = (d?: string, days = 14) => !!d && (Date.parse(d) - Date.parse(today)) / 86400000 <= days;
  const active = db.needs.filter((n) => n.assignment && n.assignment.closure !== 'avslutat');
  const handBack = active.map((n) => {
    const a = n.assignment!;
    const caps = Object.values(a.capabilityStatus ?? {});
    const self = caps.filter((x) => x.state === 'sjalva').length;
    const why = a.closure === 'foreslaget' ? 'Avslut är redan föreslaget och väntar på verksamheten.'
      : caps.length && self === caps.length ? `Verksamheten klarar alla ${caps.length} förmågor själv.`
      : a.endDate < today ? `Uppdraget skulle ha lämnats tillbaka ${formatDate(a.endDate)}.`
      : caps.length && self / caps.length >= 0.5 && soon(a.endDate, 21) ? `Klarar ${self} av ${caps.length} förmågor och uppdraget slutar snart.`
      : '';
    return { need: n, why, hours: hours(a.timeFromSupport) };
  }).filter((x) => x.why).sort((a, b) => b.hours - a.hours);
  const direct = db.needs.filter((n) => n.status === 'inskickat').map((n) => {
    const props = (n.assessments ?? []).map((x) => x.proposal);
    const light = props.filter((p) => p === 'vagledning' || p === 'vagvisning' || p === 'overlamning').length;
    const why = light && light >= props.length / 2 ? `${light} av ${props.length} bedömningar föreslår ${props.includes('vagvisning') ? 'vägvisning' : 'vägledning'}.`
      : !props.length && Object.values(n.answers).filter((a) => a.unknown).length === 0 && Object.values(n.answers).some((a) => /redan|finns|vet inte vem/i.test(a.text)) ? 'Beskrivningen tyder på att någon annan redan äger frågan.'
      : '';
    return { need: n, why };
  }).filter((x) => x.why);
  const lateSupport = active.flatMap((n) => n.commitments.filter((k) => k.ownerId && db.people.find((p) => p.id === k.ownerId)?.isCoordinator && k.status !== 'klart' && k.status !== 'avbrutet' && soon(k.due, 7)).map((k) => ({ need: n, commitment: k })));
  const over = c.cap ? Math.max(0, c.activeCount - c.cap) : 0;
  const freed = handBack.reduce((s, x) => s + x.hours, 0);
  return { ...c, over, handBack, direct, lateSupport, freed };
}
