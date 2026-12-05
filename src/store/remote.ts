// Delad data via Supabase. Samma gränssnitt som demonstrationens LocalRepository, så att sidorna inte behöver ändras.
// Läsning går via visible_needs(), som bara lämnar ut det personen får se enligt åtkomstmatrisen.
// Skrivning skickar bara det som ändrats: save_need med versionskontroll, update_handover för mottagare,
// nya händelser, lästa notiser, inställningar, profil och delade poster.

import type { SupabaseClient } from '@supabase/supabase-js';
import type { AppEvent, ColleagueQuestion, Database, DiaryEntry, ExternalSignal, Need, Obstacle, Person, Preferences } from '../domain/types';
import type { Repository } from './repository';
import { DB_VERSION, DEFAULT_PREFS } from './seed';
import { SUPPORT_ACTORS } from './people';

type Row = Record<string, unknown>;

export function personFromRow(r: Row): Person {
  return {
    id: String(r.id), name: String(r.name ?? ''), title: String(r.title ?? ''), unit: String(r.unit ?? ''), initials: String(r.initials ?? ''),
    forvaltningId: (r.forvaltning_id as string) ?? undefined, enhet: (r.enhet as string) ?? undefined, jobTitle: (r.job_title as string) ?? undefined,
    level: (r.level as Person['level']) ?? 'medarbetare', stodrollId: (r.stodroll_id as string) ?? undefined,
    supportActorId: (r.support_actor_id as string) ?? undefined, isCoordinator: !!r.is_coordinator,
  };
}

export function personToRow(p: Person): Row {
  return { name: p.name, initials: p.initials, title: p.title, unit: p.unit, forvaltning_id: p.forvaltningId ?? null, enhet: p.enhet ?? null,
    job_title: p.jobTitle ?? null, level: p.level ?? 'medarbetare', stodroll_id: p.stodrollId ?? null, support_actor_id: p.supportActorId ?? null };
}

export function eventFromRow(r: Row): AppEvent {
  return { id: String(r.id), at: String(r.at), actorId: (r.actor as string) ?? 'system', needId: (r.need_id as string) ?? '', href: (r.href as string) ?? undefined,
    text: String(r.text), notify: (r.notify as string[]) ?? [], read: (r.read as string[]) ?? [], kind: (r.kind as AppEvent['kind']) ?? 'handelse', key: (r.key as string) ?? undefined };
}

export interface Change { kind: string; run: (sb: SupabaseClient) => PromiseLike<unknown> }

