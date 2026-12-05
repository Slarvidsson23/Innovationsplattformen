-- Moderering av vem som får använda plattformen.
-- Administratören väljer en regel: öppen, godkänn automatiskt vissa e-postdomäner, eller granska alla.
-- Den som inte är godkänd ser bara sin egen profil tills en administratör godkänner kontot.

alter table public.profiles add column if not exists approval text not null default 'godkand' check (approval in ('godkand', 'vantar', 'nekad'));
alter table public.profiles add column if not exists approval_note text;
alter table public.profiles add column if not exists approved_by uuid;
alter table public.profiles add column if not exists approved_at timestamptz;
alter table public.profiles add column if not exists requested_at timestamptz not null default now();

create table if not exists public.signup_policy (
  id integer primary key default 1 check (id = 1),
  mode text not null default 'oppen' check (mode in ('oppen', 'domaner', 'alla_granskas')),
  domains text[] not null default array['regionuppsala.se']
);
insert into public.signup_policy (id) values (1) on conflict (id) do nothing;
alter table public.signup_policy enable row level security;
drop policy if exists signup_policy_read on public.signup_policy;
create policy signup_policy_read on public.signup_policy for select to authenticated using (true);
drop policy if exists signup_policy_admin on public.signup_policy;
create policy signup_policy_admin on public.signup_policy for update to authenticated using (app.is_admin(auth.uid())) with check (app.is_admin(auth.uid()));
grant select, update on public.signup_policy to authenticated;

create or replace function app.is_approved(uid uuid) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select approval = 'godkand' from public.profiles where id = uid), false) $$;

-- Ny användare: godkänd direkt om regeln tillåter det, annars i kön. Den allra första användaren godkänns alltid.
-- Regeln är öppen från början, så att en befintlig installation fungerar som förut tills en administratör ändrar den.
create or replace function app.on_new_user() returns trigger language plpgsql security definer set search_path = public as $$
declare pol public.signup_policy; first_user boolean; ok boolean; dom text;
begin
  select * into pol from public.signup_policy where id = 1;
  first_user := not exists (select 1 from public.profiles);
  dom := lower(split_part(coalesce(new.email, ''), '@', 2));
  ok := first_user or coalesce(pol.mode, 'oppen') = 'oppen' or (pol.mode = 'domaner' and dom = any(coalesce(pol.domains, array['regionuppsala.se'])));
  insert into public.profiles (id, email, approval) values (new.id, new.email, case when ok then 'godkand' else 'vantar' end) on conflict (id) do nothing;
  if not ok then
    insert into public.events (id, actor, text, notify, href)
    select 'reg-' || new.id::text, new.id, format('Ny registrering väntar på godkännande: %s', new.email), coalesce(array_agg(id), '{}'), '/admin/registreringar'
    from public.profiles where is_admin and approval = 'godkand';
  end if;
  return new;
end $$;

-- Personen kan inte godkänna sig själv.
create or replace function app.protect_profile() returns trigger language plpgsql as $$
begin
  if auth.uid() is not null and not app.is_admin(auth.uid()) then
    new.is_coordinator := old.is_coordinator;
    new.is_admin := old.is_admin;
    new.is_editor := old.is_editor;
    new.approval := old.approval;
    new.approval_note := old.approval_note;
    new.approved_by := old.approved_by;
    new.approved_at := old.approved_at;
  end if;
  new.updated_at := now();
  return new;
end $$;

-- Godkänn eller neka. Bara administratörer, och det loggas.
create or replace function public.set_approval(p_person uuid, p_approval text, p_note text default null) returns void language plpgsql security definer set search_path = public, app as $$
begin
  if not app.is_admin(auth.uid()) then raise exception 'behorighet: bara administratörer godkänner konton' using errcode = '42501'; end if;
  if p_approval not in ('godkand', 'nekad', 'vantar') then raise exception 'Okänt beslut.'; end if;
  if p_person = auth.uid() then raise exception 'Du kan inte ändra ditt eget godkännande.'; end if;
  update public.profiles set approval = p_approval, approval_note = p_note, approved_by = auth.uid(), approved_at = now() where id = p_person;
  -- Personen får en notis, och ett mejl via notify om hen har mejl påslaget.
  if p_approval = 'godkand' then
    insert into public.events (id, actor, text, notify, href)
    values ('ok-' || p_person::text || '-' || extract(epoch from now())::bigint, auth.uid(), 'Ditt konto i Innovationsplattformen är godkänt. Välkommen in!', array[p_person], '/')
    on conflict do nothing;
  end if;
  insert into public.audit_log (actor, tabell, rad, handling, beskrivning)
  values (auth.uid(), 'profiles', p_person::text, 'roll', case p_approval when 'godkand' then 'Kontot godkändes' when 'nekad' then 'Kontot nekades' else 'Kontot sattes att vänta' end || coalesce(': ' || p_note, ''));
end $$;
grant execute on function public.set_approval(uuid, text, text) to authenticated;

-- Den som inte är godkänd når inga behov, händelser, delade poster eller diariet. Restriktiva regler läggs ovanpå de vanliga.
drop policy if exists approved_needs on public.needs;
create policy approved_needs on public.needs as restrictive for all to authenticated using (app.is_approved(auth.uid())) with check (app.is_approved(auth.uid()));
drop policy if exists approved_shared on public.shared_items;
create policy approved_shared on public.shared_items as restrictive for all to authenticated using (app.is_approved(auth.uid())) with check (app.is_approved(auth.uid()));
drop policy if exists approved_events on public.events;
create policy approved_events on public.events as restrictive for all to authenticated using (app.is_approved(auth.uid())) with check (app.is_approved(auth.uid()));
drop policy if exists approved_diarium on public.diarium;
create policy approved_diarium on public.diarium as restrictive for select to authenticated using (app.is_approved(auth.uid()));
-- Katalogen över personer: godkända ser alla, den som väntar ser bara sig själv.
drop policy if exists approved_profiles on public.profiles;
create policy approved_profiles on public.profiles as restrictive for select to authenticated using (app.is_approved(auth.uid()) or id = auth.uid());

-- visible_needs är security definer och går förbi reglerna ovan. Den som inte är godkänd får inget.
create or replace function public.visible_needs() returns setof jsonb language sql stable security definer set search_path = public as $$
  select app.need_view(n, auth.uid()) from public.needs n where app.is_approved(auth.uid()) and app.need_access(n, auth.uid()) <> 'none'
$$;
