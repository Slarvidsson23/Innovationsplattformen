-- Innovationsplattformen: schema, åtkomstregler och funktioner för Supabase (Postgres 15+).
-- Åtkomsten följer åtkomstmatrisen i utvecklingsspecifikationen, avsnitt 5:
--   full       = författare, deltagare, delat utkast, samordnare i behovet, mottagningen för inskickade behov
--   recipient  = mottagare av en överlämning: ser bara sin fråga
--   summary    = stödteam och ledning: ser flödet utan innehåll och utan personer
-- Licens: EUPL-1.2

create schema if not exists app;

-- ---------- Hjälpfunktioner ----------
create or replace function app.try_uuid(t text) returns uuid language plpgsql immutable as $$
begin return t::uuid; exception when others then return null; end $$;

create or replace function app.uuids(arr jsonb) returns uuid[] language sql immutable as $$
  select coalesce(array_agg(app.try_uuid(x)) filter (where app.try_uuid(x) is not null), '{}') from jsonb_array_elements_text(coalesce(arr, '[]')) x
$$;

-- ---------- Personer ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  name text not null default '',
  initials text not null default '',
  title text not null default '',
  unit text not null default '',
  forvaltning_id text,
  enhet text,
  job_title text,
  level text not null default 'medarbetare' check (level in ('medarbetare','enhetschef','avdelningschef','verksamhetschef','direktor','politiker','politiskt_stod')),
  stodroll_id text,
  support_actor_id text,
  -- Mottagning och stödsamordnare. Sätts av en administratör, inte av personen själv.
  is_coordinator boolean not null default false,
  is_admin boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function app.is_coordinator(uid uuid) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select is_coordinator from public.profiles where id = uid), false) $$;
create or replace function app.is_admin(uid uuid) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = uid), false) $$;
create or replace function app.is_ledning(uid uuid) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select level in ('verksamhetschef','direktor','politiker','politiskt_stod') from public.profiles where id = uid), false) $$;
create or replace function app.is_archivist(uid uuid) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select stodroll_id = 'arkivarie' from public.profiles where id = uid), false) $$;
create or replace function app.is_support(uid uuid) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select support_actor_id is not null or is_coordinator from public.profiles where id = uid), false) $$;

-- Ny användare: en profil skapas när någon loggar in första gången med engångslänk.
create or replace function app.on_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin insert into public.profiles (id, email) values (new.id, new.email) on conflict (id) do nothing; return new; end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function app.on_new_user();

-- Personen får inte ge sig själv rollen mottagning eller administratör.
create or replace function app.protect_profile() returns trigger language plpgsql as $$
begin
  -- Utan inloggad användare är det servern eller en administratör i databasen som ändrar.
  if auth.uid() is not null and not app.is_admin(auth.uid()) then
    new.is_coordinator := old.is_coordinator;
    new.is_admin := old.is_admin;
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists protect_profile on public.profiles;
create trigger protect_profile before update on public.profiles for each row execute function app.protect_profile();

alter table public.profiles enable row level security;
-- Katalogen (namn, titel, förvaltning) syns för alla inloggade. Inställningar ligger i en egen tabell.
drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select to authenticated using (true);
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles for update to authenticated using (id = auth.uid() or app.is_admin(auth.uid())) with check (id = auth.uid() or app.is_admin(auth.uid()));

-- Inställningar: syns bara för personen själv. Inga undantag för chefer.
create table if not exists public.preferences (
  person uuid primary key references public.profiles(id) on delete cascade,
  data jsonb not null default '{}',
  updated_at timestamptz not null default now()
);
alter table public.preferences enable row level security;
drop policy if exists prefs_own on public.preferences;
create policy prefs_own on public.preferences for all to authenticated using (person = auth.uid()) with check (person = auth.uid());

