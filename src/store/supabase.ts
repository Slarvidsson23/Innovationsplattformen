// Koppling till Supabase. Utan VITE_SUPABASE_URL och VITE_SUPABASE_ANON_KEY körs demonstrationen i webbläsaren.
// Nyckeln som används här är den publika anon-nyckeln. Åtkomsten styrs av reglerna i databasen.
// Servicenyckeln får aldrig ligga i klienten.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
const DEMO_KEY = 'innovationsplattformen.demolage';

function forcedDemo(): boolean {
  try { return window.localStorage.getItem(DEMO_KEY) === '1'; } catch { return false; }
}

export const supabase: SupabaseClient | null = url && key && !forcedDemo()
  ? createClient(url, key, { auth: { flowType: 'pkce', persistSession: true, detectSessionInUrl: true } })
  : null;

export const serverConfigured = !!(url && key);

export function useDemo(on: boolean) {
  try { if (on) window.localStorage.setItem(DEMO_KEY, '1'); else window.localStorage.removeItem(DEMO_KEY); } catch { /* ingen lagring */ }
  window.location.reload();
}
