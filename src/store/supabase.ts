// Koppling till Supabase. Utan VITE_SUPABASE_URL och VITE_SUPABASE_ANON_KEY körs demonstrationen i webbläsaren.
// Nyckeln som används här är den publika anon-nyckeln. Åtkomsten styrs av reglerna i databasen.
// Servicenyckeln får aldrig ligga i klienten.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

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

export const supabase: SupabaseClient | null = url && key && !forcedDemo() && !demoBuild
  ? createClient(url, key, { auth: { flowType: 'pkce', persistSession: true, detectSessionInUrl: true } })
  : null;

export const serverConfigured = !!(url && key) && !demoBuild;

export function useDemo(on: boolean) {
  try { if (on) window.localStorage.setItem(DEMO_KEY, '1'); else window.localStorage.removeItem(DEMO_KEY); } catch { /* ingen lagring */ }
  window.location.reload();
}
