// Mål och mått för tjänsten. Varje mått har en definition, en källa i verktygets data, ett mål och en ägare.
// Målen bygger på innovationsstrategins målbild och principer. Måtten gäller flödet, aldrig enskilda personer,
// och antal inskickade idéer räknas inte som framgång (fåfängemått).

import type { Database, Need } from './types';
import { tests } from './stage2';

export type MeasureKind = 'ledande' | 'resultat';
export interface Point { at: string; ok: boolean }
export interface Measure {
  id: string; goalId: string; label: string; definition: string; why: string; source: string; owner: string;
  kind: MeasureKind; unit: 'andel' | 'antal'; target?: number; points: (db: Database) => Point[];
}
export interface Goal { id: string; title: string; from: string; icon: 'flag' | 'spark' | 'users' | 'book' | 'shield' }

export const GOALS: Goal[] = [
  { id: 'besked', title: 'Behov får snabbt ett tydligt besked', from: 'Stödet anpassas efter verksamheternas behov', icon: 'flag' },
  { id: 'prova', title: 'Fler behov prövas i liten skala', from: 'Korta förbättringscykler och trygga testmiljöer', icon: 'spark' },
  { id: 'sjalva', title: 'Verksamheten leder förändringen själv', from: 'Hela kedjan från idé till genomförd förändring', icon: 'users' },
  { id: 'lara', title: 'Vi lär och sprider, även av det som inte fungerade', from: 'Avveckla det som inte ger resultat och ta med lärdomarna', icon: 'book' },
  { id: 'stolar', title: 'Inget faller mellan stolarna', from: 'Undanröja hinder för innovation', icon: 'shield' },
];

// Med server är personerna i sammanställningar ersatta av anonym-stod eller anonym-verksamhet.
const SUPPORT = (db: Database) => new Set([...db.people.filter((p) => p.supportActorId || p.isCoordinator).map((p) => p.id), 'anonym-stod']);
const days = (a?: string, b?: string) => (a && b ? (new Date(b.slice(0, 10)).getTime() - new Date(a.slice(0, 10)).getTime()) / 86400000 : Infinity);
const live = (db: Database) => db.needs.filter((n) => n.status !== 'utkast');
const isCaseNeed = (n: Need) => n.status === 'avslutad' && !!n.assignment?.nextTimeAnswer;

