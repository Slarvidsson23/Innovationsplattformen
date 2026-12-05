// Anropas av en databas-webhook när en händelse skapas. Skickar e-post direkt till dem som valt
// e-post och direkta notiser. Övriga får en sammanfattning från funktionen digest.
import { admin, linkFor, quietHours, sendEmail } from '../_shared/server.ts';
import { handoverEmail } from '../_shared/emailIntake.ts';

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
    if (!p.email) continue;
    // En fråga till en specialist går alltid med e-post, om personen inte valt bara verktyget.
    // Mejlet går att svara på direkt, och länkarna öppnar rätt åtgärd.
    const ov = String(record.href ?? '').match(/mal=ov-([\w-]+)/)?.[1];
    if (ov && record.need_id && pr.channel !== 'verktyget') {
      const { data: row } = await admin.from('needs').select('data').eq('id', record.need_id).maybeSingle();
      const h = row?.data?.handovers?.find((x: { id: string }) => x.id === ov);
      if (h && h.toId === p.id) {
        const from = (await admin.from('profiles').select('name').eq('id', h.fromId).maybeSingle()).data?.name ?? 'Innovationsenheten';
        const link = linkFor(record);
        const mail = handoverEmail({ question: h.question, wantedAnswer: h.wantedAnswer, affects: h.affects, due: h.due, fromName: from, link, needId: record.need_id, handoverId: ov });
        const quick = `\n\nSnabbval:\nBekräfta: ${link}&gor=bekrafta\nInte nu: ${link}&gor=inte_nu\nSvara: ${link}&gor=svara`;
        if (await sendEmail(p.email, mail.subject, mail.text + quick)) sent.push(p.id);
        continue;
      }
    }
    if (pr.channel !== 'epost' || (pr.digest ?? 'dagligen') !== 'direkt') continue;
    const subject = record.kind === 'paminnelse' ? 'Påminnelse från Innovationsplattformen' : 'Nytt i Innovationsplattformen';
    if (await sendEmail(p.email, subject, `Hej ${p.name || ''}\n\n${record.text}\n\nÖppna: ${linkFor(record)}\n\nDu får det här för att du valt e-post i Min profil. Där kan du ändra det.`)) sent.push(p.id);
  }
  if (sent.length) await admin.from('events').update({ emailed_to: [...(record.emailed_to ?? []), ...sent] }).eq('id', record.id);
  return Response.json({ skickade: sent.length });
});
