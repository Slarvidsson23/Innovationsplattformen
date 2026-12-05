import { describe, expect, it } from 'vitest';
import { seed } from '../store/seed';
import { addPreparation, addSummary, prepAdvice, prepProgress, summaryChange } from './exploration';
import { canAskChallenge, challengeReach, createChallenge, createScenario, validateSignal } from './foresight';
import { canEditContent, resetEdit, saveEdit, setHidden, supportCatalog } from './content';
import { METHODS, methodById, setMethodEdits } from '../content/methods';
import { addReminder, claimNeed, escalationTarget, followUpQueue, inflowQueue } from './queue';
import { assignmentCard, maskable, needCard, publicRecord, MASK_TEXT } from './printout';
import { auditEntries } from './audit';
import { DomainError } from './util';

const db = seed(new Date('2026-12-05T10:00:00Z'));
const person = (id: string) => db.people.find((p) => p.id === id)!;
const running = db.needs.find((n) => n.status === 'pagar')!;
const now = '2026-12-05T10:00:00.000Z';

describe('De fem frågorna före test', () => {
  it('räcker med en fråga, men kräver vem som beslutar', () => {
    expect(() => addPreparation(running, {}, 'helena', 'david', now)).toThrow(DomainError);
    expect(() => addPreparation(running, { berors: 'Patienter' }, undefined, 'david', now)).toThrow(/beslutar/);
    const n = addPreparation({ ...running, testPrep: [] }, { berors: 'Patienter på morgonen', test: '' }, 'helena', 'david', now);
    expect(prepProgress(n)).toMatchObject({ answered: 1, total: 5 });
    expect(n.testPrep!.at(-1)!.answers).not.toHaveProperty('test');
  });
  it('ger råd utan att stänga vägen till test', () => {
    expect(prepAdvice(undefined).kind).toBe('tomt');
    expect(prepAdvice({ answers: { berors: 'x' }, by: 'a', at: now }).kind).toBe('utforska');
    expect(prepAdvice({ answers: { berors: 'x', sett: 'y', alternativ: 'z', test: 'litet test' }, by: 'a', at: now }).kind).toBe('testa');
  });
});

describe('Överlämningens fyra fält', () => {
  const s = { seen: 'Fem intervjuer', interpret: 'Rutinen', unknown: 'Hur vanligt', propose: 'Testa' };
  it('kräver alla fyra och sparar den första versionen', () => {
    expect(() => addSummary(running, { ...s, unknown: '' }, 'david', now)).toThrow(/vet/);
    const a = addSummary({ ...running, summaries: [] }, s, 'david', now);
    const b = addSummary(a, { ...s, interpret: 'Informationen kommer för sent' }, 'david', now);
    expect(b.summaries).toHaveLength(2);
    expect(summaryChange(b).map((c) => c.field.id)).toEqual(['interpret']);
    expect(() => addSummary(b, { ...s, interpret: 'Informationen kommer för sent' }, 'david', now)).toThrow(/Inget har ändrats/);
  });
});

describe('Idékraft och framsyn', () => {
  it('låter ledningen och stödteamet ställa utmaningsfrågor', () => {
    expect(canAskChallenge(person('malin'))).toBe(true);
    expect(canAskChallenge(person('erik'))).toBe(true);
    expect(canAskChallenge(person('lina'))).toBe(false);
    expect(() => createChallenge(db, person('lina'), { question: 'En fråga om framtiden', why: 'Beslut', horizon: '' }, now)).toThrow(DomainError);
    expect(createChallenge(db, person('malin'), { question: 'Hur påverkar fler äldre vården?', why: 'Planen', horizon: '' }, now).horizon).toBe('1–3 år');
  });
  it('kräver att signalkortet säger vad som är osäkert', () => {
    expect(() => validateSignal({ seen: 'Fler resor på kvällen', source: 'Statistik', decision: 'Fordon', trigger: 'Om det fortsätter' })).toThrow(/osäkert/);
    expect(() => validateSignal({ seen: 'Fler resor på kvällen', source: 'Statistik', decision: 'Fordon', trigger: 'Om det fortsätter', uncertain: 'Om det håller' })).not.toThrow();
  });
  it('prövar minst två scenarier och räknar vad en fråga har gett', () => {
    expect(() => createScenario('samir', { title: 'Avbrott', premise: 'Anta att elen går', variants: [{ name: 'Kort', text: 'Några timmar utan el' }], affected: 'Äldre', consequence: 'Behov av reserv' }, now)).toThrow(/två varianter/);
    const reach = challengeReach(db, 'utm-storningar');
    expect(reach.signals.length).toBeGreaterThanOrEqual(2);
    expect(reach.scenarios.length).toBeGreaterThanOrEqual(1);
  });
});

