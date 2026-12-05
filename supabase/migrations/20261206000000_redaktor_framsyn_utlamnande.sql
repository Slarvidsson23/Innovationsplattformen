-- Redaktörsroll, Idékraft och framsyn, och utlämnande av allmänna handlingar.
-- Licens: EUPL-1.2

-- ---------- Redaktör ----------
-- Redaktören ändrar metodkort, tips och stödkatalog. Ändringarna sparas i shared_items med typen 'content',
-- ovanpå grundinnehållet i koden, så att de alltid kan återställas.
alter table public.profiles add column if not exists is_editor boolean not null default false;

create or replace function app.is_editor(uid uuid) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select is_editor or is_admin from public.profiles where id = uid), false) $$;

create or replace function app.protect_profile() returns trigger language plpgsql as $$
begin
  -- Utan inloggad användare är det servern eller en administratör i databasen som ändrar.
  if auth.uid() is not null and not app.is_admin(auth.uid()) then
    new.is_coordinator := old.is_coordinator;
    new.is_admin := old.is_admin;
    new.is_editor := old.is_editor;
  end if;
  new.updated_at := now();
  return new;
end $$;

drop function if exists public.set_roles(uuid, boolean, boolean);
create or replace function public.set_roles(p_person uuid, p_coordinator boolean, p_admin boolean, p_editor boolean default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not app.is_admin(auth.uid()) then raise exception 'behorighet: bara administratörer ger roller' using errcode = '42501'; end if;
  if p_person = auth.uid() and not p_admin and (select count(*) from public.profiles where is_admin) <= 1 then
    raise exception 'Det måste finnas minst en administratör.';
  end if;
  update public.profiles set is_coordinator = p_coordinator, is_admin = p_admin, is_editor = coalesce(p_editor, is_editor) where id = p_person;
end $$;
grant execute on function public.set_roles(uuid, boolean, boolean, boolean) to authenticated;

-- Loggen beskriver också rollen redaktör.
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
      if old.is_coordinator <> new.is_coordinator or old.is_admin <> new.is_admin or old.is_editor <> new.is_editor then
        h := 'roll';
        besk := concat_ws(', ',
          case when old.is_coordinator <> new.is_coordinator then (case when new.is_coordinator then 'Fick' else 'Förlorade' end) || ' rollen mottagning' end,
          case when old.is_editor <> new.is_editor then (case when new.is_editor then 'Fick' else 'Förlorade' end) || ' rollen redaktör' end,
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

-- ---------- Idékraft och framsyn ----------
-- Utmaningsfrågor från ledningen, scenarier och redaktörens innehåll delas i shared_items.
alter table public.shared_items drop constraint if exists shared_items_kind_check;
alter table public.shared_items add constraint shared_items_kind_check
  check (kind in ('obstacle','signal','signal_watch','theme_watch','colleague_question','challenge','scenario','content'));

drop policy if exists shared_insert on public.shared_items;
create policy shared_insert on public.shared_items for insert to authenticated with check (
  created_by = auth.uid() and case kind
    when 'content' then app.is_editor(auth.uid())
    when 'challenge' then app.is_ledning(auth.uid()) or app.is_coordinator(auth.uid())
    else true end);
drop policy if exists shared_update on public.shared_items;
create policy shared_update on public.shared_items for update to authenticated using (
  case kind
    when 'colleague_question' then created_by = auth.uid() or data->>'toId' = auth.uid()::text
    when 'obstacle' then created_by = auth.uid() or app.is_coordinator(auth.uid()) or app.is_ledning(auth.uid()) or data->>'ownerId' = auth.uid()::text
    when 'signal' then true
    when 'scenario' then true
    when 'challenge' then created_by = auth.uid() or app.is_coordinator(auth.uid())
    when 'content' then app.is_editor(auth.uid())
    else created_by = auth.uid() end);
drop policy if exists shared_delete on public.shared_items;
create policy shared_delete on public.shared_items for delete to authenticated using (
  case kind when 'content' then app.is_editor(auth.uid()) else created_by = auth.uid() end);

-- ---------- Utlämnande av allmänna handlingar ----------
alter table public.audit_log drop constraint if exists audit_log_handling_check;
alter table public.audit_log add constraint audit_log_handling_check
  check (handling in ('skapad','andrad','borttagen','gallrad','roll','konto_borttaget','export','utlamnad'));

-- Registrator, arkivarie, stödteamet och administratörer loggar när ett behovskort lämnas ut.
create or replace function public.log_disclosure(p_need text, p_note text) returns void language plpgsql security definer set search_path = public, app as $$
begin
  if not (app.is_archivist(auth.uid()) or app.is_coordinator(auth.uid()) or app.is_admin(auth.uid())) then
    raise exception 'behorighet: bara registrator, arkivarie och stödteamet lämnar ut handlingar' using errcode = '42501';
  end if;
  if not exists (select 1 from public.needs where id = p_need) then raise exception 'saknas'; end if;
  insert into public.audit_log (actor, tabell, rad, handling, beskrivning) values (auth.uid(), 'needs', p_need, 'utlamnad', left(coalesce(p_note, ''), 500));
end $$;
grant execute on function public.log_disclosure(text, text) to authenticated;

-- Den diarieförda delen av ett behov, för den som ska pröva ett utlämnande.
-- Registratorn och arkivarien deltar inte i behoven och ser dem annars inte.
create or replace function public.disclosure_view(p_need text) returns jsonb language plpgsql stable security definer set search_path = public, app as $$
declare n public.needs;
begin
  if not (app.is_archivist(auth.uid()) or app.is_coordinator(auth.uid()) or app.is_admin(auth.uid())) then
    raise exception 'behorighet' using errcode = '42501';
  end if;
  select * into n from public.needs where id = p_need;
  if not found or n.status = 'utkast' then raise exception 'saknas'; end if;
  return jsonb_build_object('id', n.id, 'title', n.data->'title', 'unit', n.unit, 'theme', n.theme, 'status', n.status,
    'authorId', n.data->'authorId', 'createdAt', n.data->'createdAt', 'submittedAt', n.data->'submittedAt',
    'answers', coalesce(n.data->'answers', '{}'), 'formulations', coalesce(n.data->'formulations', '[]'),
    'besked', n.data->'besked', 'registry', n.data->'registry',
    'participants', '[]'::jsonb, 'sharedWith', '[]'::jsonb, 'commitments', '[]'::jsonb, 'handovers', '[]'::jsonb,
    'decisions', '[]'::jsonb, 'milestones', '[]'::jsonb, '_access', 'summary', '_version', n.version);
end $$;
grant execute on function public.disclosure_view(text) to authenticated;
