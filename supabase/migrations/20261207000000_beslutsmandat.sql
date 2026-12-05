-- Beslutsmandat för hinder. Alla med överblick kan se hindret, begära komplettering och skicka det till rätt nivå,
-- men bara den som har mandat kan spara ett beslut:
--   * en namngiven beslutsfattare (deciderId), om hindret har en
--   * annars direktören i den förvaltning som hindret gäller (forvaltningId), när nivån är förvaltning
--   * annars regiondirektören, det vill säga direktör på ledningskontoret, när nivån är regionledning
-- Samma regel finns i klienten i src/domain/coordination.ts (obstacleDecider).

create or replace function app.can_decide_obstacle(d jsonb, uid uuid) returns boolean language sql stable security definer set search_path = public as $$
  select case
    when uid is null then false
    when coalesce(d->>'deciderId', '') <> '' then d->>'deciderId' = uid::text
    when d->>'level' = 'regionledning' then exists (select 1 from profiles where id = uid and level = 'direktor' and forvaltning_id = 'ledningskontoret')
    else exists (select 1 from profiles where id = uid and level = 'direktor' and forvaltning_id is not null and forvaltning_id = d->>'forvaltningId')
  end $$;

create or replace function app.obstacle_decision_guard() returns trigger language plpgsql security definer set search_path = public, app as $$
begin
  if new.kind <> 'obstacle' then return new; end if;
  if (new.data->'decision') is not null
     and (tg_op = 'INSERT' or (old.data->'decision') is distinct from (new.data->'decision'))
     and not app.can_decide_obstacle(new.data, auth.uid()) then
    raise exception 'Beslutet om hindret fattas av den som har mandat på rätt nivå.' using errcode = '42501';
  end if;
  -- Den som har mandat kan inte bytas av någon annan än stödteamet.
  if tg_op = 'UPDATE' and (old.data->>'deciderId') is distinct from (new.data->>'deciderId') and not app.is_coordinator(auth.uid()) then
    raise exception 'Bara stödteamet ändrar vem som beslutar om ett hinder.' using errcode = '42501';
  end if;
  return new;
end $$;

drop trigger if exists obstacle_decision_guard on public.shared_items;
create trigger obstacle_decision_guard before insert or update on public.shared_items
  for each row execute function app.obstacle_decision_guard();
