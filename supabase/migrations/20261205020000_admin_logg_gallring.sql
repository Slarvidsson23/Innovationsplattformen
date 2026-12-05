-- Administration, logg över ändringar, de registrerades rättigheter och gallring.
-- Licens: EUPL-1.2

-- ---------- Logg över ändringar ----------
-- Vem gjorde vad och när, för spårbarhet och allmänna handlingar (utvecklingsspecifikationen, avsnitt 5).
-- Loggen sparar vilka fält som ändrades, inte innehållet, så att den inte blir en kopia av behoven.
create table if not exists public.audit_log (
  id bigserial primary key,
  at timestamptz not null default now(),
  actor uuid,
  tabell text not null,
  rad text not null,
  handling text not null check (handling in ('skapad','andrad','borttagen','gallrad','roll','konto_borttaget','export')),
  falt text[] not null default '{}',
  beskrivning text not null default ''
);
create index if not exists audit_rad on public.audit_log (tabell, rad);
create index if not exists audit_at on public.audit_log (at desc);

create or replace function app.changed_keys(a jsonb, b jsonb) returns text[] language sql immutable as $$
  select coalesce(array_agg(k order by k), '{}') from (
    select key k from jsonb_each(coalesce(a, '{}')) union select key from jsonb_each(coalesce(b, '{}'))
  ) keys where (a -> k) is distinct from (b -> k)
$$;

create or replace function app.audit() returns trigger language plpgsql security definer set search_path = public, app as $$
declare rad text; f text[] := '{}'; besk text := ''; h text;
begin
  h := case tg_op when 'INSERT' then 'skapad' when 'UPDATE' then 'andrad' else 'borttagen' end;
  if tg_table_name = 'needs' then
    rad := coalesce(new.id, old.id);
    if tg_op = 'UPDATE' then
      f := app.changed_keys(old.data, new.data);
      if old.status <> new.status then besk := 'Status ' || old.status || ' → ' || new.status; end if;
    elsif tg_op = 'INSERT' then besk := 'Status ' || new.status;
    end if;
  elsif tg_table_name = 'profiles' then
    rad := coalesce(new.id, old.id)::text;
    if tg_op = 'UPDATE' then
      f := app.changed_keys(to_jsonb(old) - 'updated_at', to_jsonb(new) - 'updated_at');
      if old.is_coordinator <> new.is_coordinator or old.is_admin <> new.is_admin then
        h := 'roll';
        besk := concat_ws(', ', case when old.is_coordinator <> new.is_coordinator then (case when new.is_coordinator then 'Fick' else 'Förlorade' end) || ' rollen mottagning' end,
                                case when old.is_admin <> new.is_admin then (case when new.is_admin then 'Fick' else 'Förlorade' end) || ' rollen administratör' end);
      end if;
    end if;
  elsif tg_table_name = 'shared_items' then
    rad := coalesce(new.kind, old.kind) || ':' || coalesce(new.id, old.id);
    if tg_op = 'UPDATE' then f := app.changed_keys(old.data, new.data); end if;
  else
    rad := coalesce(to_jsonb(new) ->> 'id', to_jsonb(old) ->> 'id', '');
  end if;
  if tg_op = 'UPDATE' and f = '{}' and h <> 'roll' then return new; end if;
  insert into public.audit_log (actor, tabell, rad, handling, falt, beskrivning) values (auth.uid(), tg_table_name, rad, h, f, besk);
  return coalesce(new, old);
end $$;

drop trigger if exists audit_needs on public.needs;
create trigger audit_needs after insert or update or delete on public.needs for each row execute function app.audit();
drop trigger if exists audit_profiles on public.profiles;
create trigger audit_profiles after update or delete on public.profiles for each row execute function app.audit();
drop trigger if exists audit_shared on public.shared_items;
create trigger audit_shared after insert or update or delete on public.shared_items for each row execute function app.audit();

alter table public.audit_log enable row level security;
drop policy if exists audit_read on public.audit_log;
-- Loggen läses av administratörer och registrator. Ingen kan ändra eller ta bort i den.
create policy audit_read on public.audit_log for select to authenticated using (app.is_admin(auth.uid()) or app.is_archivist(auth.uid()));
grant select on public.audit_log to authenticated;