-- ---------- Behov ----------
create table if not exists public.needs (
  id text primary key,
  data jsonb not null,
  status text not null,
  author_id uuid not null,
  participant_ids uuid[] not null default '{}',
  recipient_ids uuid[] not null default '{}',
  shared_with uuid[] not null default '{}',
  coordinator_id uuid,
  unit text,
  theme text,
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
create index if not exists needs_participants on public.needs using gin (participant_ids);
create index if not exists needs_recipients on public.needs using gin (recipient_ids);

-- Kolumnerna för åtkomst räknas alltid fram ur dokumentet, så att de inte kan bli fel.
create or replace function app.need_columns() returns trigger language plpgsql as $$
begin
  new.status := coalesce(new.data->>'status', 'utkast');
  new.data := jsonb_set(new.data, '{id}', to_jsonb(new.id));
  new.participant_ids := app.uuids((select coalesce(jsonb_agg(p->'personId'), '[]') from jsonb_array_elements(coalesce(new.data->'participants', '[]')) p));
  new.recipient_ids := app.uuids((select coalesce(jsonb_agg(h->'toId'), '[]') from jsonb_array_elements(coalesce(new.data->'handovers', '[]')) h));
  new.shared_with := app.uuids(new.data->'sharedWith');
  new.coordinator_id := (select app.try_uuid(p->>'personId') from jsonb_array_elements(coalesce(new.data->'participants', '[]')) p where p->>'role' = 'samordnare' limit 1);
  new.unit := new.data->>'unit';
  new.theme := new.data->>'theme';
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end $$;
drop trigger if exists need_columns on public.needs;
create trigger need_columns before insert or update on public.needs for each row execute function app.need_columns();

create or replace function app.need_access(n public.needs, uid uuid) returns text language sql stable security definer set search_path = public as $$
  select case
    when uid is null then 'none'
    when n.author_id = uid or uid = any(n.participant_ids) or n.coordinator_id = uid then 'full'
    when n.status = 'utkast' and uid = any(n.shared_with) then 'full'
    when n.status = 'utkast' then 'none'
    when n.status = 'inskickat' and app.is_coordinator(uid) then 'full'
    when uid = any(n.recipient_ids) then 'recipient'
    when app.is_coordinator(uid) or app.is_ledning(uid) then 'summary'
    else 'none' end
$$;

alter table public.needs enable row level security;
drop policy if exists needs_read on public.needs;
create policy needs_read on public.needs for select to authenticated using (app.need_access(needs, auth.uid()) = 'full');
drop policy if exists needs_insert on public.needs;
create policy needs_insert on public.needs for insert to authenticated with check (author_id = auth.uid());
drop policy if exists needs_update on public.needs;
create policy needs_update on public.needs for update to authenticated
  using (app.need_access(needs, auth.uid()) = 'full')
  with check (author_id = auth.uid() or auth.uid() = any(participant_ids) or app.is_coordinator(auth.uid()));
drop policy if exists needs_delete_draft on public.needs;
create policy needs_delete_draft on public.needs for delete to authenticated using (author_id = auth.uid() and status = 'utkast');

-- Anonymisering för sammanställningar: personer ersätts av vilken sida de står på.
create or replace function app.side(person text) returns text language sql stable security definer set search_path = public as $$
  select case when person is null then null when app.is_support(app.try_uuid(person)) then 'anonym-stod' else 'anonym-verksamhet' end $$;

-- Det en person får se av ett behov, enligt åtkomstmatrisen.
create or replace function app.need_view(n public.needs, uid uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare a text := app.need_access(n, uid);
begin
  if a = 'full' then
    return n.data || jsonb_build_object('_access', 'full', '_version', n.version);
  elsif a = 'recipient' then
    return jsonb_build_object('id', n.id, 'title', n.data->'title', 'unit', n.unit, 'theme', n.theme, 'status', n.status,
      'authorId', n.data->'authorId', 'createdAt', n.data->'createdAt', 'answers', '{}'::jsonb,
      'formulations', '[]'::jsonb, 'participants', '[]'::jsonb, 'sharedWith', '[]'::jsonb, 'commitments', '[]'::jsonb,
      'decisions', '[]'::jsonb, 'milestones', '[]'::jsonb,
      'handovers', (select coalesce(jsonb_agg(h), '[]') from jsonb_array_elements(coalesce(n.data->'handovers', '[]')) h
                    where h->>'toId' = uid::text or exists (select 1 from jsonb_array_elements(h->'history') e where e->>'action' = 'lamna_till_kollega' and e->>'by' = uid::text)),
      '_access', 'recipient', '_version', n.version);
  elsif a = 'summary' then
    return jsonb_build_object('id', n.id, 'title', '', 'unit', n.unit, 'theme', n.theme, 'status', n.status,
      'authorId', app.side(n.data->>'authorId'), 'createdAt', n.data->'createdAt', 'submittedAt', n.data->'submittedAt',
      'answers', '{}'::jsonb, 'formulations', '[]'::jsonb, 'participants', '[]'::jsonb, 'sharedWith', '[]'::jsonb, 'milestones', '[]'::jsonb,
      'besked', case when n.data ? 'besked' then jsonb_build_object('type', n.data->'besked'->'type', 'at', n.data->'besked'->'at', 'reason', '', 'nextStep', '',
                       'givenBy', app.side(n.data->'besked'->>'givenBy'), 'nextStepOwnerId', app.side(n.data->'besked'->>'nextStepOwnerId')) end,
      'commitments', (select coalesce(jsonb_agg(jsonb_build_object('id', c->'id', 'what', '', 'status', c->'status', 'due', c->'due', 'kind', c->'kind', 'ownerId', app.side(c->>'ownerId'))), '[]')
                      from jsonb_array_elements(coalesce(n.data->'commitments', '[]')) c),
      'handovers', (select coalesce(jsonb_agg(jsonb_build_object('id', h->'id', 'question', '', 'wantedAnswer', '', 'status', h->'status', 'due', h->'due', 'confirmedDue', h->'confirmedDue',
                      'fromId', app.side(h->>'fromId'), 'toId', app.side(h->>'toId'), 'supplements', '[]'::jsonb,
                      'history', (select coalesce(jsonb_agg(jsonb_build_object('at', e->'at', 'action', e->'action', 'by', case when e->>'by' = h->>'toId' then app.side(h->>'toId') else app.side(e->>'by') end)), '[]') from jsonb_array_elements(coalesce(h->'history', '[]')) e))), '[]')
                    from jsonb_array_elements(coalesce(n.data->'handovers', '[]')) h),
      'tests', (select coalesce(jsonb_agg(jsonb_build_object('id', t->'id', 'change', '', 'prediction', case when coalesce(t->>'prediction', '') <> '' then 'finns' else '' end, 'measure', '',
                      'status', t->'status', 'createdAt', t->'createdAt', 'startedAt', t->'startedAt', 'plannedEnd', t->'plannedEnd', 'decision', t->'decision',
                      'decisionText', case when coalesce(t->>'decisionText', '') <> '' then 'finns' end, 'decidedAt', t->'decidedAt',
                      'ownerId', app.side(t->>'ownerId'), 'decidedBy', app.side(t->>'decidedBy'), 'createdBy', app.side(t->>'createdBy'),
                      'baseline', '[]'::jsonb, 'points', '[]'::jsonb, 'confidenceBefore', 0)), '[]')
                from jsonb_array_elements(coalesce(n.data->'tests', '[]')) t),
      'decisions', (select coalesce(jsonb_agg(jsonb_build_object('id', d->'id', 'at', d->'at', 'by', app.side(d->>'by'), 'testId', d->'testId', 'kind', d->'kind', 'decision', '')), '[]')
                    from jsonb_array_elements(coalesce(n.data->'decisions', '[]')) d),
      'assignment', case when n.data ? 'assignment' then jsonb_build_object('closure', n.data->'assignment'->'closure', 'endDate', n.data->'assignment'->'endDate',
                      'goal', '', 'capabilities', '[]'::jsonb, 'alreadyCan', '', 'timeFromBusiness', '', 'timeFromSupport', '', 'observations', '[]'::jsonb,
                      'localLeadId', app.side(n.data->'assignment'->>'localLeadId'),
                      'closureAnswers', case when n.data->'assignment' ? 'closureAnswers' then jsonb_build_object('selfLead', 'finns', 'nextStepBy', '', 'returnWhen', '') end,
                      'nextTimeAnswer', n.data->'assignment'->'nextTimeAnswer') end,
      'implementation', n.data->'implementation', 'caseInfo', n.data->'caseInfo', 'registry', n.data->'registry',
      '_access', 'summary', '_version', n.version);
  end if;
  return null;
end $$;

create or replace function public.visible_needs() returns setof jsonb language sql stable security definer set search_path = public as $$
  select app.need_view(n, auth.uid()) from public.needs n where app.need_access(n, auth.uid()) <> 'none'
$$;

-- Spara ett behov med kontroll av version, så att två personer inte skriver över varandra.
create or replace function public.save_need(p_need jsonb, p_expected_version integer) returns jsonb language plpgsql security invoker set search_path = public as $$
declare cur public.needs; clean jsonb := p_need - '_access' - '_version'; saved public.needs;
begin
  select * into cur from public.needs where id = p_need->>'id';
  if not found then
    if exists (select 1 from public.needs where id = p_need->>'id') then raise exception 'behorighet' using errcode = '42501'; end if;
    insert into public.needs (id, data, status, author_id) values (p_need->>'id', clean, coalesce(clean->>'status', 'utkast'), auth.uid()) returning * into saved;
  else
    if p_expected_version is not null and cur.version <> p_expected_version then
      raise exception 'konflikt: behovet har ändrats av någon annan' using errcode = 'P0001', hint = 'version ' || cur.version;
    end if;
    update public.needs set data = clean, version = cur.version + 1 where id = cur.id returning * into saved;
    if not found then raise exception 'behorighet' using errcode = '42501'; end if;
  end if;
  return app.need_view(saved, auth.uid());
end $$;

-- En mottagare ändrar bara sin egen överlämning, aldrig resten av behovet.
create or replace function public.update_handover(p_need_id text, p_handover jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare cur public.needs; uid uuid := auth.uid(); i int; h jsonb; saved public.needs;
begin
  select * into cur from public.needs where id = p_need_id for update;
  if not found then raise exception 'saknas'; end if;
  select ord - 1, x into i, h from jsonb_array_elements(cur.data->'handovers') with ordinality as t(x, ord) where x->>'id' = p_handover->>'id';
  if h is null then raise exception 'saknas'; end if;
  if not (h->>'toId' = uid::text or exists (select 1 from jsonb_array_elements(h->'history') e where e->>'action' = 'lamna_till_kollega' and e->>'by' = uid::text)) then
    raise exception 'behorighet' using errcode = '42501';
  end if;
  -- Frågan, avsändaren och fristen kan inte ändras av mottagaren.
  p_handover := p_handover || jsonb_build_object('question', h->'question', 'wantedAnswer', h->'wantedAnswer', 'fromId', h->'fromId', 'due', h->'due');
  update public.needs set data = jsonb_set(cur.data, array['handovers', i::text], p_handover), version = cur.version + 1 where id = cur.id returning * into saved;
  return app.need_view(saved, uid);
end $$;

-- ---------- Diarium ----------
create table if not exists public.diarium (
  dnr text not null,
  need_id text not null references public.needs(id) on delete restrict deferrable initially deferred,
  at timestamptz not null default now(),
  handling text not null,
  title text not null,
  unit text,
  by uuid,
  secrecy_check boolean not null default false,
  primary key (dnr, handling, at)
);
create table if not exists app.dnr_counter (year int primary key, n int not null default 0);
create or replace function app.next_dnr() returns text language plpgsql security definer set search_path = public, app as $$
declare y int := extract(year from now()); v int;
begin
  insert into app.dnr_counter (year, n) values (y, 1) on conflict (year) do update set n = app.dnr_counter.n + 1 returning n into v;
  return 'IP' || y || '-' || lpad(v::text, 5, '0');
end $$;

create or replace function app.personnummer(t text) returns boolean language sql immutable as $$
  select coalesce(t ~ '(^|[^0-9])(19|20)?[0-9]{2}(0[1-9]|1[0-2])([06][1-9]|[1278][0-9]|[39][01])[-+ ]?[0-9]{4}([^0-9]|$)', false) $$;

-- Servern sätter diarienumret, så att två personer aldrig får samma nummer.
create or replace function app.register_handlings() returns trigger language plpgsql security definer set search_path = public, app as $$
declare dnr text; secr boolean;
begin
  secr := app.personnummer(new.data::text);
  if new.status = 'inskickat' and (tg_op = 'INSERT' or old.status <> 'inskickat') and coalesce(new.data->'registry'->>'server', '') <> 'ja' then
    dnr := app.next_dnr();
    new.data := jsonb_set(new.data, '{registry}', jsonb_build_object('dnr', dnr, 'registeredAt', now(), 'secrecyCheck', secr, 'server', 'ja'));
    insert into public.diarium (dnr, need_id, handling, title, unit, by, secrecy_check) values (dnr, new.id, 'Inkommet behov', coalesce(new.data->>'title', ''), new.unit, auth.uid(), secr);
  end if;
  if tg_op = 'UPDATE' then
    dnr := new.data->'registry'->>'dnr';
    if dnr is not null then
      if new.data ? 'besked' and not (old.data ? 'besked') then
        insert into public.diarium (dnr, need_id, handling, title, unit, by, secrecy_check) values (dnr, new.id, 'Besked', coalesce(new.data->>'title', ''), new.unit, auth.uid(), secr);
      end if;
      if new.data->'assignment'->>'closure' = 'avslutat' and coalesce(old.data->'assignment'->>'closure', '') <> 'avslutat' then
        insert into public.diarium (dnr, need_id, handling, title, unit, by, secrecy_check) values (dnr, new.id, 'Avslut av stödet', coalesce(new.data->>'title', ''), new.unit, auth.uid(), secr);
      end if;
      if new.data->'caseInfo'->'review'->>'status' = 'verifierat' and coalesce(old.data->'caseInfo'->'review'->>'status', '') <> 'verifierat' then
        insert into public.diarium (dnr, need_id, handling, title, unit, by, secrecy_check) values (dnr, new.id, 'Verifierat fall', coalesce(new.data->>'title', ''), new.unit, auth.uid(), secr);
      end if;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists register_handlings on public.needs;
-- Körs efter need_columns (triggrar körs i namnordning).
create trigger register_handlings before insert or update on public.needs for each row execute function app.register_handlings();

alter table public.diarium enable row level security;
drop policy if exists diarium_read on public.diarium;
create policy diarium_read on public.diarium for select to authenticated using (
  app.is_coordinator(auth.uid()) or app.is_ledning(auth.uid()) or app.is_archivist(auth.uid())
  or exists (select 1 from public.needs n where n.id = need_id and n.author_id = auth.uid()));

-- ---------- Händelser och notiser ----------
create table if not exists public.events (
  id text primary key,
  at timestamptz not null default now(),
  actor uuid,
  need_id text,
  href text,
  text text not null,
  notify uuid[] not null default '{}',
  read uuid[] not null default '{}',
  kind text not null default 'handelse' check (kind in ('handelse','paminnelse')),
  key text unique,
  emailed_to uuid[] not null default '{}'
);
create index if not exists events_notify on public.events using gin (notify);
alter table public.events enable row level security;
drop policy if exists events_read on public.events;
create policy events_read on public.events for select to authenticated using (auth.uid() = any(notify) or actor = auth.uid());
drop policy if exists events_insert on public.events;
create policy events_insert on public.events for insert to authenticated with check (actor = auth.uid() and kind = 'handelse');

create or replace function public.mark_read(p_ids text[]) returns void language sql security definer set search_path = public as $$
  update public.events set read = array(select distinct unnest(read || auth.uid())) where id = any(p_ids) and auth.uid() = any(notify)
$$;

-- ---------- Övrigt delat: hinder, signaler, bevakningar och kollegafrågor ----------
create table if not exists public.shared_items (
  kind text not null check (kind in ('obstacle','signal','signal_watch','theme_watch','colleague_question')),
  id text not null,
  data jsonb not null,
  created_by uuid not null default auth.uid(),
  updated_at timestamptz not null default now(),
  primary key (kind, id)
);
alter table public.shared_items enable row level security;
drop policy if exists shared_read on public.shared_items;
create policy shared_read on public.shared_items for select to authenticated using (
  case kind
    when 'colleague_question' then created_by = auth.uid() or data->>'toId' = auth.uid()::text
    when 'obstacle' then created_by = auth.uid() or app.is_coordinator(auth.uid()) or app.is_ledning(auth.uid())
    else true end);
drop policy if exists shared_insert on public.shared_items;
create policy shared_insert on public.shared_items for insert to authenticated with check (created_by = auth.uid());
drop policy if exists shared_update on public.shared_items;
create policy shared_update on public.shared_items for update to authenticated using (
  case kind
    when 'colleague_question' then created_by = auth.uid() or data->>'toId' = auth.uid()::text
    when 'obstacle' then created_by = auth.uid() or app.is_coordinator(auth.uid()) or app.is_ledning(auth.uid()) or data->>'ownerId' = auth.uid()::text
    when 'signal' then true
    else created_by = auth.uid() end);
drop policy if exists shared_delete on public.shared_items;
create policy shared_delete on public.shared_items for delete to authenticated using (created_by = auth.uid());

-- ---------- Öppet API ----------
-- Bara verifierade fall, utan personnamn. Data är fria att använda enligt CC0 1.0.
create or replace function public.open_cases() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'licens', jsonb_build_object('namn', 'CC0 1.0 Universal', 'url', 'https://creativecommons.org/publicdomain/zero/1.0/'),
    'genererad', now(),
    'fall', coalesce(jsonb_agg(jsonb_build_object(
      'id', n.id, 'titel', n.data->'title', 'verksamhet', n.unit, 'tema', n.theme, 'ursprung', 'verifierat',
      'verifierat', n.data->'caseInfo'->'review'->'verifiedAt', 'diarienummer', n.data->'registry'->'dnr',
      'forstaProblembild', n.data->'formulations'->0->'text', 'nyProblembild', n.data->'formulations'->-1->'text',
      'lardom', n.data->'assignment'->'nextTimeAnswer', 'vardagsforandring', n.data->'caseInfo'->'behaviourChange',
      'uppfoljning', n.data->'caseInfo'->'followUp', 'undersokHosEr', n.data->'caseInfo'->'investigate',
      'test', (select jsonb_build_object('forandring', t->'change', 'forutsagelse', t->'prediction', 'matt', t->'measure', 'resultat', t->'result', 'beslut', t->'decision')
               from jsonb_array_elements(coalesce(n.data->'tests', '[]')) t where t->>'status' = 'beslutat' limit 1)
    ) order by n.data->'caseInfo'->'review'->>'verifiedAt' desc), '[]'))
  from public.needs n
  where n.status = 'avslutad' and n.data->'caseInfo'->'review'->>'status' = 'verifierat'
$$;
grant execute on function public.open_cases() to anon, authenticated;

grant usage on schema app to authenticated, anon;
grant select, insert, update, delete on public.needs, public.events, public.shared_items, public.preferences to authenticated;
grant select, update on public.profiles to authenticated;
grant select on public.diarium to authenticated;
grant execute on function public.visible_needs(), public.save_need(jsonb, integer), public.update_handover(text, jsonb), public.mark_read(text[]) to authenticated;

-- Realtid: klienterna får veta när något ändras och hämtar sedan det de får se.
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin alter publication supabase_realtime add table public.needs, public.events, public.shared_items; exception when duplicate_object then null; end;
  end if;
end $$;
