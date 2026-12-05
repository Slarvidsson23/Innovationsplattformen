// Delad data via Supabase. Samma gränssnitt som demonstrationens LocalRepository, så att sidorna inte behöver ändras.
// Läsning går via visible_needs(), som bara lämnar ut det personen får se enligt åtkomstmatrisen.
// Skrivning skickar bara det som ändrats: save_need med versionskontroll, update_handover för mottagare,
// nya händelser, lästa notiser, inställningar, profil och delade poster.

import type { SupabaseClient } from '@supabase/supabase-js';
import type { AppEvent, AuditEntry, ChallengeQuestion, ColleagueQuestion, ContentEdit, Scenario, Database, DiaryEntry, ExternalSignal, Gallring, Need, Obstacle, Person, Preferences, Registration, SignupPolicy, NeedGroup, PortfolioReview } from '../domain/types';
import type { Repository } from './repository';
import { DB_VERSION, DEFAULT_PREFS } from './seed';
import { SUPPORT_ACTORS } from './people';

type Row = Record<string, unknown>;

export function personFromRow(r: Row): Person {
  return {
    id: String(r.id), name: String(r.name ?? ''), title: String(r.title ?? ''), unit: String(r.unit ?? ''), initials: String(r.initials ?? ''),
    forvaltningId: (r.forvaltning_id as string) ?? undefined, enhet: (r.enhet as string) ?? undefined, jobTitle: (r.job_title as string) ?? undefined,
    level: (r.level as Person['level']) ?? 'medarbetare', stodrollId: (r.stodroll_id as string) ?? undefined,
    supportActorId: (r.support_actor_id as string) ?? undefined, isCoordinator: !!r.is_coordinator, isAdmin: !!r.is_admin, isEditor: !!r.is_editor,
    approval: (r.approval as Person['approval']) ?? 'godkand',
  };
}

