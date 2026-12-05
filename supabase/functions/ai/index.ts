// AI-stöd för inloggade användare. Regionen väljer AI-tjänst och modell efter konsekvensbedömning enligt
// Policy för digitalisering och AI, och lägger in den som hemligheter:
//   AI_URL    adress till en tjänst med OpenAI-kompatibelt gränssnitt för chatt, till exempel en modell som körs inom EU
//   AI_KEY    nyckel till tjänsten
//   AI_MODEL  modellens namn
// Funktionen tar bara emot text som verktyget redan kontrollerat mot personnummer, och kontrollerar det igen.
// Inget sparas. Slå på stödet i webbläsaren med SERVER.ai i src/store/serverConfig.ts.
import { createClient } from 'npm:@supabase/supabase-js@2';

const PNR = /(^|[^0-9])(19|20)?[0-9]{2}(0[1-9]|1[0-2])([06][1-9]|[1278][0-9]|[39][01])[-+ ]?[0-9]{4}([^0-9]|$)/;
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Bara POST' }, 405);
  // Bara inloggade användare.
  const auth = req.headers.get('Authorization') ?? '';
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } } });
  const { data: user } = await sb.auth.getUser();
  if (!user?.user) return json({ error: 'Logga in' }, 401);

  const url = Deno.env.get('AI_URL'); const key = Deno.env.get('AI_KEY'); const model = Deno.env.get('AI_MODEL');
  if (!url || !key || !model) return json({ error: 'AI-tjänsten är inte inställd' }, 503);
  const { prompt } = await req.json().catch(() => ({ prompt: '' }));
  if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 8000) return json({ error: 'Ogiltig fråga' }, 400);
  if (PNR.test(prompt)) return json({ error: 'Texten ser ut att innehålla ett personnummer' }, 400);

  const r = await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, messages: [{ role: 'user', content: prompt }], max_tokens: 600, temperature: 0.3 }) });
  if (!r.ok) { console.error('AI-tjänsten svarade', r.status); return json({ error: 'AI-tjänsten svarade inte' }, 502); }
  const out = await r.json();
  return json({ text: out?.choices?.[0]?.message?.content ?? '' });
});
