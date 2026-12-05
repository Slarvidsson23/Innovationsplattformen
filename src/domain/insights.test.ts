import { seed, DEFAULT_PREFS } from '../store/seed';
import { metrics, signals, similarNeeds, stageOf, visibleInOverview, waitingBySupport } from './insights';
import { answerExercise, learningPaths, mastered, nextStep, pickExercise } from './learning';
import { active, answerSuggestion, derivedLens, effectiveTips, inferences, preferredView, rememberChoice } from './adapt';
import type { Preferences } from './types';

const now = new Date('2026-12-05T10:00:00Z');
const db = seed(now, { scale: false });
const need = (id: string) => db.needs.find((n) => n.id === id)!;
const prefs = (p: Partial<Preferences> = {}): Preferences => ({ ...DEFAULT_PREFS, ...p });

describe('översikt', () => {
  test('behov placeras där arbetet befinner sig', () => {
    expect(stageOf(need('behov-lokaler'))).toBe('inkommet');
    expect(stageOf(need('behov-kallelser'))).toBe('sjalva');
    expect(stageOf(need('behov-anslag'))).toBe('pausat');
    expect(stageOf(need('behov-telefon'))).toBe('avslutat');
  });
  test('den som inte deltar ser inte behovets namn, stödsamordnaren ser alla', () => {
    const lina = db.people.find((p) => p.id === 'lina')!;
    const erik = db.people.find((p) => p.id === 'erik')!;
    expect(visibleInOverview(need('behov-kallelser'), lina)).toBe(false);
    expect(visibleInOverview(need('behov-unga'), lina)).toBe(true);
    expect(visibleInOverview(need('behov-kallelser'), erik)).toBe(true);
  });
  test('väntan räknas per stödfunktion och frister som passerat syns', () => {
    const sys = waitingBySupport(db, now).find((r) => r.id === 'system')!;
    expect(sys.open).toBe(2);
    expect(sys.overdue).toBe(1);
  });
});

describe('signaler', () => {
  test('liknande behov från olika verksamheter hittas', () => {
    const ids = similarNeeds(need('behov-ombokning'), db.needs).map((x) => x.need.id);
    expect(ids).toContain('behov-telefon');
    expect(ids).toContain('behov-kallelser');
  });
  test('olika slags signaler tas fram och grupper slås ihop', () => {
    const s = signals(db, now);
    // Grupper av liknande behov slås ihop, så att samma behov inte syns i flera grupper.
    const lik = s.filter((x) => x.kind === 'liknande');
    expect(lik.length).toBeGreaterThanOrEqual(1);
    // Ingen grupp ryms helt i en annan.
    for (const a of lik) for (const b of lik) if (a !== b) expect(a.needIds.every((id) => b.needIds.includes(id))).toBe(false);
    expect(s.some((x) => x.kind === 'flaskhals')).toBe(true);
    expect(s.some((x) => x.kind === 'larande')).toBe(true);
  });
});

describe('mätning', () => {
  test('måtten räknas ur behoven', () => {
    const m = Object.fromEntries(metrics(db, now).map((x) => [x.id, x.value]));
    expect(m.lardom).toBe('4 av 4');
    expect(m.beslut).toBe('7');
  });
});

describe('lärresa och övningar', () => {
  test('lärresan bygger på det personen faktiskt har gjort', () => {
    const david = learningPaths(db, 'david', prefs());
    const done = david.flatMap((p) => p.steps.filter((s) => s.done).map((s) => s.id));
    expect(done).toEqual(expect.arrayContaining(['omformulerat', 'atagande', 'beslut', 'lardom']));
    expect(nextStep(learningPaths(db, 'lina', prefs()))?.step.id).toBeDefined();
  });
  test('rätt svar skjuter upp repetitionen, fel svar tar tillbaka den i morgon', () => {
    let p = prefs();
    p = { ...p, practice: answerExercise(p, 'test', true, now) };
    expect(p.practice.test).toMatchObject({ box: 1, due: '2026-12-06' });
    p = { ...p, practice: answerExercise(p, 'test', true, now) };
    expect(p.practice.test.due).toBe('2026-12-08');
    p = { ...p, practice: answerExercise(p, 'test', false, now) };
    expect(p.practice.test).toMatchObject({ box: 1, due: '2026-12-06', answered: 3, correct: 2 });
  });
  test('övningar som inte är aktuella väljs inte, och metoder man kan visas inte som grundtips', () => {
    const p = prefs({ practice: { test: { box: 3, due: '2026-12-20', answered: 3, correct: 3 } } });
    expect(pickExercise(['test'], p, now)).toBeUndefined();
    expect(mastered(p)).toEqual(['test']);
  });
});

describe('anpassning', () => {
  test('startvyn härleds ur rollerna i behoven', () => {
    expect(derivedLens(db, 'erik')).toBe('samordnare');
    expect(derivedLens(db, 'sara')).toBe('chef');
    expect(derivedLens(db, 'jonas')).toBe('ledare');
    expect(derivedLens(db, 'anna')).toBe('specialist');
  });
  test('utan samtycke sparas inga val och inget förslag ges', () => {
    const p = prefs();
    expect(rememberChoice(p, 'atagande', 'tid')).toEqual({});
  });
  test('med samtycke blir upprepade val ett förslag, som bara gäller när personen sagt ja', () => {
    let p = prefs({ learningConsent: 'ja' });
    for (let i = 0; i < 3; i++) p = { ...p, ...rememberChoice(p, 'atagande', 'tid') };
    expect(inferences(p).map((i) => i.id)).toContain('vy-tidslinje');
    expect(preferredView(p, 'atagande', 'lista')).toBe('lista');
    p = { ...p, ...answerSuggestion(p, 'vy-tidslinje', true) };
    expect(preferredView(p, 'atagande', 'lista')).toBe('tid');
    const off = { ...p, ...answerSuggestion(p, 'vy-tidslinje', false) };
    expect(preferredView(off, 'atagande', 'lista')).toBe('lista');
    expect(active(off, 'vy-tidslinje')).toBe(false);
  });
  test('flera tips som inte hjälpte ger ett förslag om färre tips', () => {
    const p = prefs({ tipFeedback: { 'a:x': 'ned', 'b:y': 'ned' } });
    expect(effectiveTips(p)).toBe('manga');
    expect(effectiveTips({ ...p, ...answerSuggestion(p, 'farre-tips', true) })).toBe('fa');
  });
});
