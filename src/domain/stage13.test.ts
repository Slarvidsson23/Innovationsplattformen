import { describe, expect, it } from 'vitest';
import { seed } from '../store/seed';
import { statusLine } from './statusLine';
import { applyEmailReply, handoverEmail, replyTarget } from './emailIntake';
import { allActions } from './actions';
import { missingEvidence, requestReview } from './verification';
import { LEARN_BY_STEP } from '../content/process';
import { COURSES } from '../content/courses';
import { TOOLS } from '../content/tools';
import { METHODS } from '../content/methods';
import type { Handover } from './types';

const now = new Date('2026-12-05T10:00:00Z');
const db = seed(now);
const need = (id: string) => db.needs.find((n) => n.id === id)!;

describe('vardagsord', () => {
  it('sidorna använder inte rollbegreppen från styrdokumenten', () => {
    const pages = import.meta.glob('../pages/*.tsx', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
    expect(Object.keys(pages).length).toBeGreaterThan(10);
    for (const [f, s] of Object.entries(pages)) expect(s, f).not.toMatch(/helhetsägar|stödsamordnar|lokal arbetsledar|bidragsgivar/i);
  });
});

describe('läget i en mening', () => {
  it('säger vem som gör nästa steg och om du behöver göra något', () => {
    const inflow = statusLine(db, need('behov-ombokning'), 'fatima', now);
    expect(inflow.text).toMatch(/besked senast/);
    expect(inflow.text).toMatch(/Du behöver inte göra något/);
    const pagar = statusLine(db, need('behov-trafik'), 'sara', now);
    expect(pagar.text.length).toBeGreaterThan(20);
    expect(statusLine(db, { ...need('behov-ingang'), status: 'avslutad', closedAt: '2026-12-01T10:00:00Z' }, 'lina', now).text).toMatch(/väcka det igen/);
  });
});

describe('svara från mejlet', () => {
  const h: Handover = { id: 'ov1', fromId: 'erik', toId: 'anna', question: 'Kan tidboken skicka sms?', wantedAnswer: 'Ja eller nej', due: '2026-12-20', status: 'skickad', supplements: [], history: [{ at: '2026-12-01T10:00:00Z', by: 'erik', action: 'skickad' }] };
  it('märkningen i ämnesraden kopplar svaret till rätt fråga eller behov', () => {
    const m = handoverEmail({ question: h.question, wantedAnswer: h.wantedAnswer, due: 'fre 18 dec', fromName: 'Erik Nord', link: 'https://x', needId: 'behov-a', handoverId: 'ov1' });
    expect(replyTarget(`Sv: ${m.subject}`)).toEqual({ kind: 'fraga', needId: 'behov-a', handoverId: 'ov1' });
    expect(replyTarget('Sv: Ditt behov har kommit in [behov:behov-x]')).toEqual({ kind: 'behov', needId: 'behov-x' });
    expect(replyTarget('Hej')).toBeUndefined();
  });
  it('ett svar blir ett besked, inte nu eller inte vi', () => {
    expect(applyEmailReply(h, 'anna', 'Ja, det går i nuvarande version.\n\nMvh Anna')).toMatchObject({ status: 'klar', answer: 'Ja, det går i nuvarande version.' });
    expect(applyEmailReply(h, 'anna', 'Inte nu, tidigast i mars.').status).toBe('inte_nu');
    expect(applyEmailReply(h, 'anna', 'Inte vi. Fråga kommunikationsavdelningen.')).toMatchObject({ status: 'inte_vi', suggestion: 'Fråga kommunikationsavdelningen.' });
    expect(() => applyEmailReply(h, 'per', 'Ja')).toThrow(/mottagaren/);
    expect(() => applyEmailReply({ ...h, status: 'klar' }, 'anna', 'Ja')).toThrow(/redan/);
  });
});

describe('reserv vid frånvaro', () => {
  it('reserven ser det kollegan håller i under perioden, inte annars', () => {
    const coord = db.needs.find((n) => n.status === 'inskickat' && n.participants.some((p) => p.role === 'samordnare'))!;
    const away = coord.participants.find((p) => p.role === 'samordnare')!.personId;
    const backup = db.people.find((p) => p.isCoordinator && p.id !== away)!.id;
    const db2 = { ...db, preferences: { ...db.preferences, [away]: { ...(db.preferences[away] ?? {}), away: { from: '2026-12-01', to: '2026-12-10', backupId: backup } } } } as typeof db;
    expect(allActions(db2, backup, now).some((a) => a.key === `reserv-${coord.id}-inflode`)).toBe(true);
    expect(allActions(db2, backup, new Date('2026-12-20T10:00:00Z')).some((a) => a.key.startsWith('reserv-'))).toBe(false);
    expect(allActions(db, backup, now).some((a) => a.key.startsWith('reserv-'))).toBe(false);
  });
});

describe('lärsteg och verifierade fall', () => {
  it('varje arbetssteg pekar på en lektion, ett verktyg och ett metodkort som finns', () => {
    for (const [s, l] of Object.entries(LEARN_BY_STEP)) {
      const c = COURSES.find((x) => x.id === l.lesson[0]);
      expect(c?.lessons.some((x) => x.id === l.lesson[1]), s).toBe(true);
      if (l.tool) expect(TOOLS.some((t) => t.id === l.tool), s).toBe(true);
      expect(METHODS.some((m) => m.id === l.method), s).toBe(true);
    }
  });
  it('ett fall utan utgångsläge och resultat kan inte skickas till granskning', () => {
    expect(missingEvidence(undefined)).toContain('utgångsläge');
    const n = need('behov-bibliotek');
    expect(() => requestReview({ ...n, caseInfo: { ...n.caseInfo!, evidence: undefined } }, 'erik', now)).toThrow(/underlaget/);
    expect(missingEvidence(n.caseInfo!.evidence)).toEqual([]);
  });
});