/** Det som har ändrats mellan två versioner, som anrop mot servern. Ren funktion, testas utan server. */
export function changes(prev: Database, next: Database, me: string): Change[] {
  const out: Change[] = [];
  const prevNeeds = new Map(prev.needs.map((n) => [n.id, n]));
  for (const n of next.needs) {
    const p = prevNeeds.get(n.id);
    if (p === n || n._access === 'summary') continue;
    if (n._access === 'recipient') {
      for (const h of n.handovers) {
        if (p?.handovers.find((x) => x.id === h.id) !== h) out.push({ kind: 'handover', run: (sb) => sb.rpc('update_handover', { p_need_id: n.id, p_handover: h }) });
      }
      continue;
    }
    const { _access, _version, ...doc } = n; void _access;
    out.push({ kind: `need:${n.id}`, run: (sb) => sb.rpc('save_need', { p_need: doc, p_expected_version: _version ?? null }) });
  }
  const nextIds = new Set(next.needs.map((n) => n.id));
  for (const p of prev.needs) if (!nextIds.has(p.id) && p.status === 'utkast' && p.authorId === me) out.push({ kind: 'delete', run: (sb) => sb.from('needs').delete().eq('id', p.id) });

  const prevEv = new Map(prev.events.map((e) => [e.id, e]));
  const fresh = next.events.filter((e) => !prevEv.has(e.id) && e.actorId === me && e.kind !== 'paminnelse');
  if (fresh.length) out.push({ kind: 'events', run: (sb) => sb.from('events').insert(fresh.map((e) => ({ id: e.id, at: e.at, actor: me, need_id: e.needId || null, href: e.href ?? null, text: e.text, notify: e.notify, kind: 'handelse' }))) });
  const read = next.events.filter((e) => e.read.includes(me) && !(prevEv.get(e.id)?.read.includes(me) ?? false)).map((e) => e.id);
  if (read.length) out.push({ kind: 'read', run: (sb) => sb.rpc('mark_read', { p_ids: read }) });

  if (next.preferences[me] !== prev.preferences[me] && next.preferences[me]) {
    const data = next.preferences[me];
    out.push({ kind: 'prefs', run: (sb) => sb.from('preferences').upsert({ person: me, data, updated_at: new Date().toISOString() }) });
  }
  const pm = prev.people.find((p) => p.id === me); const nm = next.people.find((p) => p.id === me);
  if (nm && pm !== nm) out.push({ kind: 'profile', run: (sb) => sb.from('profiles').update(personToRow(nm)).eq('id', me) });

  const items = (kind: string, a: { id: string }[] = [], b: { id: string }[] = []) => {
    const old = new Map(a.map((x) => [x.id, x]));
    for (const x of b) if (old.get(x.id) !== x) out.push({ kind: `${kind}:${x.id}`, run: (sb) => sb.from('shared_items').upsert({ kind, id: x.id, data: x, updated_at: new Date().toISOString() }) });
  };
  items('obstacle', prev.obstacles as Obstacle[], next.obstacles as Obstacle[]);
  items('signal', prev.externalSignals as ExternalSignal[], next.externalSignals as ExternalSignal[]);
  items('colleague_question', prev.colleagueQuestions as ColleagueQuestion[], next.colleagueQuestions as ColleagueQuestion[]);

  const watching = (db: Database) => new Set(Object.entries(db.themeWatches ?? {}).filter(([, ids]) => ids.includes(me)).map(([t]) => t));
  const was = watching(prev); const is = watching(next);
  for (const t of is) if (!was.has(t)) out.push({ kind: 'theme+', run: (sb) => sb.from('shared_items').insert({ kind: 'theme_watch', id: `${t}::${me}`, data: { theme: t, personId: me } }) });
  for (const t of was) if (!is.has(t)) out.push({ kind: 'theme-', run: (sb) => sb.from('shared_items').delete().eq('kind', 'theme_watch').eq('id', `${t}::${me}`) });

  const sw = (db: Database) => db.signalWatches ?? {};
  for (const [id, w] of Object.entries(sw(next))) if (sw(prev)[id] !== w) out.push({ kind: 'signal_watch', run: (sb) => sb.from('shared_items').upsert({ kind: 'signal_watch', id, data: w }) });
  for (const id of Object.keys(sw(prev))) if (!(id in sw(next))) out.push({ kind: 'signal_watch-', run: (sb) => sb.from('shared_items').delete().eq('kind', 'signal_watch').eq('id', id) });
  return out;
}

export class RemoteRepository implements Repository {
  readonly kind = 'server' as const;
  private latest: Database;
  private listeners = new Set<(db: Database) => void>();
  private queue: Promise<void> = Promise.resolve();
  private timer: number | undefined;

