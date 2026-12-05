// Används i stället för Supabase-klienten när bara demonstrationen byggs (VITE_DEMO=1).
// Demonstrationen sparar i webbläsaren och behöver ingen server, så första laddningen blir mindre.
export type SupabaseClient = never;
export type Session = never;
export function createClient(): never {
  throw new Error('Demonstrationen saknar serverkoppling.');
}