describe('Redaktören', () => {
  it('ändrar tips och stödkatalog ovanpå grundinnehållet, och kan återställa', () => {
    expect(canEditContent(person('linnea'))).toBe(true);
    expect(canEditContent(person('lina'))).toBe(false);
    expect(() => saveEdit(db, person('lina'), 'method', 'test', { tip: 'x' }, now)).toThrow(DomainError);
    const edits = saveEdit({ ...db, contentEdits: [] }, person('linnea'), 'method', 'test', { action: methodById('test')!.action, answers: methodById('test')!.answers, tip: 'Ett nytt tips.' }, now);
    expect(Object.keys(edits[0].fields)).toEqual(['tip']);
    setMethodEdits(edits);
    expect(methodById('test')!.tip).toBe('Ett nytt tips.');
    const hidden = setHidden({ ...db, contentEdits: edits }, person('linnea'), 'method', 'test', true, now);
    setMethodEdits(hidden);
    expect(METHODS.some((m) => m.id === 'test')).toBe(false);
    setMethodEdits(resetEdit({ ...db, contentEdits: hidden }, person('linnea'), 'method:test'));
    expect(methodById('test')!.tip).not.toBe('Ett nytt tips.');
    setMethodEdits(db.contentEdits);
  });
  it('visar nya stödfunktioner i katalogen', () => {
    expect(supportCatalog(db).some((a) => a.id === 'vardhygien' && a.name === 'Vårdhygien')).toBe(true);
    const edits = saveEdit(db, person('nora'), 'support', 'innovation', { name: 'Region Uppsala Innovation', helpsWith: 'Allt', cap: 4 }, now);
    expect(supportCatalog({ ...db, contentEdits: edits }).find((a) => a.id === 'innovation')!.cap).toBe(4);
  });
  it('loggas', () => {
    const edits = saveEdit({ ...db, contentEdits: [] }, person('linnea'), 'support', 'vardhygien', { name: 'Vårdhygien', helpsWith: 'Hygien' }, now, true);
    expect(auditEntries({ ...db, contentEdits: [] }, { ...db, contentEdits: edits }, 'linnea')[0]).toMatchObject({ tabell: 'shared_items', handling: 'skapad', beskrivning: 'Innehåll' });
  });
});

describe('Kö och påminnelser i skala', () => {
  const today = new Date('2026-12-05T10:00:00Z');
  it('demonstrationen har många behov i alla lägen', () => {
    const by = (s: string) => db.needs.filter((n) => n.status === s).length;
    expect(db.needs.length).toBeGreaterThan(140);
    expect(by('inskickat')).toBeGreaterThan(15);
    expect(by('pagar')).toBeGreaterThan(50);
    expect(by('avslutad')).toBeGreaterThan(25);
    expect(new Set(db.needs.map((n) => n.id)).size).toBe(db.needs.length);
    expect(db.needs.every((n) => n.participants.every((p) => db.people.some((x) => x.id === p.personId)))).toBe(true);
    expect(db.needs.filter((n) => n.status !== 'utkast').every((n) => n.registry?.dnr)).toBe(true);
  });
  it('visar vem som står på tur, med de mest försenade först', () => {
    const q = inflowQueue(db, today);
    expect(q.length).toBeGreaterThan(15);
    expect(q[0].daysLeft).toBeLessThanOrEqual(q.at(-1)!.daysLeft);
    expect(q.some((x) => x.daysLeft < 0)).toBe(true);
    expect(q.some((x) => !x.claimedBy)).toBe(true);
  });
  it('samlar det som passerat sitt datum, och föreslår att lyfta efter två påminnelser', () => {
    const f = followUpQueue(db, today);
    expect(f.length).toBeGreaterThan(10);
    expect(f[0].daysLate).toBeGreaterThanOrEqual(f.at(-1)!.daysLate);
    const esc = f.find((x) => x.escalate)!;
    expect(esc).toBeTruthy();
    expect(escalationTarget(db, esc)).toBeTruthy();
    const n = addReminder(esc.need, esc, 'erik', now, escalationTarget(db, esc)!.id);
    const again = followUpQueue({ ...db, needs: db.needs.map((x) => (x.id === n.id ? n : x)) }, today).find((x) => x.key === esc.key)!;
    expect(again.escalate).toBe(false);
    expect(again.reminders.some((r) => r.escalatedTo)).toBe(true);
  });
  it('fördelar ett behov i inflödet till en i stödteamet', () => {
    const n = inflowQueue(db, today).find((x) => !x.claimedBy)!.need;
    const c = claimNeed(n, 'jenny');
    expect(c.participants.filter((p) => p.role === 'samordnare')).toEqual([{ personId: 'jenny', role: 'samordnare' }]);
    expect(() => claimNeed(running, 'jenny')).toThrow(DomainError);
  });
});

describe('Utskrift och allmän handling', () => {
  const n = db.needs.find((x) => x.assignment && x.summaries?.length && x.registry)!;
  it('har samma innehåll som behovet', () => {
    const doc = needCard(db, n);
    expect(doc.meta.find((m) => m.key === 'meta:dnr')!.value).toBe(n.registry!.dnr);
    expect(doc.sections.map((s) => s.heading)).toContain('Överlämning av utforskningen');
    expect(assignmentCard(db, n)!.sections[0].rows[0].value).toBe(n.assignment!.goal);
  });
  it('lämnar bara ut den diarieförda delen, och maskerar det som prövats', () => {
    const rows = maskable(publicRecord(db, n, { masked: new Set(), reason: '', by: 'elin' }));
    const doc = publicRecord(db, n, { masked: new Set([rows[0].key]), reason: 'Sekretess', by: 'elin' });
    const all = doc.sections.flatMap((s) => s.rows);
    expect(all.find((r) => r.key === rows[0].key)!.value).toBe(MASK_TEXT);
    expect(doc.sections.map((s) => s.heading)).not.toContain('Öppna åtaganden');
    expect(doc.footer.join(' ')).toMatch(/1 uppgift har tagits bort/);
  });
});