-- ---------- Administration av roller ----------
create or replace function public.set_roles(p_person uuid, p_coordinator boolean, p_admin boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  if not app.is_admin(auth.uid()) then raise exception 'behorighet: bara administratörer ger roller' using errcode = '42501'; end if;
  if p_person = auth.uid() and not p_admin and (select count(*) from public.profiles where is_admin) <= 1 then
    raise exception 'Det måste finnas minst en administratör.';
  end if;
  update public.profiles set is_coordinator = p_coordinator, is_admin = p_admin where id = p_person;
end $$;
grant execute on function public.set_roles(uuid, boolean, boolean) to authenticated;

-- ---------- Gallring ----------
create table if not exists public.settings (key text primary key, value integer not null, beskrivning text not null default '');
insert into public.settings (key, value, beskrivning) values
  ('gallring_utkast_manader', 12, 'Utkast som inte ändrats på så här många månader tas bort'),
  ('gallring_notiser_manader', 24, 'Notiser och påminnelser äldre än så här många månader tas bort'),
  ('gallring_logg_manader', 36, 'Loggen över ändringar sparas så här många månader')
on conflict (key) do nothing;
alter table public.settings enable row level security;
drop policy if exists settings_read on public.settings;
create policy settings_read on public.settings for select to authenticated using (true);
drop policy if exists settings_admin on public.settings;
create policy settings_admin on public.settings for update to authenticated using (app.is_admin(auth.uid())) with check (app.is_admin(auth.uid()));
grant select, update on public.settings to authenticated;

create or replace function app.setting(k text) returns integer language sql stable security definer set search_path = public as $$
  select value from public.settings where key = k $$;

-- Körs varje natt av schemaläggningen, eller av en administratör. Diarieförda handlingar gallras aldrig här:
-- de följer regionens dokumenthanteringsplan och hanteras av Regionarkivet.
create or replace function public.run_gallring() returns jsonb language plpgsql security definer set search_path = public, app as $$
declare u int; e int; l int;
begin
  if auth.uid() is not null and not app.is_admin(auth.uid()) then raise exception 'behorighet' using errcode = '42501'; end if;
  with d as (delete from public.needs where status = 'utkast' and updated_at < now() - make_interval(months => app.setting('gallring_utkast_manader')) returning 1) select count(*) into u from d;
  with d as (delete from public.events where at < now() - make_interval(months => app.setting('gallring_notiser_manader')) returning 1) select count(*) into e from d;
  with d as (delete from public.audit_log where at < now() - make_interval(months => app.setting('gallring_logg_manader')) returning 1) select count(*) into l from d;
  insert into public.audit_log (actor, tabell, rad, handling, beskrivning) values (auth.uid(), 'gallring', to_char(now(), 'YYYY-MM-DD'), 'gallrad',
    format('%s utkast, %s notiser och %s loggrader gallrade', u, e, l));
  return jsonb_build_object('utkast', u, 'notiser', e, 'logg', l);
end $$;
grant execute on function public.run_gallring() to authenticated;

-- ---------- De registrerades rättigheter ----------
-- Registerutdrag: allt verktyget har om personen, i maskinläsbar form.
create or replace function public.my_data() returns jsonb language plpgsql security definer set search_path = public, app as $$
declare uid uuid := auth.uid(); r jsonb;
begin
  if uid is null then raise exception 'inte inloggad'; end if;
  select jsonb_build_object(
    'utdrag', now(),
    'profil', (select to_jsonb(p) - 'is_admin' from public.profiles p where id = uid),
    'installningar', (select data from public.preferences where person = uid),
    'behov', (select coalesce(jsonb_agg(app.need_view(n, uid)), '[]') from public.needs n where n.author_id = uid or uid = any(n.participant_ids) or uid = any(n.recipient_ids)),
    'notiser', (select coalesce(jsonb_agg(to_jsonb(e) - 'emailed_to'), '[]') from public.events e where uid = any(e.notify) or e.actor = uid),
    'fragor', (select coalesce(jsonb_agg(s.data), '[]') from public.shared_items s where s.kind = 'colleague_question' and (s.created_by = uid or s.data->>'toId' = uid::text)),
    'bevakningar', (select coalesce(jsonb_agg(s.data), '[]') from public.shared_items s where s.kind in ('theme_watch','signal_watch') and s.created_by = uid),
    'logg', (select coalesce(jsonb_agg(jsonb_build_object('at', a.at, 'tabell', a.tabell, 'handling', a.handling, 'falt', a.falt)), '[]') from public.audit_log a where a.actor = uid)
  ) into r;
  insert into public.audit_log (actor, tabell, rad, handling, beskrivning) values (uid, 'profiles', uid::text, 'export', 'Registerutdrag');
  return r;
end $$;
grant execute on function public.my_data() to authenticated;

-- Kontot tas bort. Inskickade behov och diarieförda handlingar finns kvar som allmänna handlingar,
-- men namnet ersätts med Borttagen användare. Inställningar och bevakningar tas bort.
alter table public.profiles drop constraint if exists profiles_id_fkey;
create or replace function public.delete_my_account() returns void language plpgsql security definer set search_path = public, app, auth as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'inte inloggad'; end if;
  if app.is_admin(uid) and (select count(*) from public.profiles where is_admin) <= 1 then
    raise exception 'Du är den enda administratören. Ge rollen till någon annan först.';
  end if;
  delete from public.preferences where person = uid;
  delete from public.shared_items where created_by = uid and kind in ('theme_watch', 'signal_watch');
  delete from public.needs where author_id = uid and status = 'utkast';
  update public.profiles set name = 'Borttagen användare', initials = '–', email = null, title = '', enhet = null, job_title = null,
    stodroll_id = null, support_actor_id = null, is_coordinator = false, is_admin = false where id = uid;
  insert into public.audit_log (actor, tabell, rad, handling, beskrivning) values (uid, 'profiles', uid::text, 'konto_borttaget', 'Kontot togs bort på personens begäran');
  delete from auth.users where id = uid;
end $$;
grant execute on function public.delete_my_account() to authenticated;

-- Nya kollegor och ändrade roller syns direkt hos alla som är inloggade.
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin alter publication supabase_realtime add table public.profiles; exception when duplicate_object then null; end;
  end if;
end $$;
