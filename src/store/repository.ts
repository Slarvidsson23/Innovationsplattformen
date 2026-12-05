// Datalagret bakom ett gränssnitt. Demonstrationsversionen sparar i webbläsaren.
// I produktion byts LocalRepository mot en implementation som anropar regionens API,
// utan att sidorna behöver ändras.

import type { Database, Need } from '../domain/types';
import { DB_VERSION, seed } from './seed';

export interface Repository {
  /** Lokal demonstration eller delad data på en server. */
  readonly kind: 'lokal' | 'server';
  load(): Database;
  /** Sparar. Den tidigare versionen skickas med så att en server bara behöver ta emot det som ändrats. */
  save(db: Database, prev?: Database): void;
  /** Server: anropar en funktion i databasen, till exempel registerutdrag eller gallring. */
  rpc?(name: string, args?: Record<string, unknown>, opts?: { refresh?: boolean }): Promise<unknown>;
  /** Server: anropas när andra har ändrat data. */
  subscribe?(cb: (db: Database) => void): () => void;
  /** Server: hämtar allt på nytt. */
  refresh?(): Promise<void>;
  reset(): Database;
  /** Utkast utan inloggning sparas bara på enheten. */
  loadDeviceDrafts(): Need[];
  saveDeviceDrafts(drafts: Need[]): void;
  loadSession(): string | null;
  saveSession(personId: string | null): void;
}

const DB_KEY = 'innovationsplattformen.db.v1';
const DEVICE_KEY = 'innovationsplattformen.enhet.utkast.v1';
const SESSION_KEY = 'innovationsplattformen.session.v1';

function safeGet(key: string): string | null {
  try { return window.localStorage.getItem(key); } catch { return null; }
}
function safeSet(key: string, value: string | null): void {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch { /* lagring saknas – appen fungerar ändå under sessionen */ }
}

export class LocalRepository implements Repository {
  readonly kind = 'lokal' as const;
  load(): Database {
    const raw = safeGet(DB_KEY);
    if (raw) {
      try {
        const db = JSON.parse(raw) as Database;
        if (db.version === DB_VERSION) return db;
      } catch { /* trasig data: börja om */ }
    }
    const fresh = seed();
    this.save(fresh);
    return fresh;
  }
  save(db: Database) { safeSet(DB_KEY, JSON.stringify(db)); }
  reset(): Database {
    const fresh = seed();
    this.save(fresh);
    safeSet(DEVICE_KEY, null);
    return fresh;
  }
  loadDeviceDrafts(): Need[] {
    try { return JSON.parse(safeGet(DEVICE_KEY) ?? '[]') as Need[]; } catch { return []; }
  }
  saveDeviceDrafts(drafts: Need[]) { safeSet(DEVICE_KEY, JSON.stringify(drafts)); }
  loadSession() { return safeGet(SESSION_KEY); }
  saveSession(personId: string | null) { safeSet(SESSION_KEY, personId); }
}
