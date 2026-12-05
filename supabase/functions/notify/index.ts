// Anropas av en databas-webhook när en händelse skapas. Skickar e-post direkt till dem som valt
// e-post och direkta notiser. Övriga får en sammanfattning från funktionen digest.
import { admin, linkFor, quietHours, sendEmail } from '../_shared/server.ts';

Deno.serve(async (req) => {
  if (req.headers.get('x-webhook-secret') !== Deno.env.get('WEBHOOK_SECRET')) return new Response('Ej behörig', { status: 401 });
  const { record } = await req.json();
  if (!record?.notify?.length || quietHours()) return Response.json({ skickade: 0 });
  const { data: people } = await admin.from('profiles').select('id, email, name').in('id', record.notify);
  const { data: prefs } = await admin.from('preferences').select('person, data').in('person', record.notify);
  const wants = new Map((prefs ?? []).map((p) => [p.person, p.data]));
  const sent: string[] = [];
  for (const p of people ?? []) {
    const pr = wants.get(p.id) ?? {};
    if (pr.channel !== 'epost' || (pr.digest ?? 'dagligen') !== 'direkt' || !p.email) continue;
    const subject = record.kind === 'paminnelse' ? 'Påminnelse från Innovationsplattformen' : 'Nytt i Innovationsplattformen';
    if (await sendEmail(p.email, subject, `Hej ${p.name || ''}\n\n${record.text}\n\nÖppna: ${linkFor(record)}\n\nDu får det här för att du valt e-post i Min profil. Där kan du ändra det.`)) sent.push(p.id);
  }
  if (sent.length) await admin.from('events').update({ emailed_to: [...(record.emailed_to ?? []), ...sent] }).eq('id', record.id);
  return Response.json({ skickade: sent.length });
});
