// Behov som mejlas in. E-posttjänsten (till exempel regionens Exchange via en regel, eller en tjänst för inkommande
// e-post) skickar varje mejl till innovation@… hit som JSON: { from, subject, text }.
// Mejlet görs om till behovsguidens sex frågor av plattformens AI-stöd om det är inställt (AI_URL, AI_KEY, AI_MODEL),
// annars av samma regler som i webbläsaren. Behovet hamnar i mottagningens inflöde, servern sätter diarienummer,
// och avsändaren får ett svar om vad som händer och hur man loggar in för att arbeta direkt i verktyget.
//
// Hemligheter: INTAKE_SECRET (delas med e-posttjänsten), ALLOWED_EMAIL_DOMAIN (till exempel regionuppsala.se).
import { admin, SITE_URL, sendEmail } from '../_shared/server.ts';
import { EMAIL_AI_PROMPT, applyEmailReply, cleanBody, convertEmail, emailReply, needToken, parseAiConversion, replyTarget, type ConvertedEmail } from '../_shared/emailIntake.ts';

const PNR = /(^|[^0-9])(19|20)?[0-9]{2}(0[1-9]|1[0-2])([06][1-9]|[1278][0-9]|[39][01])[-+ ]?[0-9]{4}([^0-9]|$)/;
const DOMAIN = (Deno.env.get('ALLOWED_EMAIL_DOMAIN') ?? 'regionuppsala.se').toLowerCase();

async function convert(subject: string, text: string): Promise<{ conv: ConvertedEmail; by: 'server' | 'regler' }> {
  const rules = convertEmail(subject, text);
  const url = Deno.env.get('AI_URL'); const key = Deno.env.get('AI_KEY'); const model = Deno.env.get('AI_MODEL');
  if (!url || !key || !model) return { conv: rules, by: 'regler' };
  try {
    const r = await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, temperature: 0.2, max_tokens: 700, messages: [{ role: 'user', content: `${EMAIL_AI_PROMPT}\n\nÄmne: ${subject}\n"""\n${text.slice(0, 6000)}\n"""` }] }) });
    if (!r.ok) return { conv: rules, by: 'regler' };
    const out = await r.json();
    return { conv: parseAiConversion(out?.choices?.[0]?.message?.content ?? '', rules), by: 'server' };
  } catch { return { conv: rules, by: 'regler' }; }
}

/** Avsändarens konto. Finns det inte skapas det, så att behovet finns där när personen loggar in med samma adress. */
async function accountFor(email: string): Promise<{ id: string; existed: boolean }> {
  const { data: p } = await admin.from('profiles').select('id').eq('email', email).maybeSingle();
  if (p?.id) return { id: p.id, existed: true };
  const { data, error } = await admin.auth.admin.createUser({ email, email_confirm: true });
  if (error || !data.user) throw new Error(`Kunde inte skapa konto: ${error?.message}`);
  return { id: data.user.id, existed: false };
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Bara POST', { status: 405 });
  if (req.headers.get('x-intake-secret') !== Deno.env.get('INTAKE_SECRET')) return new Response('Ej behörig', { status: 401 });
  const { from = '', subject = '', text = '' } = await req.json().catch(() => ({}));
  const email = String(from).trim().toLowerCase().replace(/^.*<([^>]+)>.*$/, '$1');
  if (!/^[^@\s]+@[^@\s]+$/.test(email) || !text.trim()) return Response.json({ fel: 'Avsändare eller text saknas' }, { status: 400 });

  // Svar på ett mejl från plattformen: ett besked på en fråga, eller en komplettering av ett behov.
  const target = replyTarget(String(subject));
  if (target) return await handleReply(email, target, String(text));

  // Bara regionens egna adresser. Andra får ett svar om var de kan vända sig.
  if (!email.endsWith(`@${DOMAIN}`)) {
    await sendEmail(email, 'Ditt mejl till Region Uppsala Innovation', `Hej\n\nTack för ditt mejl. Den här adressen tar emot behov från medarbetare i Region Uppsala. Är du invånare, företag eller forskare hittar du rätt kontaktväg på regionuppsala.se.\n\nHälsningar\nRegion Uppsala Innovation`);
    return Response.json({ status: 'extern avsändare' });
  }
  if (PNR.test(`${subject} ${text}`)) {
    await sendEmail(email, 'Ditt mejl till Region Uppsala Innovation', `Hej\n\nDitt mejl ser ut att innehålla ett personnummer, så vi har inte registrerat det. Skicka det gärna igen utan uppgifter som pekar ut en person.\n\nHälsningar\nRegion Uppsala Innovation`);
    return Response.json({ status: 'personnummer' });
  }
  // Högst fem behov per timme och avsändare.
  const hourAgo = new Date(Date.now() - 3600_000).toISOString();
  const { count } = await admin.from('needs').select('id', { count: 'exact', head: true }).eq('data->viaEmail->>from', email).gte('data->>submittedAt', hourAgo);
  if ((count ?? 0) >= 5) return Response.json({ status: 'för många' }, { status: 429 });

  const { conv, by } = await convert(subject, text);
  const author = await accountFor(email);
  const now = new Date().toISOString();
  const id = `behov-${crypto.randomUUID().slice(0, 8)}`;
  const data = {
    id, title: conv.title, status: 'inskickat', authorId: author.id, unit: '', theme: 'Övrigt', createdAt: now, submittedAt: now,
    answers: conv.answers, formulations: [{ text: conv.title, at: now, by: author.id }], participants: [{ personId: author.id, role: 'helhetsagare' }],
    sharedWith: [], commitments: [], handovers: [], decisions: [], milestones: [],
    viaEmail: { from: email, receivedAt: now, subject: String(subject).slice(0, 300), body: String(text).slice(0, 20000), convertedBy: by, reply: '' },
  };
  const { data: row, error } = await admin.from('needs').insert({ id, data, status: 'inskickat', author_id: author.id }).select('data').single();
  if (error) { console.error(error); return Response.json({ fel: 'Kunde inte spara behovet' }, { status: 500 }); }
  const dnr = row?.data?.registry?.dnr as string | undefined;
  const due = new Date(Date.now() + 7 * 86400000).toLocaleDateString('sv-SE', { weekday: 'short', day: 'numeric', month: 'short' });
  const reply = emailReply({ title: conv.title, dnr, due, answers: conv.answers, siteUrl: SITE_URL, hasAccount: author.existed });
  await admin.from('needs').update({ data: { ...row!.data, viaEmail: { ...data.viaEmail, reply } } }).eq('id', id);
  await sendEmail(email, `Ditt behov har kommit in${dnr ? ` (${dnr})` : ''} ${needToken(id)}`, reply);

  // Mottagningen får en notis om att granska tolkningen.
  const { data: coords } = await admin.from('profiles').select('id').eq('is_coordinator', true);
  if (coords?.length) await admin.from('events').insert({ id: `h-${crypto.randomUUID()}`, at: now, actor: author.id, need_id: id, kind: 'handelse', text: `Nytt behov via e-post från ${email}: ”${conv.title}”. Granska tolkningen.`, notify: coords.map((c) => c.id) });
  return Response.json({ status: 'mottaget', id, dnr });
});