export const MEASURES: Measure[] = [
  {
    id: 'besked7', goalId: 'besked', label: 'Besked inom en vecka', unit: 'andel', target: 0.9, kind: 'ledande',
    definition: 'Andel inskickade behov som fått besked inom sju dagar från inskick.', why: 'Den som beskriver ett behov ska inte vänta ovisst.',
    source: 'Inskick och besked i behovet', owner: 'Region Uppsala Innovation',
    points: (db) => live(db).filter((n) => n.besked && n.submittedAt).map((n) => ({ at: n.besked!.at, ok: days(n.submittedAt, n.besked!.at) <= 7 })),
  },
  {
    id: 'agare', goalId: 'besked', label: 'Besked med namngiven ägare', unit: 'andel', target: 1, kind: 'ledande',
    definition: 'Andel besked där en namngiven person äger nästa steg.', why: 'Ett besked utan ägare blir ingenting.',
    source: 'Besked och deltagare i behovet', owner: 'Region Uppsala Innovation',
    points: (db) => live(db).filter((n) => n.besked).map((n) => ({ at: n.besked!.at, ok: !!n.besked!.nextStepOwnerId || n.participants.some((p) => p.role === 'helhetsagare') })),
  },
  {
    id: 'test60', goalId: 'prova', label: 'Första test inom 60 dagar', unit: 'andel', target: 0.7, kind: 'ledande',
    definition: 'Andel behov med coachning där ett första test startat inom 60 dagar från beskedet.', why: 'Ett litet test visar mer än en stor plan.',
    source: 'Besked och tester i behovet', owner: 'Den ansvariga chefen, följs upp av Region Uppsala Innovation',
    points: (db) => live(db).filter((n) => n.besked?.type === 'coachning').map((n) => { const first = tests(n).map((t) => t.startedAt ?? t.createdAt).sort()[0]; return { at: first ?? n.besked!.at, ok: days(n.besked!.at, first) <= 60 }; }),
  },
  {
    id: 'forutsagelse', goalId: 'prova', label: 'Tester med låst förutsägelse', unit: 'andel', target: 1, kind: 'ledande',
    definition: 'Andel startade tester där förutsägelsen skrevs innan start.', why: 'Utan förutsägelse går det inte att lära av resultatet.',
    source: 'Tester i behovet', owner: 'Arbetsledare',
    points: (db) => live(db).flatMap((n) => tests(n).filter((t) => t.startedAt).map((t) => ({ at: t.startedAt!, ok: t.prediction.trim().length > 0 }))),
  },
  {
    id: 'verksamheten', goalId: 'sjalva', label: 'Moment som verksamheten leder', unit: 'andel', target: 0.75, kind: 'ledande',
    definition: 'Andel åtaganden med ägare där ägaren arbetar i verksamheten, inte i en stödfunktion.', why: 'Stödet ska göra sig överflödigt, inte göra jobbet.',
    source: 'Åtaganden i behovet', owner: 'Region Uppsala Innovation',
    points: (db) => { const s = SUPPORT(db); return live(db).flatMap((n) => n.commitments.filter((c) => c.ownerId).map((c) => ({ at: c.due ?? n.createdAt, ok: !s.has(c.ownerId!) }))); },
  },
  {
    id: 'fortsatter', goalId: 'sjalva', label: 'Uppdrag där verksamheten fortsätter själv', unit: 'andel', target: 0.8, kind: 'resultat',
    definition: 'Andel avslutade uppdrag där verksamheten har skrivit vad den leder själv efteråt.', why: 'Förmåga som stannar kvar är det egentliga resultatet.',
    source: 'Avslutet av uppdraget', owner: 'Den ansvariga chefen',
    points: (db) => live(db).filter((n) => n.assignment?.closure === 'avslutat').map((n) => ({ at: n.assignment!.endDate, ok: !!n.assignment!.closureAnswers?.selfLead })),
  },
  {
    id: 'aterblick', goalId: 'lara', label: 'Beslutade tester med återblick', unit: 'andel', target: 0.9, kind: 'ledande',
    definition: 'Andel tester med beslut där teamet också gjort en återblick.', why: 'Återblicken är det som gör ett resultat till en lärdom.',
    source: 'Tester och beslutsanteckningar', owner: 'Arbetsledare',
    points: (db) => live(db).flatMap((n) => tests(n).filter((t) => t.status === 'beslutat').map((t) => ({ at: t.decidedAt ?? t.createdAt, ok: n.decisions.some((d) => d.testId === t.id) }))),
  },
  {
    id: 'fall', goalId: 'lara', label: 'Avslutade behov som blivit fall', unit: 'andel', target: 0.5, kind: 'resultat',
    definition: 'Andel avslutade behov som finns i casebanken så att andra kan använda dem.', why: 'Spridning är en del av innovationsstrategin.',
    source: 'Avslutade behov och casebanken', owner: 'Region Uppsala Innovation',
    points: (db) => db.needs.filter((n) => n.status === 'avslutad').map((n) => ({ at: n.assignment?.endDate ?? n.createdAt, ok: isCaseNeed(n) })),
  },
  {
    id: 'avvecklat', goalId: 'lara', label: 'Avslutade försök med lärdom', unit: 'antal', kind: 'resultat',
    definition: 'Antal tester som avslutats med en dokumenterad motivering.', why: 'Att avsluta det som inte fungerar räknas som framgång, inte som misslyckande.',
    source: 'Testbeslut', owner: 'Den ansvariga chefen',
    points: (db) => live(db).flatMap((n) => tests(n).filter((t) => t.decision === 'avsluta').map((t) => ({ at: t.decidedAt ?? t.createdAt, ok: !!t.decisionText }))),
  },
  {
    id: 'frist', goalId: 'stolar', label: 'Överlämningar besvarade inom frist', unit: 'andel', target: 0.85, kind: 'ledande',
    definition: 'Andel överlämningar där mottagaren svarat eller bekräftat innan fristen gick ut.', why: 'Väntan hos stödfunktioner är det vanligaste stoppet.',
    source: 'Överlämningarnas historik', owner: 'Respektive stödfunktion',
    points: (db) => live(db).flatMap((n) => n.handovers.map((h) => { const firstReply = h.history.find((e) => e.by === h.toId && e.action !== 'skickad'); return { at: h.due, ok: !!firstReply && firstReply.at.slice(0, 10) <= h.due }; })),
  },
  {
    id: 'hinder', goalId: 'stolar', label: 'Hinder med ägare', unit: 'andel', target: 1, kind: 'ledande',
    definition: 'Andel registrerade hinder som har en ansvarig person eller ett beslut.', why: 'Ett hinder utan ägare blir kvar.',
    source: 'Hinder i Översikt', owner: 'Ledningen',
    points: (db) => (db.obstacles ?? []).map((o) => ({ at: o.at, ok: !!o.ownerId || !!o.decision || o.status === 'lost' })),
  },
];

export interface MeasureValue { value: number; n: number; met?: boolean; series: number[]; trend: 'up' | 'down' | 'flat' }

/** Värdet nu och en serie över de senaste sex månaderna (andel eller antal per månad). */
export function evaluate(m: Measure, db: Database, now = new Date()): MeasureValue {
  const pts = m.points(db);
  const value = m.unit === 'antal' ? pts.filter((p) => p.ok).length : pts.length ? pts.filter((p) => p.ok).length / pts.length : 0;
  const months = [5, 4, 3, 2, 1, 0].map((k) => { const d = new Date(now.getFullYear(), now.getMonth() - k, 1); return d.toISOString().slice(0, 7); });
  // Kumulativ serie: värdet som det såg ut i slutet av varje månad.
  const series = months.map((mo) => { const upto = pts.filter((p) => p.at.slice(0, 7) <= mo); return m.unit === 'antal' ? upto.filter((p) => p.ok).length : upto.length ? upto.filter((p) => p.ok).length / upto.length : 0; });
  const delta = series[5] - series[2];
  return { value, n: pts.length, met: m.target === undefined ? undefined : value >= m.target, series, trend: Math.abs(delta) < 0.02 ? 'flat' : delta > 0 ? 'up' : 'down' };
}
