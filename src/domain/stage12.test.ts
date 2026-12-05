import { describe, expect, it } from 'vitest';
import { seed } from '../store/seed';
import { addFeedback, canClose, closeNeed, feedbackDue, feedbackSummary, reopenNeed } from './followup';
import { cleanBody, convertEmail, demoEmailOf, emailReply, parseAiConversion, titleFrom } from './emailIntake';
import { DEMO_ROLES, DEMO_ROLE_IDS } from '../content/demoRoles';
import { whoContacts } from './besked';

const now = new Date('2026-12-05T10:00:00Z');
const db = seed(now);
const need = (id: string) => db.needs.find((n) => n.id === id)!;

describe('en roll per funktion', () => {
  it('varje roll finns bland personerna, och ingen person är med två gånger', () => {
    expect(new Set(DEMO_ROLE_IDS).size).toBe(DEMO_ROLE_IDS.length);
    for (const id of DEMO_ROLE_IDS) expect(db.people.some((p) => p.id === id), id).toBe(true);
    const actors = DEMO_ROLES.find((g) => g.group === 'Stödfunktionerna')!.roles.map((r) => db.people.find((p) => p.id === r.personId)!.supportActorId ?? r.personId);
    expect(new Set(actors).size).toBe(actors.length);
  });
});

describe('efter stödet', () => {
  it('ett kort besked utan öppna åtaganden kan avslutas, följas upp och väckas igen', () => {
    const n = need('behov-ingang');
    expect(canClose(n, 'lina')).toBe(true);
    expect(canClose(n, 'erik')).toBe(false);
    expect(feedbackDue(n, 'lina', '2026-12-05')).toBe(true);
    const f = addFeedback(n, 'lina', { rating: 4, got: 'delvis', why: 'Skyltningen räckte inte på vintern.' }, now);
    expect(feedbackDue(f, 'lina', '2026-12-05')).toBe(false);
    expect(f.supportFeedback!.at(-1)!.beskedType).toBe('vagledning');
    const c = closeNeed(f, 'lina', 'Vi skyltar själva.', now);
    expect(c.status).toBe('avslutad');
    const r = reopenNeed(c, 'lina', 'nya_omstandigheter', 'Entrén ska byggas om i vår.', new Date('2026-12-06T10:00:00Z'));
    expect(r.status).toBe('inskickat');
    expect(r.besked).toBeUndefined();
    expect(r.beskedHistory?.at(-1)?.type).toBe('vagledning');
    expect(r.participants.some((p) => p.personId === 'erik' && p.role === 'samordnare')).toBe(true);
    expect(feedbackDue({ ...r, status: 'avslutad' }, 'lina', '2026-12-20')).toBe(true);
  });
  it('kräver ett skäl, och bara behovsägaren följer upp', () => {
    const n = need('behov-ingang');
    expect(() => addFeedback(n, 'lina', { rating: 4, got: 'ja', why: '' })).toThrow(/varför/);
    expect(() => addFeedback(n, 'erik', { rating: 4, got: 'ja', why: 'Bra stöd.' })).toThrow();
    expect(() => reopenNeed({ ...n, status: 'avslutad' }, 'lina', 'nya_omstandigheter', 'kort')).toThrow(/vad som har hänt/);
  });
  it('ett nytt kort besked frågar inte om att avsluta förrän nästa steg är taget emot', () => {
    const n = { ...need('behov-ingang'), besked: { ...need('behov-ingang').besked!, at: '2026-12-04T10:00:00Z' }, beskedAck: undefined };
    expect(canClose(n, 'lina')).toBe(false);
  });
  it('sammanställningen räknar nöjdhet, per stödform och väckta behov', () => {
    const s = feedbackSummary(db.needs);
    expect(s.count).toBeGreaterThan(0);
    expect(s.average).toBeGreaterThan(0);
    expect(s.reopened).toBeGreaterThanOrEqual(1);
    expect(s.byType.reduce((x, t) => x + t.count, 0)).toBe(s.count);
  });
});

describe('mejla in ett behov', () => {
  const body = 'Hej!\n\nSedan provtagningen flyttade kommer många patienter till fel våning. Vi har räknat till 15 personer per dag. Vi har satt upp en lapp vid hissen. Vi skulle vilja att alla hittar rätt. Vet inte vem vi ska prata med om skyltning.\n\nMed vänlig hälsning\nPetra\nSjuksköterska';
  it('tar bort hälsning och signatur', () => {
    expect(cleanBody(body)).not.toMatch(/Hej|Petra|hälsning/);
  });
  it('fördelar meningarna på behovets frågor', () => {
    const c = convertEmail('Sv: Patienter hittar inte provtagningen', body);
    expect(c.title).toBe('Patienter hittar inte provtagningen');
    expect(c.answers.sett.text).toMatch(/15 personer/);
    expect(c.answers.provat.text).toMatch(/lapp/);
    expect(c.answers.hjalp.text).toMatch(/Vet inte vem/);
    expect(c.answers.battre.text).toMatch(/hittar rätt/);
  });
  it('rubrik från första meningen när ämnet säger för lite', () => {
    expect(titleFrom('Behov', 'Anhöriga ringer flera gånger om dagen om utskrivning.')).toBe('Anhöriga ringer flera gånger om dagen om utskrivning');
  });
  it('AI-stödets svar används, och det som saknas fylls från reglerna', () => {
    const rules = convertEmail('x', body);
    const c = parseAiConversion('Rubrik: Patienter går till fel våning\nVem: Patienter som ska lämna prov\nPrövat: Okänt', rules);
    expect(c.title).toBe('Patienter går till fel våning');
    expect(c.answers.vem.text).toBe('Patienter som ska lämna prov');
    expect(c.answers.provat).toEqual(rules.answers.provat);
  });
  it('svaret säger vad som händer och bjuder in till verktyget', () => {
    const c = convertEmail('x', body);
    const r = emailReply({ title: 'T', dnr: 'IP2026-00009', due: 'fre 11 dec', answers: c.answers, siteUrl: 'https://exempel.se/', hasAccount: false });
    expect(r).toMatch(/IP2026-00009/); expect(r).toMatch(/fre 11 dec/); expect(r).toMatch(/inloggningslänk/);
    expect(demoEmailOf('Göran Lilja')).toBe('goran.lilja@regionuppsala.se');
  });
});

describe('besked', () => {
  it('varje stödform säger vem som kontaktar vem', () => {
    for (const t of ['vagledning', 'vagvisning', 'overlamning', 'utforskning', 'coachning', 'strategiskt', 'paus', 'inget_stod']) expect(whoContacts(t, 'Erik').length, t).toBeGreaterThan(10);
  });
});
