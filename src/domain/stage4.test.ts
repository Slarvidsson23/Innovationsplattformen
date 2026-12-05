import { seed, DEFAULT_PREFS } from '../store/seed';
import { badgesOf, chooseChallenge, completeChallenge, exploredMethods, milestonesOf, networkGoal, openChallenges, thank } from './engagement';
import { exportProfile, pendingSuggestions, supportLevel } from './adapt';
import { adviseNextStep, EASY, QUESTIONS } from './guide';

const now = new Date('2026-12-05T10:00:00Z');
const db = seed(now, { scale: false });
const get = (id: string) => db.needs.find((n) => n.id === id)!;

describe('milstolpar härleds ur händelser', () => {
  test('biblioteket får milstolpar för test, införande och omprövat antagande utan att någon registrerat dem', () => {
    const texts = milestonesOf(get('behov-bibliotek')).map((m) => m.text);
    expect(texts).toEqual(expect.arrayContaining(['Första testet genomfört och beslutat', 'Införandebeslut fattat', 'Ett antagande omprövat', 'Första bekräftade överlämningen']));
  });
  test('inga milstolpar för ett nytt behov', () => {
    expect(milestonesOf(get('behov-lokaler'))).toHaveLength(0);
  });
});

describe('utmaningar och tack', () => {
  test('teamet väljer själv, högst två åt gången, och en klar utmaning försvinner ur de pågående', () => {
    expect(() => chooseChallenge(get('behov-trafik'), 'erik', 'Intervjua tre berörda den här månaden', 30, now)).toThrow(/Teamet väljer/);
    let n = chooseChallenge(get('behov-trafik'), 'jonas', 'Intervjua tre berörda den här månaden', 30, now);
    n = chooseChallenge(n, 'sara', 'Gör en återblick efter nästa beslut', 30, now);
    expect(() => chooseChallenge(n, 'jonas', 'Fråga en kollega', 30, now)).toThrow(/två pågående/);
    n = completeChallenge(n, 'jonas', openChallenges(n, now)[0].id, now);
    expect(openChallenges(n, now)).toHaveLength(1);
  });
  test('man tackar någon annan, en gång per bidrag', () => {
    const n = thank(get('behov-kallelser'), 'helena', 'karin', 'Besked om mätning', now);
    expect(() => thank(n, 'helena', 'karin', 'Besked om mätning', now)).toThrow(/redan/);
    expect(() => thank(n, 'helena', 'helena', 'x', now)).toThrow(/någon annan/);
  });
});

describe('gemensamt mål och lärandemärken', () => {
  test('målet gäller nätverket och visar inte vem som ligger efter', () => {
    const g = networkGoal(db, now);
    expect(g).toMatchObject({ met: false, late: 1 });
    expect(Object.keys(g)).not.toContain('people');
  });
  test('lärandemärken kommer från verkligt arbete', () => {
    const sofia = db.people.find((p) => p.id === 'sofia')!;
    expect(badgesOf(db, sofia).map((b) => b.label)).toEqual(expect.arrayContaining(['Ledde ett test', 'Prövade ett antagande']));
    expect(exploredMethods(db, 'sofia', []).has('test')).toBe(true);
    expect(exploredMethods(db, 'lina', []).has('test')).toBe(false);
  });
});

describe('stöd som trappas ned och profilens gränser', () => {
  test('mer stöd första gången, mindre när man gjort det eller är van', () => {
    expect(supportLevel(DEFAULT_PREFS, 'test', false)).toBe('mycket');
    expect(supportLevel(DEFAULT_PREFS, 'test', true)).toBe('lite');
    expect(supportLevel({ ...DEFAULT_PREFS, experience: { test: 'van' } }, 'test', false)).toBe('minimalt');
  });
  test('inga inlärda förslag utan samtycke, även om val finns sparade', () => {
    const p = { ...DEFAULT_PREFS, viewChoices: { atagande: ['tid', 'tid', 'tid'] } };
    expect(pendingSuggestions(p)).toHaveLength(0);
    expect(pendingSuggestions({ ...p, learningConsent: 'ja' as const })).toHaveLength(1);
  });
  test('exporten innehåller allt verktyget vet om preferenserna', () => {
    const j = JSON.parse(exportProfile('Lina Holm', { ...DEFAULT_PREFS, interests: ['Delaktighet'] }));
    expect(j.preferenser.interests).toEqual(['Delaktighet']);
    expect(j.preferenser.learningConsent).toBe('ej_tillfragad');
  });
  test('lättläst finns för varje fråga i guiden', () => {
    expect(QUESTIONS.every((q) => EASY[q.id]?.question)).toBe(true);
    expect(adviseNextStep({}).title).toBeTruthy();
  });
});
