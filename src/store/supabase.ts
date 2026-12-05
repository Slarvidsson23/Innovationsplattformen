// Koppling till Supabase. Utan VITE_SUPABASE_URL och VITE_SUPABASE_ANON_KEY körs demonstrationen i webbläsaren.
// Nyckeln som används här är den publika anon-nyckeln. Åtkomsten styrs av reglerna i databasen.
// Servicenyckeln får aldrig ligga i klienten.
// Klienten laddas först när den behövs, så att demonstrationen och första sidan laddar snabbare.
import type { SupabaseClient } from '@supabase/supabase-js';

import { SERVER } from './serverConfig';

const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined) || SERVER.url || undefined;
const key = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) || SERVER.publicKey || undefined;
const DEMO_KEY = 'innovationsplattformen.demolage';

function forcedDemo(): boolean {
  try {
    // Adressen #/logga-in, eller en inloggningslänk från e-posten, lämnar alltid demonstrationen.
    const { hash, search } = window.location;
    if (hash.startsWith('#/logga-in') || /[?&]code=/.test(search)) window.localStorage.removeItem(DEMO_KEY);
    return window.localStorage.getItem(DEMO_KEY) === '1';
  } catch { return false; }
}

/** VITE_DEMO=1 bygger bara demonstrationen, till exempel för genomspelningar. */
const demoBuild = import.meta.env.VITE_DEMO === '1';

export const serverConfigured = !!(url && key) && !demoBuild;
/** Sant när plattformen körs mot servern, falskt i demonstrationen. */
export const serverActive = serverConfigured && !forcedDemo();

let client: Promise<SupabaseClient | null> | null = null;
/** Supabase-klienten, eller null i demonstrationen. Laddas första gången den efterfrågas. */
export function getSupabase(): Promise<SupabaseClient | null> {
  if (!serverActive) return Promise.resolve(null);
  client ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(url!, key!, { auth: { flowType: 'pkce', persistSession: true, detectSessionInUrl: true } }));
  return client;
}

// Börja ladda klienten direkt när servern används, parallellt med resten av sidan.
if (serverActive) void getSupabase();

export function useDemo(on: boolean) {
  try { if (on) window.localStorage.setItem(DEMO_KEY, '1'); else window.localStorage.removeItem(DEMO_KEY); } catch { /* ingen lagring */ }
  window.location.reload();
}