async function handleReply(email: string, target: NonNullable<ReturnType<typeof replyTarget>>, text: string): Promise<Response> {
  const { data: sender } = await admin.from('profiles').select('id, name').eq('email', email).maybeSingle();
  const { data: row } = await admin.from('needs').select('data').eq('id', target.needId).maybeSingle();
  if (!sender || !row) return Response.json({ status: 'okänd avsändare eller behov' }, { status: 404 });
  const need = row.data;
  const now = new Date().toISOString();
  if (target.kind === 'fraga') {
    const h = (need.handovers ?? []).find((x: { id: string }) => x.id === target.handoverId);
    if (!h) return Response.json({ status: 'frågan finns inte' }, { status: 404 });
    let next;
    try { next = applyEmailReply(h, sender.id, text); } catch (e) {
      await sendEmail(email, 'Ditt svar kunde inte registreras', `Hej\n\n${(e as Error).message} Öppna frågan i verktyget i stället.\n\nHälsningar\nInnovationsplattformen`);
      return Response.json({ status: (e as Error).message }, { status: 409 });
    }
    await admin.from('needs').update({ data: { ...need, handovers: need.handovers.map((x: { id: string }) => (x.id === h.id ? next : x)) } }).eq('id', need.id);
    const owner = (need.participants ?? []).find((p: { role: string }) => p.role === 'helhetsagare')?.personId;
    await admin.from('events').insert({ id: `h-${crypto.randomUUID()}`, at: now, actor: sender.id, need_id: need.id, kind: 'handelse', text: `${sender.name} har svarat på frågan ”${h.question}” via e-post.`, notify: [h.fromId, owner].filter((x: string | undefined) => x && x !== sender.id) });
    return Response.json({ status: 'svar registrerat', handover: next.status });
  }
  const owner = (need.participants ?? []).find((p: { role: string }) => p.role === 'helhetsagare')?.personId ?? need.authorId;
  if (owner !== sender.id && need.authorId !== sender.id) return Response.json({ status: 'bara behovsägaren kan komplettera' }, { status: 403 });
  const body = cleanBody(text);
  if (!body) return Response.json({ status: 'tomt' }, { status: 400 });
  await admin.from('needs').update({ data: { ...need, additions: [...(need.additions ?? []), { at: now, by: sender.id, text: body, via: 'epost' }] } }).eq('id', need.id);
  const coord = (need.participants ?? []).find((p: { role: string }) => p.role === 'samordnare')?.personId;
  const { data: coords } = coord ? { data: [{ id: coord }] } : await admin.from('profiles').select('id').eq('is_coordinator', true);
  if (coords?.length) await admin.from('events').insert({ id: `h-${crypto.randomUUID()}`, at: now, actor: sender.id, need_id: need.id, kind: 'handelse', text: `${sender.name} har kompletterat ”${need.title}” via e-post.`, notify: coords.map((c: { id: string }) => c.id) });
  return Response.json({ status: 'komplettering registrerad' });
}
