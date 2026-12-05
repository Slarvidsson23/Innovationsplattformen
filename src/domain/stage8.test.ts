import { describe, expect, test } from 'vitest';
import { seed } from '../store/seed';
import { auditEntries, deleteAccount, exportMyData, gallra, setRolesLocal, withAudit } from './audit';
import { changes } from '../store/remote';

const now = new Date('2026-12-05T09:00:00');
const db = seed(now, { scale: false });

describe('logg över ändringar', () => {
  test('ett ändrat behov ger en rad med de fält som ändrades och statusbytet', () => {
    const n = db.needs.find((x) => x.status === 'inskickat')!;
    const next = { ...db, needs: db.needs.map((x) => (x.id === n.id ? { ...x, status: 'besked' as const, title: 'Ny' } : x)) };
    const rows = auditEntries(db, next, 'erik');
    expect(rows).toHaveLength(1);
    expect(rows[0].falt).toEqual(['status', 'title']);
    expect(rows[0].beskrivning).toBe('Status inskickat → besked');
  });
  test('rollbyten loggas som roll', () => {
    const next = setRolesLocal(db, 'nora', 'anna', { isCoordinator: true, isAdmin: false });
    expect(withAudit(db, next, 'nora').audit!.at(-1)!.beskrivning).toBe('Fick rollen mottagning');
  });
  test('bara administratörer ger roller och den sista administratören finns kvar', () => {
    expect(() => setRolesLocal(db, 'erik', 'anna', { isCoordinator: true, isAdmin: false })).toThrow(/administratörer/);
    expect(() => setRolesLocal(db, 'nora', 'nora', { isCoordinator: true, isAdmin: false })).toThrow(/minst en/);
  });
});

describe('gallring och de registrerades rättigheter', () => {
  test('gamla utkast och notiser gallras, inskickade behov aldrig', () => {
    const old = { ...db.needs[0], id: 'gammalt', status: 'utkast' as const, createdAt: '2025-01-01T00:00:00Z', formulations: [] };
    const sent = { ...db.needs[0], id: 'gammalt-inskickat', status: 'inskickat' as const, createdAt: '2025-01-01T00:00:00Z', formulations: [] };
    const ev = { id: 'gammal-notis', at: '2024-01-01T00:00:00Z', actorId: 'x', needId: '', text: 'x', notify: [], read: [] };
    const r = gallra({ ...db, needs: [...db.needs, old, sent], events: [...db.events, ev] }, 'nora', now);
    expect(r.counts).toMatchObject({ utkast: 1, notiser: 1 });
    expect(r.db.needs.some((n) => n.id === 'gammalt-inskickat')).toBe(true);
  });
  test('registerutdraget innehåller profil, behov och notiser men inte administratörsflaggan', () => {
    const x = exportMyData(db, 'jonas');
    expect(x.profil?.id).toBe('jonas');
    expect(x.behov.length).toBeGreaterThan(0);
    expect(x.profil && 'isAdmin' in x.profil ? x.profil.isAdmin : undefined).toBeUndefined();
  });
  test('borttaget konto anonymiseras men inskickade behov finns kvar', () => {
    const next = deleteAccount(db, 'david');
    expect(next.people.find((p) => p.id === 'david')!.name).toBe('Borttagen användare');
    expect(next.needs.filter((n) => n.authorId === 'david' && n.status !== 'utkast').length).toBe(db.needs.filter((n) => n.authorId === 'david' && n.status !== 'utkast').length);
    expect(() => deleteAccount(db, 'nora')).toThrow(/enda administratören/);
  });
});

describe('roller mot servern', () => {
  test('ett rollbyte skickas som set_roles, inte som profiländring', () => {
    const next = { ...db, people: db.people.map((p) => (p.id === 'anna' ? { ...p, isCoordinator: true } : p)) };
    expect(changes(db, next, 'nora').map((c) => c.kind)).toEqual(['roles:anna']);
  });
});
