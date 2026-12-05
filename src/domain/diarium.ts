// Diariet. Ett inskickat behov registreras med ett diarienummer, eftersom det kan vara en allmän handling.
// Besked, avslut av stödet och verifierade fall registreras som handlingar i samma ärende.
// Prefixet är en inställning. Regionens registratur avgör vilket diarium och vilken ärendeserie som används.

import type { Database, DiaryEntry, Need } from './types';
import { looksLikePersonalId } from './guide';

export const DNR_PREFIX = 'IP';

export function nextDnr(db: Database, now = new Date()): string {
  const year = now.getFullYear();
  const used = (db.diarium ?? []).map((e) => e.dnr).filter((d) => d.startsWith(`${DNR_PREFIX}${year}-`)).map((d) => Number(d.split('-')[1]));
  const n = (used.length ? Math.max(...used) : 0) + 1;
  return `${DNR_PREFIX}${year}-${String(n).padStart(5, '0')}`;
}

export function needsSecrecyCheck(n: Need): boolean {
  return [n.title, ...Object.values(n.answers).map((a) => a.text)].some((t) => looksLikePersonalId(t));
}

/** Registrerar en handling. Ett behov behåller sitt diarienummer genom hela ärendet. */
export function register(db: Database, n: Need, handling: DiaryEntry['handling'], by: string, now = new Date()): { db: Database; need: Need; entry: DiaryEntry } {
  const dnr = n.registry?.dnr ?? nextDnr(db, now);
  const secrecyCheck = needsSecrecyCheck(n);
  const entry: DiaryEntry = { dnr, needId: n.id, at: now.toISOString(), handling, title: n.title, unit: n.unit, by, secrecyCheck };
  const need = n.registry ? n : { ...n, registry: { dnr, registeredAt: entry.at, secrecyCheck } };
  return { db: { ...db, diarium: [...(db.diarium ?? []), entry] }, need, entry };
}

/** Export som en ärendeförteckning. Semikolon som avgränsare, så att filen öppnas rätt i Excel på svenska. */
export function diaryCsv(entries: DiaryEntry[], nameOf: (id: string) => string): string {
  const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
  const rows = entries.map((e) => [e.dnr, e.at.slice(0, 10), e.handling, e.title, e.unit, nameOf(e.by), e.secrecyCheck ? 'Ja' : 'Nej'].map(esc).join(';'));
  return ['Diarienummer;Datum;Handling;Rubrik;Förvaltning;Registrerad av;Sekretessprövning', ...rows].join('\n');
}

/** Registrerar handlingar som uppstår när ett behov ändras: inskick, besked, avslut och verifierat fall. */
export function diaryHooks(db: Database, before: Need | undefined, after: Need, by: string, now = new Date()): { db: Database; need: Need } {
  let cur = { db, need: after };
  const add = (h: DiaryEntry['handling']) => { const r = register(cur.db, cur.need, h, by, now); cur = { db: r.db, need: r.need }; };
  if (after.status === 'inskickat' && before?.status !== 'inskickat' && !after.registry) add('Inkommet behov');
  if (after.besked && !before?.besked) add('Besked');
  if (after.assignment?.closure === 'avslutat' && before?.assignment?.closure !== 'avslutat') add('Avslut av stödet');
  if (after.caseInfo?.review?.status === 'verifierat' && before?.caseInfo?.review?.status !== 'verifierat') add('Verifierat fall');
  return cur;
}

/** Exempeldata: registrerar handlingar i tidsordning för behov som redan finns. */
export function backfillDiarium(db: Database): Database {
  const items: { at: string; needId: string; h: DiaryEntry['handling']; by: string }[] = [];
  for (const n of db.needs) {
    if (n.status === 'utkast' || !n.submittedAt) continue;
    items.push({ at: n.submittedAt, needId: n.id, h: 'Inkommet behov', by: n.authorId });
    if (n.besked) items.push({ at: n.besked.at, needId: n.id, h: 'Besked', by: n.besked.givenBy });
    if (n.assignment?.closure === 'avslutat') items.push({ at: n.assignment.endDate, needId: n.id, h: 'Avslut av stödet', by: n.assignment.closureConfirmedBy ?? n.authorId });
  }
  items.sort((a, b) => a.at.localeCompare(b.at));
  let cur = db;
  for (const it of items) {
    const n = cur.needs.find((x) => x.id === it.needId)!;
    const r = register(cur, n, it.h, it.by, new Date(it.at.length === 10 ? it.at + 'T10:00:00' : it.at));
    cur = { ...r.db, needs: cur.needs.map((x) => (x.id === n.id ? r.need : x)) };
  }
  return cur;
}
