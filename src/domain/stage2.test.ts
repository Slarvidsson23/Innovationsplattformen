import { seed } from '../store/seed';
import { actionsFor, allActions } from './actions';
import { ackBesked, addPoint, createTest, decideTest, finishTest, implementationBlockers, median, setCapability, shiftDetected, startTest, tests, afterClosure } from './stage2';
import { adviseNextStep } from './guide';
import type { Need } from './types';

const now = new Date('2026-12-05T10:00:00Z');
const fresh = () => seed(now, { scale: false });
const get = (db: ReturnType<typeof seed>, id: string) => db.needs.find((n) => n.id === id)!;

describe('testslingan', () => {
  const base = () => get(fresh(), 'behov-trafik');
  test('ett test kräver förutsägelse, och förutsägelsen låses när testet startar', () => {
    expect(() => createTest(base(), 'jonas', { change: 'Skylt vid hållplatsen', prediction: 'kort', measure: 'x', confidenceBefore: 50, plannedEnd: '2026-12-30' })).toThrow(/tror kommer att hända/);
    let n = createTest(base(), 'jonas', { change: 'Skylt vid hållplatsen', prediction: 'Vi tror att färre ringer kundservice vid störning.', measure: 'Samtal per störning', confidenceBefore: 60, plannedEnd: '2026-12-30' });
    const id = tests(n)[0].id;
    expect(() => addPoint(n, id, 'jonas', { at: '2026-12-06', value: 3 }, 'test')).toThrow(/Starta testet/);
    n = startTest(n, id, 'jonas', now);
    expect(() => startTest(n, id, 'jonas', now)).toThrow(/låst/);
    expect(() => finishTest(n, id, 'jonas', { result: 'Färre samtal än innan.', predictionHeld: 'ja', confidenceAfter: 80 })).toThrow(/minst en mätpunkt/);
    n = addPoint(n, id, 'jonas', { at: '2026-12-06', value: 3 }, 'test');
    n = finishTest(n, id, 'jonas', { result: 'Färre samtal än innan.', predictionHeld: 'ja', confidenceAfter: 80 });
    expect(() => decideTest(n, id, 'erik', 'fortsatt', '')).toThrow(/verksamheten/);
    n = decideTest(n, id, 'sara', 'fortsatt', 'Vi fortsätter.', now);
    expect(tests(n)[0]).toMatchObject({ status: 'beslutat', decidedBy: 'sara' });
    expect(n.milestones.some((m) => m.text.startsWith('Första testet'))).toBe(true);
  });
  test('beslut om införande startar vägvalet med fem steg som var och en har en ägare', () => {
    let n = createTest(base(), 'jonas', { change: 'Skylt vid hållplatsen', prediction: 'Vi tror att färre ringer kundservice vid störning.', measure: 'Samtal', confidenceBefore: 60, plannedEnd: '2026-12-30' });
    const id = tests(n)[0].id;
    n = startTest(n, id, 'jonas'); n = addPoint(n, id, 'jonas', { at: '2026-12-06', value: 3 }, 'test');
    n = finishTest(n, id, 'jonas', { result: 'Färre samtal än innan.', predictionHeld: 'ja', confidenceAfter: 80 });
    n = decideTest(n, id, 'sara', 'infor', 'Vi vill införa.');
    const steps = implementationBlockers(n);
    expect(steps).toHaveLength(5);
    expect(steps.every((c) => c.proposedOwnerId && c.due)).toBe(true);
    expect(steps[3].proposedOwnerId).toBe('erik');
  });
  test('kördiagrammets regel: sex punkter i rad under mittlinjen', () => {
    const bib = tests(get(fresh(), 'behov-bibliotek'))[0];
    expect(median(bib.baseline)).toBe(30.5);
    expect(shiftDetected(bib)).toBe('under');
    expect(shiftDetected(tests(get(fresh(), 'behov-kallelser'))[0])).toBeUndefined();
  });
});

describe('förmågor och avslut', () => {
  test('”vi gör det själva” kräver något som visar det', () => {
    const n = get(fresh(), 'behov-kallelser');
    expect(() => setCapability(n, 'david', 'Avdelningen följer data över tid', 'sjalva', '')).toThrow(/visar/);
    expect(setCapability(n, 'david', 'Avdelningen följer data över tid', 'sjalva', 'David ritade styrdiagrammet själv').assignment!.capabilityStatus!['Avdelningen följer data över tid'].state).toBe('sjalva');
  });
  test('avslut ger avslutsbevis och en återkoppling till stödsamordnaren om tre månader', () => {
    const n = get(fresh(), 'behov-kallelser');
    const closed = afterClosure({ ...n, assignment: { ...n.assignment!, closure: 'avslutat' } }, now);
    expect(closed.assignment!.certificateAt).toBeDefined();
    expect(closed.commitments.find((c) => c.kind === 'uppfoljning')).toMatchObject({ ownerId: 'erik', due: '2027-03-05' });
  });
});

describe('nästa handling', () => {
  test('ett besked att agera på syns för den som skickade in, tills hen tagit emot det', () => {
    const db = fresh();
    const n: Need = { ...get(db, 'behov-lokaler'), status: 'besked', besked: { type: 'vagledning', reason: 'Börja med en observation.', nextStep: 'Följ tio besökare från entrén.', givenBy: 'erik', at: '2026-12-04' } };
    expect(actionsFor(db, n, 'omar').map((a) => a.anchor)).toContain('besked');
    const acked = ackBesked(n, 'omar', true, now);
    expect(actionsFor(db, acked, 'omar').map((a) => a.title)).toContain('Följ tio besökare från entrén.');
    expect(actionsFor(db, acked, 'omar').some((a) => a.anchor === 'besked')).toBe(false);
  });
  test('stödsamordnaren ser att ett obesvarat besked ska lämnas vidare', () => {
    const db = fresh();
    expect(allActions(db, 'erik', now).some((a) => a.kind === 'Lämna beskedet vidare' && a.needId === 'behov-unga')).toBe(true);
  });
  test('den som leder ett test som passerat slutdatum uppmanas dokumentera vad hen såg', () => {
    const db = fresh();
    expect(allActions(db, 'david', now).some((a) => a.kind === 'Dokumentera vad ni såg i testet')).toBe(true);
  });
});

describe('guidens råd följer frågan', () => {
  test('frågan om var något går fel ger en observation, inte en räkning', () => {
    const a = adviseNextStep({ vem: { text: 'Besökare på kvällsarrangemang', unknown: false }, idag: { text: 'De hittar inte ingången och kommer för sent.', unknown: false }, sett: { text: '', unknown: true } });
    expect(a.text).toMatch(/tvekar|fel väg/);
  });
});
