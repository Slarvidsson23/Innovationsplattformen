import { describe, expect, it } from 'vitest';
import { allowedActions, applyHandoverAction, createHandover, isUnanswered } from './handover';
import { accessTo, searchableText } from './access';
import { blockersForClosure, confirmClosure, decideMoreSupport, proposeClosure, requestMoreSupport } from './closure';
import { adviseNextStep } from './guide';
import { risksFor } from './risks';
import type { Need } from './types';
import { DomainError } from './util';

const base = () =>
  createHandover({ fromId: 'erik', toId: 'anna', question: 'Vilka visningslägen finns?', wantedAnswer: 'Ja eller nej', due: '2026-12-12', now: '2026-12-05T08:00:00Z' });

function need(over: Partial<Need> = {}): Need {
  return {
    id: 'n1', title: 'Hitta rätt byte', status: 'pagar', authorId: 'sara', unit: 'Trafik', theme: 'tillgänglighet',
    createdAt: '2026-11-01', answers: { vem: { text: 'Resenärer', unknown: false } }, formulations: [], sharedWith: [],
    participants: [
      { personId: 'sara', role: 'helhetsagare' },
      { personId: 'jonas', role: 'lokal' },
      { personId: 'erik', role: 'samordnare' },
    ],
    commitments: [], handovers: [], decisions: [], milestones: [],
    ...over,
  };
}

describe('överlämningens kontrakt', () => {
  it('bara mottagaren kan bekräfta, och med eget datum', () => {
    const h = base();
    expect(() => applyHandoverAction(h, { type: 'bekrafta', answerBy: '2026-12-10' }, 'erik')).toThrow(DomainError);
    const ok = applyHandoverAction(h, { type: 'bekrafta', answerBy: '2026-12-10' }, 'anna');
    expect(ok.status).toBe('bekraftad');
    expect(ok.confirmedDue).toBe('2026-12-10');
  });

  it('två samtidiga svar: det första gäller', () => {
    const h = base();
    const first = applyHandoverAction(h, { type: 'inte_nu', until: '2027-03-01' }, 'anna');
    expect(() => applyHandoverAction(first, { type: 'bekrafta', answerBy: '2026-12-10' }, 'anna')).toThrow('redan fått ett svar');
  });

  it('lämna till kollega byter mottagare och kräver ny bekräftelse', () => {
    const h = applyHandoverAction(base(), { type: 'lamna_till_kollega', newRecipientId: 'per' }, 'anna');
    expect(h.status).toBe('skickad');
    expect(h.toId).toBe('per');
    expect(allowedActions(h, 'anna')).toEqual([]);
    expect(allowedActions(h, 'per')).toContain('bekrafta');
  });

  it('obesvarad går fortfarande att svara på tills den lämnas tillbaka', () => {
    const h = base();
    expect(isUnanswered(h, new Date('2026-12-20'))).toBe(true);
    expect(allowedActions(h, 'anna')).toContain('bekrafta');
    const back = applyHandoverAction(h, { type: 'lamna_tillbaka', text: 'Ingen svarade' }, 'erik');
    expect(back.status).toBe('tillbakalamnad');
    expect(() => applyHandoverAction(back, { type: 'bekrafta', answerBy: '2026-12-22' }, 'anna')).toThrow('lämnats tillbaka');
  });

  it('komplettering efter avslut ändrar inte överlämningen', () => {
    const back = applyHandoverAction(base(), { type: 'lamna_tillbaka', text: 'Tillbaka' }, 'erik');
    const sup = applyHandoverAction(back, { type: 'komplettera', text: 'Vi har ändå tittat' }, 'anna');
    expect(sup.status).toBe('tillbakalamnad');
    expect(sup.supplements).toHaveLength(1);
  });

  it('samordnaren kan aldrig bekräfta eller besvara sakfrågan', () => {
    const h = base();
    expect(allowedActions(h, 'erik')).not.toContain('bekrafta');
    expect(allowedActions(h, 'erik')).not.toContain('besvara');
  });
});

