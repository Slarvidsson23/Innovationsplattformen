import { seed, DEFAULT_PREFS } from '../store/seed';
import { actionsFor } from './actions';
import { ackBesked, createTest, decideTest, finishTest, startTest, addPoint, tests } from './stage2';
import { adviseNextStep } from './guide';
import { colleagues, experiencesOf, matches, visibleExperience } from './colleagues';
import { mapFor } from '../pages/ResponsibilityMap';

const db = seed(new Date('2026-12-05T10:00:00Z'), { scale: false });
const get = (id: string) => db.needs.find((n) => n.id === id)!;
const prefsOf = () => ({ ...DEFAULT_PREFS });

describe('vem läser och vem gör', () => {
  test('den som bara ska läsa ser vem som äger nästa steg, inte steget som sin uppgift', () => {
    const a = actionsFor(db, get('behov-kundservice'), 'lars');
    expect(a[0]).toMatchObject({ kind: 'Läs beskedet' });
    expect(a[0].title).toMatch(/Erik äger nästa steg/);
    expect(actionsFor(db, get('behov-kundservice'), 'erik').some((x) => x.kind === 'Ditt åtagande')).toBe(true);
    expect(() => ackBesked(get('behov-kundservice'), 'lars', true)).toThrow(/bara läsa/);
    expect(actionsFor(db, ackBesked(get('behov-kundservice'), 'lars', false), 'lars')).toHaveLength(0);
  });
});

describe('testet bygger på det som hände', () => {
  const ready = () => {
    let n = createTest(get('behov-trafik'), 'jonas', { change: 'Skylt vid hållplatsen', prediction: 'Vi tror att åtta av tio hittar rätt hållplats.', measure: 'Hittar rätt, av tio', confidenceBefore: 60, plannedEnd: '2026-12-30' });
    const id = tests(n)[0].id;
    n = addPoint(startTest(n, id, 'jonas'), id, 'jonas', { at: '2026-12-06', value: 7 }, 'test');
    return { n, id };
  };
  test('inget är förvalt, och en delvis hållen förutsägelse kräver vad som skilde sig', () => {
    const { n, id } = ready();
    expect(() => finishTest(n, id, 'jonas', { result: 'Sju av tio hittade rätt.', confidenceAfter: 60 })).toThrow(/Välj om förutsägelsen höll/);
    expect(() => finishTest(n, id, 'jonas', { result: 'Sju av tio hittade rätt.', predictionHeld: 'delvis', confidenceAfter: 60 })).toThrow(/skilde sig/);
    const done = finishTest(n, id, 'jonas', { result: 'Sju av tio hittade rätt.', predictionHeld: 'delvis', confidenceAfter: 60, surprise: 'De som kom från stationen missade skylten.' });
    expect(() => decideTest(done, id, 'jonas', 'justera', '')).toThrow(/justera före nästa test/);
    expect(tests(decideTest(done, id, 'jonas', 'justera', 'Flytta skylten till stationens utgång.'))[0].decision).toBe('justera');
  });
  test('ett fall som mall kräver att teamet skriver vad som skiljer sig', () => {
    const t = { change: 'Sms med hyllnummer', prediction: 'Vi tror att färre missar sina tider.', measure: 'Andel', confidenceBefore: 50, plannedEnd: '2026-12-30' };
    expect(() => createTest(get('behov-ombokning'), 'fatima', { ...t, template: { fromNeedId: 'behov-bibliotek', differs: '', retest: '' } })).toThrow(/skiljer sig/);
  });
});

describe('guidens råd väger frågan inför nästa beslut tyngst', () => {
  test('var de först blir osäkra ger observation även när det är oklart vilka som berörs', () => {
    const a = adviseNextStep({ vem: { text: '', unknown: true }, idag: { text: 'Resenärer missar sitt byte.', unknown: false }, hjalp: { text: 'Var blir resenärerna först osäkra?', unknown: false } });
    expect(a.text).toMatch(/först blir osäkra/);
    expect(a.why).toMatch(/nästa beslut/);
  });
  test('hur ofta ger en räkning', () => {
    expect(adviseNextStep({ idag: { text: 'Patienter uteblir.', unknown: false }, hjalp: { text: 'Hur ofta händer det?', unknown: false } }).title).toMatch(/räkning/);
  });
});

describe('hitta en kollega', () => {
  test('erfarenhet härleds ur det personen gjort', () => {
    expect(experiencesOf(db, 'sofia').map((e) => e.kind)).toEqual(expect.arrayContaining(['test', 'aterblick', 'ledde']));
  });
  test('den som valt att inte synas visas inte', () => {
    expect(colleagues(db, 'lina', prefsOf).some((c) => c.person.id === 'sofia')).toBe(true);
    const hidden = (id: string) => ({ ...DEFAULT_PREFS, findable: id !== 'sofia' });
    expect(colleagues(db, 'lina', hidden).some((c) => c.person.id === 'sofia')).toBe(false);
  });
  test('pågående arbete visas utan namn för den som inte har tillgång', () => {
    const lina = db.people.find((p) => p.id === 'lina')!;
    const e = experiencesOf(db, 'karin').find((x) => x.needId === 'behov-kallelser')!;
    expect(visibleExperience(e, lina, db).link).toBeUndefined();
    expect(visibleExperience(e, lina, db).text).not.toMatch(/återbesök/);
    const c = colleagues(db, 'lina', prefsOf).find((x) => x.person.id === 'sofia')!;
    expect(matches(c, 'reserverade')).toBe(true);
  });
});

describe('ansvarskartan', () => {
  test('åtaganden utan ägare samlas för sig', () => {
    const m = mapFor(get('behov-unga'));
    expect(m.orphans.map((c) => c.id)).toEqual(['u-2']);
    expect(m.people.get('per')?.some((i) => i.kind === 'svarar' && i.late)).toBe(true);
  });
});
