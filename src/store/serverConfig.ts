// Region Uppsalas Supabase-projekt för Innovationsplattformen.
// Adressen och den publika nyckeln (anon eller publishable) är gjorda för att ligga i webbläsaren.
// Åtkomsten styrs av reglerna i databasen. Servicenyckeln (service_role eller secret) får aldrig ligga här.
// Variablerna VITE_SUPABASE_URL och VITE_SUPABASE_ANON_KEY i GitHub går före värdena här.
export const SERVER = {
  url: 'https://ojbpedwquhfzolkdcxkv.supabase.co',
  /** Den publika nyckeln. Tom = demonstrationen körs, utan inloggning. */
  publicKey: 'sb_publishable_AsAkvL5wVrXzxSCmE5z8gA_GHhu7M9V',
  /** Sätt till true när funktionen ai är driftsatt med en AI-tjänst som regionen har godkänt. Annars används verktygets regler. */
  ai: false as boolean,
};
