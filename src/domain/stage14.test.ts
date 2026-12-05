import { describe, expect, it } from 'vitest';
import { seed } from '../store/seed';
import { TOOLS, matrixScores, toolText } from '../content/tools';
import { METHODS } from '../content/methods';
import { autoApproved, decideRegistration, setRolesLocal } from './audit';

const now = new Date('2026-12-05T10:00:00Z');
const db = seed(now);

describe('fler verktyg', () => {
  const nya = ['testplan', 'empatikarta', 'beslutsmatris', 'riskanalys', 'kommunikationsplan', 'workshop', 'drivkraft'];
  it('de nya verktygen finns och hör till en metod i metodbanken', () => {
    for (const id of nya) {
      const t = TOOLS.find((x) => x.id === id);
      expect(t, id).toBeTruthy();
      expect(METHODS.some((m) => m.id === t!.method), `${id} → ${t!.method}`).toBe(true);
    }
    expect(new Set(TOOLS.map((t) => t.id)).size).toBe(TOOLS.length);
  });
  it('varje verktyg ger text även när det är tomt', () => {
    for (const t of TOOLS) expect(typeof toolText(t, {}), t.id).toBe('string');
  });
  it('beslutsmatrisen summerar och sorterar högst först', () => {
    const d = { fraga: 'Vad gör vi först?', rader: [['Ringa upp', '3', '4', '4', '4'], ['Ny tidbok', '5', '1', '2', '2'], ['', '', '', '', '']] };
    const s = matrixScores(d);
    expect(s.map((r) => r.alt)).toEqual(['Ringa upp', 'Ny tidbok']);
    expect(s[0].total).toBe(15);
    expect(toolText(TOOLS.find((t) => t.id === 'beslutsmatris')!, d)).toContain('Ringa upp: 15 poäng');
  });
  it('riskanalysen skriver ut varje rad', () => {
    const t = TOOLS.find((x) => x.id === 'riskanalys')!;
    const txt = toolText(t, { rader: [['Personalen hinner inte', 'Hög', 'Stor', 'Avsätt tid', 'Chefen']] });
    expect(txt).toContain('Personalen hinner inte');
    expect(txt).toContain('Avsätt tid');
  });
});

describe('nya konton', () => {
  it('regeln avgör vem som kommer in direkt', () => {
    expect(autoApproved({ mode: 'oppen', domains: [] }, 'x@gmail.com')).toBe(true);
    expect(autoApproved({ mode: 'domaner', domains: ['regionuppsala.se'] }, 'anna@RegionUppsala.se')).toBe(true);
    expect(autoApproved({ mode: 'domaner', domains: ['@regionuppsala.se'] }, 'anna@regionuppsala.se')).toBe(true);
    expect(autoApproved({ mode: 'domaner', domains: ['regionuppsala.se'] }, 'kim@gmail.com')).toBe(false);
    expect(autoApproved({ mode: 'alla_granskas', domains: ['regionuppsala.se'] }, 'anna@regionuppsala.se')).toBe(false);
  });
  it('demon har registreringar som väntar och en notis till administratören', () => {
    expect((db.registrations ?? []).filter((r) => r.approval === 'vantar').length).toBe(3);
    expect(db.events.some((e) => e.href === '/admin/registreringar' && e.notify.includes('nora'))).toBe(true);
  });
  it('bara en administratör godkänner, och beslutet loggas', () => {
    expect(() => decideRegistration(db, 'erik', 'reg-konsult', 'godkand', undefined, now.toISOString())).toThrow(/administratörer/);
    const next = decideRegistration(db, 'nora', 'reg-konsult', 'godkand', 'Konsult i projektet', now.toISOString());
    const r = next.registrations!.find((x) => x.id === 'reg-konsult')!;
    expect(r.approval).toBe('godkand');
    expect(r.decidedBy).toBe('nora');
    expect(next.audit!.at(-1)!.beskrivning).toContain('Konsult i projektet');
  });
});

describe('fler administratörer', () => {
  it('en administratör kan göra en annan till administratör, men den sista kan inte ta bort sig själv', () => {
    const a = setRolesLocal(db, 'nora', 'erik', { isCoordinator: true, isAdmin: true });
    expect(a.people.find((p) => p.id === 'erik')!.isAdmin).toBe(true);
    const b = setRolesLocal(a, 'erik', 'nora', { isCoordinator: false, isAdmin: false });
    expect(b.people.find((p) => p.id === 'nora')!.isAdmin).toBe(false);
    expect(() => setRolesLocal(b, 'erik', 'erik', { isCoordinator: true, isAdmin: false })).toThrow(/minst en/);
    expect(() => setRolesLocal(db, 'erik', 'erik', { isCoordinator: true, isAdmin: true })).toThrow(/administratörer/);
  });
});
