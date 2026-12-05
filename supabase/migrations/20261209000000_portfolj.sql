-- Samordning över tid: grupper av liknande behov och portföljgenomgångar.
-- Grupperna och genomgångarna delas i shared_items. Besluten om varje behov sparas i behovet,
-- så att den som får se behovet också ser vad som beslutades och varför.

alter table public.shared_items drop constraint if exists shared_items_kind_check;
alter table public.shared_items add constraint shared_items_kind_check
  check (kind in ('obstacle','signal','signal_watch','theme_watch','colleague_question','challenge','scenario','content','need_group','portfolio_review'));

-- Läsa: grupperna kan alla godkända se (namn och vilka behov, inte innehållet). Genomgångarna ser stödteamet och ledningen.
drop policy if exists shared_read on public.shared_items;
create policy shared_read on public.shared_items for select to authenticated using (
  case kind
    when 'colleague_question' then created_by = auth.uid() or data->>'toId' = auth.uid()::text
    when 'obstacle' then created_by = auth.uid() or app.is_coordinator(auth.uid()) or app.is_ledning(auth.uid())
    when 'portfolio_review' then app.is_coordinator(auth.uid()) or app.is_ledning(auth.uid())
    else true end);

drop policy if exists shared_insert on public.shared_items;
create policy shared_insert on public.shared_items for insert to authenticated with check (
  created_by = auth.uid() and case kind
    when 'content' then app.is_editor(auth.uid())
    when 'challenge' then app.is_ledning(auth.uid()) or app.is_coordinator(auth.uid())
    when 'need_group' then app.is_coordinator(auth.uid())
    when 'portfolio_review' then app.is_coordinator(auth.uid())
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
    when 'need_group' then app.is_coordinator(auth.uid())
    when 'portfolio_review' then false
    else created_by = auth.uid() end);

drop policy if exists shared_delete on public.shared_items;
create policy shared_delete on public.shared_items for delete to authenticated using (
  case kind
    when 'content' then app.is_editor(auth.uid())
    when 'need_group' then app.is_coordinator(auth.uid())
    when 'portfolio_review' then false
    else created_by = auth.uid() end);

-- Bara stödteamet fattar portföljbeslut och kopplar ihop behov. Andra som sparar behovet kan inte ändra det.
create or replace function app.protect_portfolio() returns trigger language plpgsql as $$
begin
  if auth.uid() is not null and not app.is_coordinator(auth.uid()) then
    if (new.data->'portfolio') is distinct from (old.data->'portfolio') then
      new.data := case when old.data ? 'portfolio' then jsonb_set(new.data, '{portfolio}', old.data->'portfolio') else new.data - 'portfolio' end;
    end if;
    if (new.data->'groupId') is distinct from (old.data->'groupId') then
      new.data := case when old.data ? 'groupId' then jsonb_set(new.data, '{groupId}', old.data->'groupId') else new.data - 'groupId' end;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists protect_portfolio on public.needs;
create trigger protect_portfolio before update on public.needs for each row execute function app.protect_portfolio();
