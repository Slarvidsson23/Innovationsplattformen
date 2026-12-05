import { describe, expect, test } from 'vitest';
import { seed } from '../store/seed';
import { canSeeOverview, isLedning, withOrg } from './org';
import { allActions, beskedDue } from './actions';
import { derivedLens } from './adapt';
import { FORVALTNINGAR, STODROLLER } from '../content/organisation';

const db = seed(new Date('2026-12-05T09:00:00'), { scale: false });
const p = (id: string) => db.people.find((x) => x.id === id)!;

describe('regionens organisation', () => {
  test('åtta förvaltningar och alla exempelpersoner hör till en av dem eller till politiken', () => {
    expect(FORVALTNINGAR).toHaveLength(8);
    const ids = new Set([...FORVALTNINGAR.map((f) => f.id), 'politik']);
    for (const person of db.people) expect(ids.has(person.forvaltningId!)).toBe(true);
  });

  test('varje stödfunktion i katalogen har minst en kontaktperson med en verklig roll', () => {
    for (const s of db.supportActors) {
      const contacts = db.people.filter((x) => x.supportActorId === s.id);
      expect(contacts.length, s.name).toBeGreaterThan(0);
      for (const c of contacts) expect(STODROLLER.some((r) => r.id === c.stodrollId && r.actorId === s.id)).toBe(true);
    }
  });

  test('en stödroll ger stödfunktion, och innovationsrådgivare blir mottagning', () => {
    const tove = withOrg(p('tove'), { forvaltningId: 'ledningskontoret', enhet: 'Forsknings- och innovationsavdelningen', level: 'medarbetare', stodrollId: 'innovationsradgivare' });
    expect(tove.supportActorId).toBe('innovation');
    expect(tove.isCoordinator).toBe(true);
    expect(tove.title).toBe('Innovationsrådgivare, Forsknings- och innovationsavdelningen');
    const utan = withOrg(tove, { forvaltningId: 'akademiska', enhet: 'Hjärtmottagningen', level: 'medarbetare', jobTitle: 'Undersköterska' });
    expect(utan.supportActorId).toBeUndefined();
    expect(utan.isCoordinator).toBe(false);
    expect(utan.unit).toBe('Akademiska sjukhuset');
  });
});

describe('åtkomstmatrisen: sammanställningar', () => {
  test('stödteamet och ledningen ser översikten, medarbetare och enhetschefer gör det inte', () => {
    expect(canSeeOverview(p('erik'))).toBe(true);
    expect(canSeeOverview(p('sara'))).toBe(true); // verksamhetschef
    expect(canSeeOverview(p('malin'))).toBe(true); // direktör
    expect(canSeeOverview(p('bengt'))).toBe(true); // politiker
    expect(canSeeOverview(p('aida'))).toBe(true); // politiskt stöd
    expect(canSeeOverview(p('david'))).toBe(false);
    expect(canSeeOverview(p('omar'))).toBe(false); // enhetschef
    expect(canSeeOverview(p('anna'))).toBe(false); // specialist
    expect(isLedning(p('helena'))).toBe(false); // avdelningschef
  });

  test('en chef utan roll i något behov får chefens startvy', () => {
    expect(derivedLens(db, 'malin')).toBe('chef');
    expect(derivedLens(db, 'david')).not.toBe('chef');
  });
});

describe('Idag för mottagningen', () => {
  test('varje inskickat behov blir en handling Lämna besked, med datum för senaste besked', () => {
    const now = new Date('2026-12-05T09:00:00');
    // Den som håller i beskedet får uppgiften. Behov som ingen tagit samlas på ett gemensamt kort.
    const inflow = allActions(db, 'erik', now).filter((a) => a.kind === 'Lämna besked');
    const submitted = db.needs.filter((n) => n.status === 'inskickat');
    expect(submitted.length).toBeGreaterThan(1);
    expect(inflow.map((a) => a.needId).sort()).toEqual(submitted.filter((n) => n.participants.some((p) => p.personId === 'erik' && p.role === 'samordnare')).map((n) => n.id).sort());
    const unclaimed = submitted.filter((n) => !n.participants.some((p) => p.role === 'samordnare'));
    if (unclaimed.length) expect(allActions(db, 'erik', now).find((a) => a.key === 'inflode-otagna')?.title).toMatch(String(unclaimed.length === 1 ? 'Ett' : unclaimed.length));
    for (const a of inflow) expect(a.due).toBe(beskedDue(db.needs.find((n) => n.id === a.needId)!));
    expect(allActions(db, 'david', now).some((a) => a.kind === 'Lämna besked')).toBe(false);
  });

  test('beskedet ska komma inom en vecka från inskick', () => {
    const n = { ...db.needs[0], submittedAt: '2026-12-05' };
    expect(beskedDue(n)).toBe('2026-12-12');
  });
});

import { looksLikePersonalId } from './guide';
describe('personnummer i fritext', () => {
  test('känns igen i vanliga skrivsätt, men inte i datum och telefonnummer', () => {
    expect(looksLikePersonalId('Patienten 19850101-1234 föll')).toBe(true);
    expect(looksLikePersonalId('850101-1234')).toBe(true);
    expect(looksLikePersonalId('8501011234')).toBe(true);
    expect(looksLikePersonalId('Mötet 2026-12-05 kl 10')).toBe(false);
    expect(looksLikePersonalId('Ring 018-611 60 41')).toBe(false);
  });
});
