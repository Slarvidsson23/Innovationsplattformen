// Schemalagd funktion: en sammanfattning per dag (vardagar 07.30) eller per vecka (måndagar) med olästa händelser
// som inte redan skickats. Bara för den som valt e-post i Min profil.
import { admin, linkFor, sendEmail } from '../_shared/server.ts';

Deno.serve(async (req) => {
  if (req.headers.get('x-cron-secret') !== Deno.env.get('CRON_SECRET')) return new Response('Ej behörig', { status: 401 });
  const monday = new Date().getDay() === 1;
  const { data: prefs } = await admin.from('preferences').select('person, data');
  const targets = (prefs ?? []).filter((p) => p.data?.channel === 'epost' && (p.data?.digest === 'dagligen' || (monday && p.data?.digest === 'veckovis')));
  let sent = 0;
  for (const t of targets) {
    const { data: me } = await admin.from('profiles').select('email, name').eq('id', t.person).single();
    const since = new Date(Date.now() - (t.data.digest === 'veckovis' ? 7 : 1) * 86400000).toISOString();
    const { data: evs } = await admin.from('events').select('*').contains('notify', [t.person]).gte('at', since).order('at');
    const fresh = (evs ?? []).filter((e) => !e.read.includes(t.person) && !e.emailed_to.includes(t.person));
    if (!fresh.length || !me?.email) continue;
    const body = fresh.map((e) => `• ${e.text}\n  ${linkFor(e)}`).join('\n\n');
    if (await sendEmail(me.email, `${fresh.length} saker i Innovationsplattformen`, `Hej ${me.name || ''}\n\n${body}\n\nÄndra hur du får notiser i Min profil.`)) {
      sent++;
      for (const e of fresh) await admin.from('events').update({ emailed_to: [...e.emailed_to, t.person] }).eq('id', e.id);
    }
  }
  return Response.json({ sammanfattningar: sent });
});
