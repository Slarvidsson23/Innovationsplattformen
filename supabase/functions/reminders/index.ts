// Schemalagd funktion: skapar påminnelser en gång om dagen. Samma regler som i demonstrationen.
// Varje påminnelse har en unik nyckel, så att den aldrig skapas två gånger.
import { admin, loadAll } from '../_shared/server.ts';
import { dueReminders, toEvents } from '../_shared/reminders.ts';

Deno.serve(async (req) => {
  if (req.headers.get('Authorization') !== `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}` && req.headers.get('x-cron-secret') !== Deno.env.get('CRON_SECRET')) {
    return new Response('Ej behörig', { status: 401 });
  }
  const db = await loadAll();
  const events = toEvents(dueReminders(db));
  if (events.length) {
    const rows = events.map((e) => ({ id: e.id, at: e.at, actor: null, need_id: e.needId || null, href: e.href ?? null, text: e.text, notify: e.notify, kind: 'paminnelse', key: e.key }));
    const { error } = await admin.from('events').upsert(rows, { onConflict: 'key', ignoreDuplicates: true });
    if (error) return new Response(error.message, { status: 500 });
  }
  return Response.json({ skapade: events.length });
});
