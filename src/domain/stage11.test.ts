import { describe, expect, it } from 'vitest';
import { seed } from '../store/seed';
import { allActions, actionHref, orderActions, type Action } from './actions';
import { accessTo, ownerId, withWorkers } from './access';
import { canDecideObstacle, capacityLevers, obstacleDecider } from './coordination';
import { signalOutcomes } from './insights';
import { suggestTheme } from './ai';
import { SOURCE_LABEL } from './aiService';
import type { Need, Obstacle } from './types';

const now = new Date('2026-12-05T10:00:00Z');
const db = seed(now);

describe('rollflöden: Gör först', () => {
  it('varje uppgift i Idag gäller ett behov personen får öppna, i den vy där uppgiften görs', () => {
    for (const p of db.people) {
      for (const a of allActions(db, p.id, now)) {
        if (!a.needId) continue;
        const n = db.needs.find((x) => x.id === a.needId)!;
        const acc = accessTo(n, p.id, { isReception: p.isCoordinator });
        expect(acc.kind, `${p.name}: ${a.kind}`).not.toBe('ingen');
        if (a.anchor !== 'mottagare') expect(acc.kind, `${p.name}: ${a.kind}`).not.toBe('mottagare');
      }
    }
  });
  it('uppgifter i behov leder till sitt eget element', () => {
    for (const p of db.people) for (const a of allActions(db, p.id, now)) {
      if (a.needId && ['Ditt åtagande', 'Föreslaget till dig', 'Fråga till dig', 'Ditt besked'].includes(a.kind)) expect(actionHref(a), a.kind).toMatch(/mal=(at|ov)-/);
    }
  });
  it('den som får ett åtagande blir deltagare', () => {
    const n = { ...db.needs[0], participants: [], commitments: [{ id: 'k', what: 'x', ownerId: 'eva', status: 'bekraftat' as const }] } as Need;
    expect(withWorkers(n).participants).toEqual([{ personId: 'eva', role: 'bidrag' }]);
  });
  it('ett nytt behov som ingen tagit blir ett gemensamt kort, och den som tagit det får uppgiften', () => {
    const coords = db.people.filter((p) => p.isCoordinator);
    const open = db.needs.filter((n) => n.status === 'inskickat' && !n.participants.some((x) => x.role === 'samordnare'));
    expect(open.length).toBeGreaterThan(0);
    for (const c of coords) {
      const acts = allActions(db, c.id, now);
      expect(acts.filter((a) => a.key === 'inflode-otagna').length).toBeLessThanOrEqual(1);
      for (const a of acts.filter((x) => x.kind === 'Lämna besked')) expect(db.needs.find((n) => n.id === a.needId)!.participants.some((x) => x.personId === c.id && x.role === 'samordnare')).toBe(true);
    }
  });
  it('valet efter ett specialistbesked går före beslutet det påverkar', () => {
    const n0 = db.needs.find((n) => n.id === 'behov-trafik')!;
    const owner = ownerId(n0)!;
    const h = { ...n0.handovers[0], status: 'tillbakalamnad' as const, ownerChoice: undefined, returnText: 'IT kan inte nu.' };
    const n = { ...n0, handovers: [h, ...n0.handovers.slice(1)], nextDecision: { what: 'Vad ska test 1 gälla?', byId: owner, due: '2026-12-10' } };
    const db2 = { ...db, needs: db.needs.map((x) => (x.id === n.id ? n : x)) };
    const acts = allActions(db2, owner, now).filter((a) => a.needId === n.id);
    const { first } = orderActions(acts as Action[], 'chef');
    expect(first?.kind).toBe('Välj hur ni går vidare');
    expect(first?.unlocks).toBeTruthy();
    expect(acts.find((a) => a.kind === 'Beslut att fatta')?.waitsFor).toMatch(/Välj först/);
  });
});

describe('beslutsmandat för hinder', () => {
  const o: Obstacle = { id: 'h', description: 'Biljettsystemet saknar byten', owningFunction: 'IT', level: 'forvaltning', forvaltningId: 'trafik', status: 'nytt', needIds: [], createdBy: 'erik', at: now.toISOString() };
  it('direktören i förvaltningen beslutar, inte politiker eller sjukhusdirektören', () => {
    expect(canDecideObstacle(db, o, 'malin')).toBe(true);
    expect(canDecideObstacle(db, o, 'gunilla')).toBe(false);
    expect(canDecideObstacle(db, o, 'bengt')).toBe(false);
    expect(canDecideObstacle(db, o, 'ulla')).toBe(false);
    expect(obstacleDecider(db, o).label).toMatch(/Malin/);
  });
  it('en namngiven beslutsfattare går före nivån', () => {
    expect(canDecideObstacle(db, { ...o, deciderId: 'sara' }, 'sara')).toBe(true);
    expect(canDecideObstacle(db, { ...o, deciderId: 'sara' }, 'malin')).toBe(false);
  });
});

describe('kapacitet, signaler och tema', () => {
  it('kapacitetsvyn ger åtgärder när taket är nått', () => {
    const l = capacityLevers(db, '2026-12-05');
    expect(l.cap).toBeGreaterThan(0);
    expect(l.handBack.length + l.direct.length + l.lateSupport.length).toBeGreaterThan(0);
    for (const x of l.handBack) expect(x.why).toBeTruthy();
  });
  it('signalen visar vad den ledde till', () => {
    const s = { ...(db.externalSignals ?? [])[0], supporters: ['a', 'b'], feedback: [{ at: '', by: 'malin', text: 'Ledningen tog upp frågan.' }] };
    const out = signalOutcomes(db, s);
    expect(out[0]).toMatch(/2 kollegor/);
    expect(out).toContain('Ledningen tog upp frågan.');
  });
  it('ett ord räcker inte för ett säkert temaförslag', () => {
    const t = suggestTheme({ title: '', answers: { a: { text: 'Besökare hittar inte entrén vid Wiks slott och går fel.', unknown: false } } });
    expect(t.every((x) => !x.sure || x.theme !== 'Patientsäkerhet')).toBe(true);
    const sure = suggestTheme({ title: '', answers: { a: { text: 'Läkemedel ges fel vid överrapport mellan skift, risk för patient.', unknown: false } } });
    expect(sure[0]).toMatchObject({ theme: 'Patientsäkerhet', sure: true });
  });
  it('AI-stödet har ingen väg via ett externt konto', () => {
    expect(Object.keys(SOURCE_LABEL).sort()).toEqual(['regler', 'server']);
  });
});