export function registrationFromRow(r: Row): Registration {
  return { id: String(r.id), email: String(r.email ?? ''), name: String(r.name ?? ''), at: String(r.requested_at ?? r.updated_at ?? ''),
    approval: (r.approval as Registration['approval']) ?? 'godkand', note: (r.approval_note as string) ?? undefined,
    decidedBy: (r.approved_by as string) ?? undefined, decidedAt: (r.approved_at as string) ?? undefined };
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
  const rolesOf = (x?: Person) => `${!!x?.isCoordinator}:${!!x?.isAdmin}:${!!x?.isEditor}`;
  if (nm && pm !== nm && (pm?.name !== nm.name || pm?.title !== nm.title || pm?.unit !== nm.unit || pm?.level !== nm.level || pm?.stodrollId !== nm.stodrollId || pm?.enhet !== nm.enhet || pm?.jobTitle !== nm.jobTitle || pm?.forvaltningId !== nm.forvaltningId)) {
    out.push({ kind: 'profile', run: (sb) => sb.from('profiles').update(personToRow(nm)).eq('id', me) });
  }
  // Roller ges av en administratör via set_roles. Databasen kontrollerar behörigheten.
  const prevPeople = new Map(prev.people.map((p) => [p.id, p]));
  for (const x of next.people) {
    const p = prevPeople.get(x.id);
    if (p && rolesOf(p) !== rolesOf(x)) out.push({ kind: `roles:${x.id}`, run: (sb) => sb.rpc('set_roles', { p_person: x.id, p_coordinator: !!x.isCoordinator, p_admin: !!x.isAdmin, p_editor: !!x.isEditor }) });
  }
  // Godkännanden går via set_approval. Databasen kontrollerar att det är en administratör.
  const prevReg = new Map((prev.registrations ?? []).map((r) => [r.id, r]));
  for (const r of next.registrations ?? []) {
    const p = prevReg.get(r.id);
    if (p && p.approval !== r.approval) out.push({ kind: `approval:${r.id}`, run: (sb) => sb.rpc('set_approval', { p_person: r.id, p_approval: r.approval, p_note: r.note ?? null }) });
  }
  if (next.signupPolicy && next.signupPolicy !== prev.signupPolicy) {
    const sp = next.signupPolicy;
    out.push({ kind: 'signup_policy', run: (sb) => sb.from('signup_policy').update({ mode: sp.mode, domains: sp.domains }).eq('id', 1) });
  }
  const g0 = prev.gallring; const g1 = next.gallring;
  if (g1 && g0 !== g1) {
    for (const [k, v] of [['gallring_utkast_manader', g1.utkastManader], ['gallring_notiser_manader', g1.notiserManader], ['gallring_logg_manader', g1.loggManader]] as const) {
      out.push({ kind: `setting:${k}`, run: (sb) => sb.from('settings').update({ value: v }).eq('key', k) });
    }
  }

  const items = (kind: string, a: { id: string }[] = [], b: { id: string }[] = []) => {
    const old = new Map(a.map((x) => [x.id, x]));
    for (const x of b) if (old.get(x.id) !== x) out.push({ kind: `${kind}:${x.id}`, run: (sb) => sb.from('shared_items').upsert({ kind, id: x.id, data: x, updated_at: new Date().toISOString() }) });
  };
  const gone = (a: { id: string }[] = [], b: { id: string }[] = []) => { const ids = new Set(b.map((x) => x.id)); return a.filter((x) => !ids.has(x.id)); };
  items('obstacle', prev.obstacles as Obstacle[], next.obstacles as Obstacle[]);
  items('signal', prev.externalSignals as ExternalSignal[], next.externalSignals as ExternalSignal[]);
  items('colleague_question', prev.colleagueQuestions as ColleagueQuestion[], next.colleagueQuestions as ColleagueQuestion[]);
  items('challenge', prev.challenges, next.challenges);
  items('scenario', prev.scenarios, next.scenarios);
  items('content', prev.contentEdits, next.contentEdits);
  items('need_group', prev.needGroups ?? [], next.needGroups ?? []);
  items('portfolio_review', prev.portfolioReviews ?? [], next.portfolioReviews ?? []);
  for (const x of gone(prev.needGroups, next.needGroups)) out.push({ kind: `need_group-:${x.id}`, run: (sb) => sb.from('shared_items').delete().eq('kind', 'need_group').eq('id', x.id) });
  // Redaktören kan återställa innehåll: då tas posten bort.
  for (const x of gone(prev.contentEdits, next.contentEdits)) out.push({ kind: `content-:${x.id}`, run: (sb) => sb.from('shared_items').delete().eq('kind', 'content').eq('id', x.id) });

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
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, () => this.soon())
      .subscribe();
  }

  private cacheKey() { return `innovationsplattformen.server.${this.me}`; }
  private cached(): Database | null { try { const r = window.localStorage.getItem(this.cacheKey()); return r ? JSON.parse(r) : null; } catch { return null; } }
  private emit(db: Database) { this.latest = db; try { window.localStorage.setItem(this.cacheKey(), JSON.stringify(db)); } catch { /* full lagring */ } this.listeners.forEach((l) => l(db)); }
  private soon() { window.clearTimeout(this.timer); this.timer = window.setTimeout(() => void this.refresh(), 400); }

  async refresh(): Promise<void> {
    const sb = this.sb;
    const [people, needs, events, shared, prefs, diary, audit, settings, policy] = await Promise.all([
      sb.from('profiles').select('*'), sb.rpc('visible_needs'), sb.from('events').select('*').order('at'),
      sb.from('shared_items').select('*'), sb.from('preferences').select('data').eq('person', this.me).maybeSingle(), sb.from('diarium').select('*').order('at'),
      sb.from('audit_log').select('*').order('at', { ascending: false }).limit(1000), sb.from('settings').select('key, value'),
      sb.from('signup_policy').select('mode, domains').maybeSingle(),
    ]);
    const err = [people, needs, events, shared, diary].find((r) => r.error);
    if (err?.error) {
      const missing = /visible_needs|does not exist|Could not find|schema cache/i.test(err.error.message);
      this.onError(missing
        ? 'Databasen är inte förberedd. Kör filen supabase/migrations/20261205000000_innovationsplattformen.sql i Supabase (SQL Editor) och ladda om sidan.'
        : `Kunde inte hämta data: ${err.error.message}`);
      return;
    }
    // Den som väntar på godkännande syns inte i katalogen, utom för sig själv. Administratören ser dem som registreringar.
    const rows = (people.data ?? []) as Row[];
    const ppl = rows.filter((r) => (r.approval ?? 'godkand') === 'godkand' || r.id === this.me).map(personFromRow);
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
      externalSignals: of<ExternalSignal>('signal').sort((a, b) => (a.at < b.at ? 1 : -1)),
      colleagueQuestions: of<ColleagueQuestion>('colleague_question'),
      challenges: of<ChallengeQuestion>('challenge').sort((a, b) => (a.at < b.at ? 1 : -1)),
      scenarios: of<Scenario>('scenario').sort((a, b) => (a.at < b.at ? 1 : -1)),
      contentEdits: of<ContentEdit>('content'),
      needGroups: of<NeedGroup>('need_group'),
      portfolioReviews: of<PortfolioReview>('portfolio_review').sort((a, b) => a.at.localeCompare(b.at)),
      themeWatches, signalWatches,
      audit: (audit.data ?? []).map((r: Row): AuditEntry => ({ id: String(r.id), at: String(r.at), actor: String(r.actor ?? 'system'), tabell: String(r.tabell), rad: String(r.rad), handling: r.handling as AuditEntry['handling'], falt: (r.falt as string[]) ?? [], beskrivning: String(r.beskrivning ?? '') })).reverse(),
      registrations: rows.filter((r) => r.approval && (r.approval !== 'godkand' || r.approved_at)).map(registrationFromRow),
      signupPolicy: policy.data ? { mode: policy.data.mode as SignupPolicy['mode'], domains: (policy.data.domains as string[]) ?? [] } : undefined,
      gallring: settingsToGallring((settings.data ?? []) as { key: string; value: number }[]),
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

  async rpc(name: string, args?: Record<string, unknown>, opts?: { refresh?: boolean }): Promise<unknown> {
    const { data, error } = await this.sb.rpc(name, args ?? {});
    if (error) throw new Error(error.message);
    if (opts?.refresh !== false) await this.refresh();
    return data;
  }

  reset(): Database { void this.refresh(); return this.latest; }
  loadDeviceDrafts(): Need[] { return []; }
  saveDeviceDrafts(): void { /* med server sparas utkast i kontot */ }
  loadSession(): string | null { return this.me; }
  saveSession(): void { /* sessionen hanteras av Supabase */ }
  subscribe(cb: (db: Database) => void) { this.listeners.add(cb); return () => { this.listeners.delete(cb); }; }
}

function settingsToGallring(rows: { key: string; value: number }[]): Gallring {
  const v = (k: string, d: number) => rows.find((r) => r.key === k)?.value ?? d;
  return { utkastManader: v('gallring_utkast_manader', 12), notiserManader: v('gallring_notiser_manader', 24), loggManader: v('gallring_logg_manader', 36) };
}

function empty(): Database {
  return { version: DB_VERSION, people: [], supportActors: SUPPORT_ACTORS, needs: [], events: [], preferences: {}, obstacles: [], externalSignals: [], colleagueQuestions: [], themeWatches: {}, signalWatches: {}, diarium: [] };
}
