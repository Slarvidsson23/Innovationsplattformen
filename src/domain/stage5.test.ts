import { seed } from '../store/seed';
import { addAssessment, capacity, CRITERIA, createObstacle, obstacleCandidates, verdictSummary } from './coordination';
import { startImplementation, SCOPE_QUESTIONS, implementationSteps } from './stage2';
import { casesFeed, methodsFeed } from './openData';

const now = new Date('2026-12-05T10:00:00Z');
const db = seed(now, { scale: false });
const get = (id: string) => db.needs.find((n) => n.id === id)!;
const full = Object.fromEntries(CRITERIA.map((c) => [c.id, { verdict: 'klarlaggas' as const, note: '' }]));

describe('gemensam bedömning', () => {
  test('alla sex kriterier och ett nästa beslut krävs, och bara stödteamet bedömer', () => {
    const base = { known: '', uncertain: '', nextDecision: 'Vägvisning eller utforskning', capability: '', proposal: 'vagvisning' as const };
    expect(() => addAssessment(get('behov-lokaler'), 'erik', { ...base, criteria: {} }, true)).toThrow(/omdöme/);
    expect(() => addAssessment(get('behov-lokaler'), 'omar', { ...base, criteria: full }, false)).toThrow(/stödteamet/);
    const n = addAssessment(get('behov-ombokning'), 'erik', { ...base, criteria: full }, true, now);
    expect(n.assessments).toHaveLength(2);
    expect(verdictSummary(n).find((c) => c.id === 'osakerhet')!.agree).toBe(false);
  });
});

describe('kapacitet', () => {
  test('lovat stöd summeras per person i stödteamet, med tak och reserv', () => {
    const c = capacity(db);
    expect(c.cap).toBe(6);
    expect(c.rows.find((r) => r.person.id === 'erik')!.hours).toBe(4);
    expect(c.rows.find((r) => r.person.id === 'samir')!.backupFor).toBe(1);
  });
});

describe('hinder', () => {
  test('ett hinder kräver beskrivning, ägande funktion och minst ett behov', () => {
    expect(() => createObstacle(db, 'erik', { description: 'kort', owningFunction: 'IT', level: 'forvaltning', needIds: ['behov-trafik'] })).toThrow(/Beskriv/);
    expect(() => createObstacle(db, 'erik', { description: 'Systemet kan inte visa byten vid störning', owningFunction: '', level: 'forvaltning', needIds: ['behov-trafik'] })).toThrow(/funktion/);
    expect(createObstacle(db, 'erik', { description: 'Systemet kan inte visa byten vid störning', owningFunction: 'Systemförvaltningen', level: 'regionledning', needIds: ['behov-trafik', 'behov-trafik'] }).needIds).toEqual(['behov-trafik']);
  });
  test('inga kandidater utan inte nu eller inte vi', () => {
    expect(obstacleCandidates(db)).toHaveLength(0);
  });
});

describe('vägvalets omfattning', () => {
  test('den egna enheten behöver fyra frågor, förvaltningen fem', () => {
    expect(implementationSteps(startImplementation(get('behov-trafik'), 'sara', undefined, now, 'enhet'))).toHaveLength(4);
    expect(implementationSteps(startImplementation(get('behov-trafik'), 'sara', undefined, now, 'forvaltning'))).toHaveLength(5);
    expect(SCOPE_QUESTIONS.enhet).not.toContain(2);
  });
});

describe('öppna data', () => {
  test('fallen saknar personnamn och märker ursprung', () => {
    const json = JSON.stringify(casesFeed(db));
    for (const p of db.people) expect(json).not.toContain(p.name);
    expect(casesFeed(db).every((c) => c.ursprung === 'demoexempel')).toBe(true);
    expect(methodsFeed().length).toBeGreaterThan(5);
  });
});
