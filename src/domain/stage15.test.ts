import { describe, expect, it } from 'vitest';
import { seed } from '../store/seed';
import { changes } from '../store/remote';
import { allActions } from './actions';
import { createGroup, decisionProblem, defaultReviewAt, latestDecision, linkSuggestions, portfolioItems, portfolioSummary, removeFromGroup, reviewOrder, saveReview } from './portfolio';

const now = new Date('2026-12-05T10:00:00Z');
const db = seed(now);

describe('portföljen i demonstrationen', () => {
  it('har en grupp som prövas som ett och ska prövas igen', () => {
    const items = portfolioItems(db, now);
    const g = items.find((x) => x.id === 'grupp-besok')!;
    expect(g.kind).toBe('group');
    expect(g.needs.map((n) => n.id).sort()).toEqual(['behov-kallelser', 'behov-ombokning']);
    expect(g.due).toBe(true);
    expect(items.some((x) => x.id === 'behov-kallelser')).toBe(false);
    expect(items.some((x) => x.id === 'behov-anslag')).toBe(false); // lämnat till verksamheten
    expect(reviewOrder(items)[0].id).toBe('grupp-besok');
    const s = portfolioSummary(db, now);
    expect(s.due).toBe(1); expect(s.driv).toBe(1); expect(s.lamnade).toBe(1);
    expect(s.lastReview?.id).toBe('genomgang-oktober');
  });
  it('samordnaren ser ett kort i Idag när något ska prövas igen', () => {
    const a = allActions(db, 'nora', now).find((x) => x.key === 'portfolj-omprova');
    expect(a?.href).toBe('/samordning/portfolj');
    expect(allActions(db, 'lina', now).some((x) => x.key === 'portfolj-omprova')).toBe(false);
  });
});

describe('koppla ihop', () => {
  it('bara samordnare, minst två öppna behov, och de ansvariga får veta', () => {
    expect(() => createGroup(db, 'lina', ['behov-trafik', 'behov-kundservice'], 'Trafikinfo', '', now)).toThrow(/Samordnare/);
    expect(() => createGroup(db, 'erik', ['behov-trafik'], 'Trafikinfo', '', now)).toThrow(/två/);
    const next = createGroup(db, 'erik', ['behov-trafik', 'behov-kundservice'], 'Information vid störningar', '', now);
    const g = next.needGroups!.at(-1)!;
    expect(next.needs.find((n) => n.id === 'behov-trafik')!.groupId).toBe(g.id);
    const ev = next.events.slice(db.events.length);
    expect(ev.length).toBe(2);
    expect(ev.flatMap((e) => e.notify)).toEqual(expect.arrayContaining(['sara', 'lars']));
    expect(ev.every((e) => !e.notify.includes('erik'))).toBe(true);
    expect(portfolioItems(next, now).filter((x) => x.kind === 'group').length).toBe(2);
  });
  it('ett behov flyttas mellan grupper, och en grupp med ett behov upphör', () => {
    const moved = createGroup(db, 'erik', ['behov-ombokning', 'behov-unga'], 'Ny grupp', '', now);
    expect(moved.needGroups!.some((g) => g.id === 'grupp-besok')).toBe(false);
    expect(moved.needs.find((n) => n.id === 'behov-kallelser')!.groupId).toBeUndefined();
    const split = removeFromGroup(db, 'erik', 'grupp-besok', 'behov-ombokning');
    expect(split.needGroups!.some((g) => g.id === 'grupp-besok')).toBe(false);
    expect(split.needs.filter((n) => n.groupId === 'grupp-besok')).toHaveLength(0);
  });
  it('föreslår liknande behov som inte redan är kopplade', () => {
    const taken = new Set(db.needGroups!.flatMap((g) => g.needIds));
    for (const s of linkSuggestions(db)) {
      expect(s.needIds.length).toBeGreaterThanOrEqual(2);
      expect(s.needIds.some((id) => taken.has(id))).toBe(false);
    }
  });
});

describe('portföljgenomgång', () => {
  it('väntan kräver ett datum framåt och ett skäl', () => {
    expect(decisionProblem({ targetId: 'x', choice: 'vanta', reason: 'Kapaciteten räcker inte' }, '2026-12-05')).toMatch(/när/);
    expect(decisionProblem({ targetId: 'x', choice: 'vanta', reason: 'Kapaciteten räcker inte', reviewAt: '2026-12-01' }, '2026-12-05')).toMatch(/framåt/);
    expect(decisionProblem({ targetId: 'x', choice: 'lamna', reason: 'kort' }, '2026-12-05')).toMatch(/varför/);
    expect(decisionProblem({ targetId: 'x', choice: 'driv', reason: '' }, '2026-12-05')).toBeUndefined();
    expect(defaultReviewAt(now) > '2027-03-01').toBe(true);
  });
  it('beslut om en grupp gäller alla behov i den, sparas i behovet och ger besked', () => {
    const next = saveReview(db, 'nora', [
      { targetId: 'grupp-besok', choice: 'driv', reason: 'Tidboken får ny version i januari.' },
      { targetId: 'behov-unga', choice: 'vanta', reason: 'Väntar på sommarlovets program.', reviewAt: '2027-03-01' },
    ], 'December', now);
    for (const id of ['behov-kallelser', 'behov-ombokning']) expect(latestDecision(next.needs.find((n) => n.id === id)!)?.choice).toBe('driv');
    expect(latestDecision(next.needs.find((n) => n.id === 'behov-unga')!)?.reviewAt).toBe('2027-03-01');
    expect(next.portfolioReviews!.at(-1)!.items).toHaveLength(2);
    const ev = next.events.slice(db.events.length);
    expect(ev.length).toBe(3);
    expect(ev.find((e) => e.needId === 'behov-unga')!.text).toContain('prövas igen');
    expect(portfolioSummary(next, now).due).toBe(0);
    expect(() => saveReview(db, 'lina', [{ targetId: 'behov-unga', choice: 'driv', reason: '' }], '', now)).toThrow(/Samordnare/);
    expect(() => saveReview(db, 'nora', [], '', now)).toThrow(/minst ett/);
  });
  it('ett behov som väcks igen efter ett beslut prövas på nytt', () => {
    const n = db.needs.find((x) => x.id === 'behov-trafik')!;
    expect(latestDecision(n)?.choice).toBe('driv');
    const woke = { ...n, reopenings: [{ at: now.toISOString(), by: 'sara', reason: 'nya_omstandigheter' as const, text: 'Ny trafikplan' }] };
    expect(latestDecision(woke as typeof n)).toBeUndefined();
  });
  it('servern får grupper och genomgångar som delat material, och besluten i behoven', () => {
    const next = saveReview(createGroup(db, 'erik', ['behov-trafik', 'behov-kundservice'], 'Information vid störningar', '', now), 'erik',
      [{ targetId: 'behov-unga', choice: 'driv', reason: '' }], '', now);
    const kinds = changes(db, next, 'erik').map((c) => c.kind);
    expect(kinds.some((k) => k.startsWith('need_group:'))).toBe(true);
    expect(kinds.some((k) => k.startsWith('portfolio_review:'))).toBe(true);
    expect(kinds).toContain('need:behov-unga');
  });
});
