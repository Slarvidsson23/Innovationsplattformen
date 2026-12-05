// Gemensamt för Edge Functions: databaskoppling med servicenyckel, läsning av data och utskick av e-post.
// Servicenyckeln finns bara i Supabase som hemlighet och lämnar aldrig servern.
import { createClient } from 'npm:@supabase/supabase-js@2';
import type { AppEvent, Database, Need, Person } from './types.ts';

export const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
export const SITE_URL = Deno.env.get('SITE_URL') ?? 'https://slarvidsson23.github.io/Innovationsplattformen/';

export async function loadAll(): Promise<Database> {
  const [p, n, e] = await Promise.all([admin.from('profiles').select('*'), admin.from('needs').select('data'), admin.from('events').select('id, key')]);
  const people: Person[] = (p.data ?? []).map((r) => ({ id: r.id, name: r.name, title: r.title, unit: r.unit, initials: r.initials, isCoordinator: r.is_coordinator, supportActorId: r.support_actor_id ?? undefined }));
  const needs = (n.data ?? []).map((r) => r.data as Need);
  const events = (e.data ?? []).map((r) => ({ id: r.id, key: r.key }) as AppEvent);
  return { version: 0, people, supportActors: [], needs, events, preferences: {} };
}

/** Skickar e-post via Resend om RESEND_API_KEY finns. Annars loggas meddelandet, så att flödet går att prova utan leverantör. */
export async function sendEmail(to: string, subject: string, text: string): Promise<boolean> {
  const key = Deno.env.get('RESEND_API_KEY');
  const from = Deno.env.get('EMAIL_FROM') ?? 'Innovationsplattformen <noreply@example.se>';
  if (!key) { console.log(`[e-post, provläge] till ${to}: ${subject}\n${text}`); return true; }
  const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ from, to, subject, text }) });
  if (!r.ok) console.error('E-post misslyckades', r.status, await r.text());
  return r.ok;
}

export function linkFor(ev: { need_id?: string | null; href?: string | null }): string {
  const path = ev.href ?? (ev.need_id ? `/behov/${ev.need_id}` : '/idag');
  return `${SITE_URL}#${path}`;
}

/** Tysta timmar: inga e-postmeddelanden mellan 18 och 07 svensk tid. De skickas i stället i nästa sammanfattning. */
export function quietHours(now = new Date()): boolean {
  const h = Number(new Intl.DateTimeFormat('sv-SE', { hour: 'numeric', hour12: false, timeZone: 'Europe/Stockholm' }).format(now));
  return h >= 18 || h < 7;
}