  constructor(private sb: SupabaseClient, private me: string, private onError: (msg: string) => void) {
    this.latest = this.cached() ?? empty();
    void this.refresh();
    this.sb.channel('andringar')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'needs' }, () => this.soon())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'events' }, () => this.soon())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'shared_items' }, () => this.soon())
      .subscribe();
  }

  private cacheKey() { return `innovationsplattformen.server.${this.me}`; }
  private cached(): Database | null { try { const r = window.localStorage.getItem(this.cacheKey()); return r ? JSON.parse(r) : null; } catch { return null; } }
  private emit(db: Database) { this.latest = db; try { window.localStorage.setItem(this.cacheKey(), JSON.stringify(db)); } catch { /* full lagring */ } this.listeners.forEach((l) => l(db)); }
  private soon() { window.clearTimeout(this.timer); this.timer = window.setTimeout(() => void this.refresh(), 400); }

  async refresh(): Promise<void> {
    const sb = this.sb;
    const [people, needs, events, shared, prefs, diary] = await Promise.all([
      sb.from('profiles').select('*'), sb.rpc('visible_needs'), sb.from('events').select('*').order('at'),
      sb.from('shared_items').select('*'), sb.from('preferences').select('data').eq('person', this.me).maybeSingle(), sb.from('diarium').select('*').order('at'),
    ]);
    const err = [people, needs, events, shared, diary].find((r) => r.error);
    if (err?.error) {
      const missing = /visible_needs|does not exist|Could not find|schema cache/i.test(err.error.message);
      this.onError(missing
        ? 'Databasen är inte förberedd. Kör filen supabase/migrations/20261205000000_innovationsplattformen.sql i Supabase (SQL Editor) och ladda om sidan.'
        : `Kunde inte hämta data: ${err.error.message}`);
      return;
    }
    const ppl = (people.data ?? []).map(personFromRow);
    const items = (shared.data ?? []) as { kind: string; id: string; data: unknown }[];
    const of = <T,>(k: string) => items.filter((x) => x.kind === k).map((x) => x.data as T);
    const themeWatches: Record<string, string[]> = {};
    for (const w of of<{ theme: string; personId: string }>('theme_watch')) (themeWatches[w.theme] ??= []).push(w.personId);
    const signalWatches: Database['signalWatches'] = {};
    for (const x of items.filter((i) => i.kind === 'signal_watch')) signalWatches[x.id] = x.data as never;
    this.emit({
      version: DB_VERSION,
      people: ppl,
      supportActors: SUPPORT_ACTORS.map((a) => ({ ...a, contactPersonIds: ppl.filter((p) => p.supportActorId === a.id).map((p) => p.id) })),
      needs: ((needs.data ?? []) as Need[]),
      events: (events.data ?? []).map(eventFromRow),
      preferences: { [this.me]: { ...DEFAULT_PREFS, ...((prefs.data?.data as Partial<Preferences>) ?? {}) } },
      obstacles: of<Obstacle>('obstacle'),
      externalSignals: of<ExternalSignal>('signal'),
      colleagueQuestions: of<ColleagueQuestion>('colleague_question'),
      themeWatches, signalWatches,
      diarium: (diary.data ?? []).map((r: Row): DiaryEntry => ({ dnr: String(r.dnr), needId: String(r.need_id), at: String(r.at), handling: r.handling as DiaryEntry['handling'], title: String(r.title), unit: String(r.unit ?? ''), by: String(r.by ?? 'system'), secrecyCheck: !!r.secrecy_check })),
    });
  }

  load(): Database { return this.latest; }

  save(next: Database, prev?: Database): void {
    const base = prev ?? this.latest;
    this.latest = next;
    const list = changes(base, next, this.me);
    if (!list.length) return;
    this.queue = this.queue.then(async () => {
      let conflict = false;
      for (const c of list) {
        const { error } = (await c.run(this.sb)) as { error: { message: string } | null };
        if (error) {
          conflict ||= /konflikt/.test(error.message);
          this.onError(/konflikt/.test(error.message) ? 'Någon annan ändrade behovet samtidigt. Du ser nu den senaste versionen. Gör om din ändring om den behövs.' : `Kunde inte spara: ${error.message}`);
        }
      }
      // Hämta det servern har sparat: nya versioner, diarienummer och andras ändringar.
      await this.refresh();
      void conflict;
    });
  }

  reset(): Database { void this.refresh(); return this.latest; }
  loadDeviceDrafts(): Need[] { return []; }
  saveDeviceDrafts(): void { /* med server sparas utkast i kontot */ }
  loadSession(): string | null { return this.me; }
  saveSession(): void { /* sessionen hanteras av Supabase */ }
  subscribe(cb: (db: Database) => void) { this.listeners.add(cb); return () => { this.listeners.delete(cb); }; }
}

function empty(): Database {
  return { version: DB_VERSION, people: [], supportActors: SUPPORT_ACTORS, needs: [], events: [], preferences: {}, obstacles: [], externalSignals: [], colleagueQuestions: [], themeWatches: {}, signalWatches: {}, diarium: [] };
}
