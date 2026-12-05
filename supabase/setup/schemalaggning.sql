-- Schemaläggning av påminnelser och sammanfattningar, och webhook för direkta e-postnotiser.
-- Kör i Supabase SQL Editor efter att funktionerna är driftsatta. Byt ut <PROJEKT> och <CRON_SECRET>,
-- och lägg samma CRON_SECRET och WEBHOOK_SECRET som hemligheter för funktionerna.
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Påminnelser varje vardag 06.45 svensk vintertid (05.45 UTC).
select cron.schedule('innovationsplattformen-paminnelser', '45 5 * * 1-5', $$
  select net.http_post(url := 'https://<PROJEKT>.supabase.co/functions/v1/reminders',
    headers := jsonb_build_object('x-cron-secret', '<CRON_SECRET>', 'Content-Type', 'application/json'), body := '{}'::jsonb) $$);

-- Sammanfattningar varje vardag 07.30 (06.30 UTC). Funktionen skickar veckosammanfattningar på måndagar.
select cron.schedule('innovationsplattformen-sammanfattning', '30 6 * * 1-5', $$
  select net.http_post(url := 'https://<PROJEKT>.supabase.co/functions/v1/digest',
    headers := jsonb_build_object('x-cron-secret', '<CRON_SECRET>', 'Content-Type', 'application/json'), body := '{}'::jsonb) $$);

-- Direkta notiser: varje ny händelse skickas till funktionen notify.
create or replace function app.notify_webhook() returns trigger language plpgsql security definer as $$
begin
  perform net.http_post(url := 'https://<PROJEKT>.supabase.co/functions/v1/notify',
    headers := jsonb_build_object('x-webhook-secret', '<WEBHOOK_SECRET>', 'Content-Type', 'application/json'),
    body := jsonb_build_object('record', to_jsonb(new)));
  return new;
end $$;
drop trigger if exists notify_webhook on public.events;
create trigger notify_webhook after insert on public.events for each row execute function app.notify_webhook();

-- Ge en person rollen mottagning och stödsamordnare (görs av administratör):
-- update public.profiles set is_coordinator = true where email = 'namn@regionuppsala.se';

-- Gallring varje natt kl. 02.15: raderar gamla utkast, notiser och loggrader enligt inställningarna
-- under Administration → Gallring. Inskickade behov och diariet gallras aldrig automatiskt.
select cron.schedule('innovationsplattformen-gallring', '15 2 * * *', $$ select public.run_gallring(); $$);
