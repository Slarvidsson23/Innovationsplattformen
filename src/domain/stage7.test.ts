import { describe, expect, test } from 'vitest';
import { seed } from '../store/seed';
import { backfillDiarium, diaryCsv, diaryHooks, nextDnr } from './diarium';
import { approveCase, requestReview, returnCase } from './verification';
import { dueReminders, toEvents } from './reminders';
import { changes } from '../store/remote';
import { casesFeed, openApiSpec } from './openData';
import type { Database } from './types';

const now = new Date('2026-12-05T09:00:00');
const db = seed(now, { scale: false });
const need = (d: Database, id: string) => d.needs.find((n) => n.id === id)!;

describe('diarium', () => {
  test('exempeldatan har ett diarienummer per inskickat behov, i tidsordning', () => {
    const submitted = db.needs.filter((n) => n.status !== 'utkast');
    expect(submitted.every((n) => /^IP\d{4}-\d{5}$/.test(n.registry!.dnr))).toBe(true);
    expect(new Set(submitted.map((n) => n.registry!.dnr)).size).toBe(submitted.length);
    expect(backfillDiarium(db).diarium!.length).toBeGreaterThan(db.diarium!.length); // idempotent per handling saknas medvetet: körs bara på exempeldata
  });
  test('ett nytt inskick får nästa nummer och besked registreras i samma ärende', () => {
    const draft = { ...need(db, 'behov-lokaler'), id: 'ny', status: 'utkast' as const, registry: undefined };
    const r1 = diaryHooks(db, draft, { ...draft, status: 'inskickat' }, 'lina', now);
    expect(r1.need.registry!.dnr).toBe(nextDnr(db, now));
    const r2 = diaryHooks(r1.db, r1.need, { ...r1.need, besked: { type: 'vagledning', reason: 'x', nextStep: 'y', givenBy: 'erik', at: now.toISOString() } }, 'erik', now);
    expect(r2.db.diarium!.filter((e) => e.dnr === r1.need.registry!.dnr).map((e) => e.handling)).toEqual(['Inkommet behov', 'Besked']);
  });
  test('personnummer flaggas för sekretessprövning och exporten har rubrikrad', () => {
    const p = { ...need(db, 'behov-lokaler'), id: 'pnr', status: 'utkast' as const, registry: undefined, answers: { vem: { text: 'Patient 19850101-1234', unknown: false } } };
    const r = diaryHooks(db, p, { ...p, status: 'inskickat' }, 'lina', now);
    expect(r.need.registry!.secrecyCheck).toBe(true);
    expect(diaryCsv(r.db.diarium!, (id) => id).split('\n')[0]).toMatch(/^Diarienummer;Datum;Handling/);
  });
});

describe('verifierade fall', () => {
  const caseId = 'behov-bibliotek';
  test('båda granskarna måste godkänna alla tre punkter', () => {
    const asked = requestReview(need(db, caseId), 'erik', now);
    const reviewers = asked.caseInfo!.review!.reviewers;
    expect(reviewers.length).toBeGreaterThan(0);
    expect(() => approveCase(asked, 'david', { facts: true, noPersonalData: true, openData: true })).toThrow(/Bara den ansvariga chefen/);
    expect(() => approveCase(asked, reviewers[0], { facts: true, noPersonalData: false, openData: true })).toThrow(/tre punkterna/);
    let cur = asked;
    for (const r of reviewers) cur = approveCase(cur, r, { facts: true, noPersonalData: true, openData: true }, now);
    expect(cur.caseInfo!.review!.status).toBe('verifierat');
    expect(cur.caseInfo!.origin).toBe('dokumenterat');
  });
  test('ett återvisat fall kräver en kommentar', () => {
    const asked = requestReview(need(db, caseId), 'erik', now);
    expect(() => returnCase(asked, asked.caseInfo!.review!.reviewers[0], 'Ta bort namnet i rubriken')).not.toThrow();
    expect(() => returnCase(asked, asked.caseInfo!.review!.reviewers[0], '')).toThrow();
  });
  test('öppna data kan begränsas till verifierade fall och har en OpenAPI-beskrivning', () => {
    expect(casesFeed(db, { onlyVerified: true })).toHaveLength(0);
    expect(casesFeed(db).length).toBeGreaterThan(0);
    expect(openApiSpec().info.license.name).toBe('CC0 1.0 Universal');
  });
});

describe('påminnelser', () => {
  test('försenade överlämningar och åtaganden ger påminnelser, en gång', () => {
    const later = new Date('2027-03-01T09:00:00');
    const rs = dueReminders(db, later);
    expect(rs.some((r) => r.key.startsWith('ov-sen:'))).toBe(true);
    expect(rs.some((r) => r.key.startsWith('at-sen:'))).toBe(true);
    const withSent = { ...db, events: [...db.events, ...toEvents(rs, later)] };
    expect(dueReminders(withSent, later)).toHaveLength(0);
  });
  test('en paus som når sitt datum påminner pausens ägare', () => {
    const p = need(db, 'behov-anslag');
    const rs = dueReminders(db, new Date(p.pause!.until + 'T09:00:00'));
    expect(rs.find((r) => r.key.startsWith('paus:'))?.notify).toEqual([p.pause!.ownerId]);
  });
});

describe('ändringar mot servern', () => {
  const me = 'jonas';
  test('oförändrad data ger inga anrop', () => { expect(changes(db, db, me)).toHaveLength(0); });
  test('ett ändrat behov sparas med sin version, en sammanfattning sparas aldrig', () => {
    const n = { ...need(db, 'behov-trafik'), title: 'Ny rubrik', _version: 3 };
    const s = { ...need(db, 'behov-telefon'), _access: 'summary' as const, title: 'x' };
    const next = { ...db, needs: db.needs.map((x) => (x.id === n.id ? n : x.id === s.id ? s : x)) };
    expect(changes(db, next, me).map((c) => c.kind)).toEqual(['need:behov-trafik']);
  });
  test('en mottagare skickar bara sin överlämning', () => {
    const t = { ...need(db, 'behov-trafik'), _access: 'recipient' as const };
    const prev = { ...db, needs: db.needs.map((x) => (x.id === t.id ? t : x)) };
    const h = { ...t.handovers[0], status: 'bekraftad' as const };
    const next = { ...prev, needs: prev.needs.map((x) => (x.id === t.id ? { ...t, handovers: [h, ...t.handovers.slice(1)] } : x)) };
    expect(changes(prev, next, me).map((c) => c.kind)).toEqual(['handover']);
  });
  test('nya egna händelser, lästa notiser och inställningar skickas, påminnelser från servern gör det inte', () => {
    const ev = { id: 'e-ny', at: now.toISOString(), actorId: me, needId: '', text: 'x', notify: ['erik'], read: [] };
    const rem = { ...ev, id: 'p-1', actorId: 'system', kind: 'paminnelse' as const };
    const next = { ...db, events: [...db.events, ev, rem], preferences: { ...db.preferences, [me]: { ...db.preferences[me]!, digest: 'direkt' as const } } };
    expect(changes(db, next, me).map((c) => c.kind).sort()).toEqual(['events', 'prefs']);
  });
});