describe('åtkomst per behov', () => {
  it('samma person kan vara deltagare i ett behov och bara mottagare i ett annat', () => {
    const h = base();
    const a = need({ id: 'a', participants: [{ personId: 'anna', role: 'bidrag' }] });
    const b = need({ id: 'b', handovers: [h] });
    expect(accessTo(a, 'anna').kind).toBe('deltagare');
    const acc = accessTo(b, 'anna');
    expect(acc.kind).toBe('mottagare');
    expect(searchableText(b, 'anna')).toBe('Vilka visningslägen finns?');
    expect(searchableText(b, 'anna')).not.toContain('Resenärer');
  });

  it('mottagningen ser inskickade behov, men inte efter ett besked utan samordning', () => {
    const inskickat = need({ status: 'inskickat', authorId: 'lina', participants: [{ personId: 'lina', role: 'helhetsagare' }] });
    expect(accessTo(inskickat, 'erik', { isReception: true }).kind).toBe('mottagning');
    expect(accessTo(inskickat, 'erik').kind).toBe('ingen');
    expect(accessTo({ ...inskickat, status: 'besked' }, 'erik', { isReception: true }).kind).toBe('ingen');
  });

  it('utkast syns bara för författaren och dem hen delat med', () => {
    const d = need({ status: 'utkast', authorId: 'lina', participants: [], sharedWith: ['omar'] });
    expect(accessTo(d, 'lina').kind).toBe('forfattare');
    expect(accessTo(d, 'omar').kind).toBe('forfattare');
    expect(accessTo(d, 'erik').kind).toBe('ingen');
  });
});

describe('avslutets kontrakt', () => {
  const withAssignment = (over: Partial<Need> = {}) =>
    need({
      assignment: { goal: 'Test', localLeadId: 'jonas', capabilities: [], alreadyCan: '', endDate: '2027-01-31', timeFromBusiness: '', timeFromSupport: '', closure: 'pagar', observations: [] },
      ...over,
    });

  it('kan inte föreslås när ett åtagande saknar bekräftad ägare', () => {
    const n = withAssignment({ commitments: [{ id: 'c', what: 'Test 3', proposedOwnerId: 'jonas', status: 'foreslaget' }] });
    expect(blockersForClosure(n)).toHaveLength(1);
    expect(() => proposeClosure(n, 'erik')).toThrow('saknar bekräftad ägare');
  });

  it('öppet specialistbesked med bekräftad ägare hindrar inte avslut', () => {
    const conf = applyHandoverAction(base(), { type: 'bekrafta', answerBy: '2027-01-20' }, 'anna');
    const n = withAssignment({ handovers: [conf] });
    const a = proposeClosure(n, 'erik');
    expect(a.closure).toBe('foreslaget');
  });

  it('begäran om mer stöd blockerar bekräftelse tills den är beslutad', () => {
    let n = withAssignment();
    n = { ...n, assignment: proposeClosure(n, 'erik') };
    n = { ...n, assignment: requestMoreSupport(n, 'jonas', 'Vi behöver hjälp med test 3') };
    expect(() => confirmClosure(n, 'jonas', '')).toThrow('väntar på beslut');
    const denied = decideMoreSupport(n, 'erik', false, 'Stödet upphör enligt överenskommelsen. Kontakta idékoordinatorn.');
    expect(denied.closure).toBe('avslutat');
    expect(denied.moreSupport?.reply).toContain('upphör');
  });

  it('bara samordnaren föreslår, bara verksamheten bekräftar', () => {
    const n = withAssignment();
    expect(() => proposeClosure(n, 'jonas')).toThrow();
    const p = { ...n, assignment: proposeClosure(n, 'erik') };
    expect(() => confirmClosure(p, 'erik', '')).toThrow();
    expect(confirmClosure(p, 'jonas', 'Vi börjar med tre intervjuer').closure).toBe('avslutat');
  });
});

describe('behovsguidens råd', () => {
  it('utgår från vilken fråga som var okänd och personens egna ord', () => {
    const advice = adviseNextStep({
      vem: { text: 'Resenärer som byter buss vid störning', unknown: false },
      idag: { text: 'De missar fungerande byten', unknown: false },
      sett: { text: '', unknown: true },
    });
    expect(advice.text).toContain('de missar fungerande byten');
    expect(advice.text.toLowerCase()).not.toContain('kväll');
  });
});

describe('frågor som behöver besked', () => {
  it('visar steg utan ägare och val som väntar hos den ansvariga chefen', () => {
    const back = { ...applyHandoverAction(base(), { type: 'lamna_tillbaka', text: 'Tidigast mars' }, 'erik') };
    const n = need({ handovers: [back], commitments: [{ id: 'c', what: 'Test 1', proposedOwnerId: 'jonas', status: 'foreslaget' }] });
    const kinds = risksFor(n).map((r) => r.kind);
    expect(kinds).toContain('utan_agare');
    expect(kinds).toContain('val_vantar');
  });
});
