# Server med Supabase

Med en Supabase-server får Innovationsplattformen inloggning med engångslänk via e-post, delad data mellan kollegor,
diarienummer som sätts av servern, påminnelser och notiser via e-post och ett öppet API för verifierade fall.
Utan server körs demonstrationen som tidigare, med påhittade personer och data i webbläsaren.

## Innan ni börjar

- Gör konsekvensbedömningen och samverkan enligt underlaget. Supabase är ett personuppgiftsbiträde och behöver ett biträdesavtal.
- Välj region **eu-north-1 (Stockholm)** eller en annan region inom EU när projektet skapas.
- Prototypen är inte godkänd för patient- eller personuppgifter. Det står i gränssnittet, och servern flaggar text som liknar personnummer för sekretessprövning.

## Steg för steg

1. **Skapa projektet** på supabase.com. Välj region inom EU.
2. **Kör databasschemat.** Öppna SQL Editor och kör hela `migrations/20261205000000_innovationsplattformen.sql`.
   Eller med Supabase CLI: `supabase link --project-ref <projekt>` och `supabase db push`.
3. **Ställ in inloggningen.** Under Authentication → URL Configuration:
   - Site URL: `https://slarvidsson23.github.io/Innovationsplattformen/`
   - Redirect URLs: samma adress, och `http://localhost:5173/` för utveckling.
   Under Authentication → Providers: slå på Email och stäng av lösenord om ni bara vill ha engångslänk.
   Lägg in egen SMTP under Authentication → SMTP Settings, annars begränsar Supabase antalet utskick.
4. **Koppla verktyget.** Under Settings → API finns projektets URL och den publika nyckeln `anon`.
   Lägg dem i GitHub under Settings → Secrets and variables → Actions → **Variables**:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   Nästa bygge på GitHub Pages har då inloggning. **Servicenyckeln (`service_role`) får aldrig ligga i GitHub eller i klienten.**
5. **Driftsätt funktionerna** för påminnelser och e-post:
   ```bash
   npm run sync:functions
   supabase functions deploy reminders --no-verify-jwt
   supabase functions deploy notify --no-verify-jwt
   supabase functions deploy digest --no-verify-jwt
   supabase secrets set CRON_SECRET=<slumpad> WEBHOOK_SECRET=<slumpad> SITE_URL=https://slarvidsson23.github.io/Innovationsplattformen/ \
     RESEND_API_KEY=<nyckel> EMAIL_FROM="Innovationsplattformen <noreply@er-doman.se>"
   ```
   Utan `RESEND_API_KEY` loggas e-posten i stället för att skickas, så att flödet går att prova.
   Byt gärna till regionens egen e-posttjänst i `functions/_shared/server.ts`.
6. **Schemalägg** påminnelser och sammanfattningar och koppla webhooken för direkta notiser:
   kör `setup/schemalaggning.sql` i SQL Editor efter att ni bytt ut `<PROJEKT>`, `<CRON_SECRET>` och `<WEBHOOK_SECRET>`.
7. **Ge roller.** Den som loggar in första gången fyller i namn och sin plats i regionen. Rollen mottagning och
   stödsamordnare ges av en administratör:
   ```sql
   update public.profiles set is_coordinator = true where email = 'namn@regionuppsala.se';
   update public.profiles set is_admin = true where email = 'forvaltare@regionuppsala.se';
   ```

## Så skyddas uppgifterna

Åtkomsten avgörs i databasen, inte i webbläsaren, och följer åtkomstmatrisen i utvecklingsspecifikationen:

| Vem | Ser |
|---|---|
| Författare, deltagare, samordnare i behovet | Hela behovet |
| Mottagningen | Inskickade behov tills besked är lämnat |
| Mottagare av en överlämning | Bara sin fråga, och kan bara ändra sin egen överlämning |
| Stödteam och ledning | Flödet utan innehåll, personer ersatta av *stöd* eller *verksamhet* |
| Alla andra | Ingenting |

Utkast är privata. Inställningar syns bara för personen själv. Kollegafrågor syns bara för frågande och mottagare.
Ingen kan ge sig själv rollen mottagning. Två personer kan inte skriva över varandras ändringar: varje behov har en version.

Testerna i `tests/rls.test.mjs` kör schemat mot en riktig Postgres i minnet och prövar reglerna: `npm run test:sql`.

## Öppet API

`POST https://<projekt>.supabase.co/rest/v1/rpc/open_cases` med rubriken `apikey: <anon-nyckel>` ger verifierade fall
utan personuppgifter, under CC0 1.0. Beskrivningen finns i `api/openapi.json` bredvid verktyget.

## Diarium

Servern sätter diarienummer i serien `IP<år>-<löpnummer>` när ett behov skickas in, och registrerar besked,
avslut av stödet och verifierade fall i samma ärende. Registraturen exporterar en ärendeförteckning från sidan Diarium.
Byt prefix i `app.next_dnr()` när registraturen har bestämt ärendeserie.
