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

## Administration, logg och gallring

Migreringen `20261205020000_admin_logg_gallring.sql` lägger till:

- **Roller.** Administratörer ger och tar bort rollerna mottagning, redaktör och administratör under Administration → Roller. En administratör kan göra fler personer till administratörer. Det måste alltid finnas minst en administratör, så rutan för den sista går inte att avmarkera. Den första ger ni er själva i SQL Editor:
  `update public.profiles set is_admin = true, is_coordinator = true where email = 'din.adress@regionuppsala.se';`
- **Logg.** Varje ändring av behov, profiler och delat material sparas i `audit_log`. Bara administratörer och arkivarier kan läsa den.
- **Gallring.** Gamla utkast, notiser och loggrader raderas enligt de tider ni anger. Kör den för hand eller schemalägg den med `setup/schemalaggning.sql`.
- **Dataskydd.** Varje användare kan ladda ned sina uppgifter och ta bort sitt konto under Min profil. Inskickade behov finns kvar, men namnet ersätts med "Borttagen användare".

## Nya konton

Migreringen `20261208000000_registrering.sql` låter en administratör bestämma vem som får börja använda plattformen. Under Administration → Nya konton väljer administratören en av tre regler:

- **Öppen.** Alla som loggar in kommer in direkt. Det är förvalt, så att en installation fungerar som förut tills någon ändrar regeln.
- **Regionens adresser.** Adresser på de angivna domänerna, till exempel `regionuppsala.se`, kommer in direkt. Andra väntar.
- **Granska alla.** Varje nytt konto väntar.

Den som väntar ser en sida som säger att kontot granskas, och når inga behov, notiser, delat material, diarium eller personkatalog. Det skyddas i databasen med restriktiva regler och i `visible_needs`, inte bara i gränssnittet. Administratörerna får en notis när någon hamnar i kön. Godkänn eller neka med en valfri anteckning. Beslutet loggas, och den som godkänns får en notis (och ett mejl via `notify` om hen har mejl påslaget). Den allra första användaren godkänns alltid. Kör migreringen efter de tidigare.

## Portföljen

Migreringen `20261209000000_portfolj.sql` lägger till grupper av liknande behov (`need_group`) och portföljgenomgångar (`portfolio_review`) i `shared_items`. Bara stödteamet kopplar ihop behov och sparar genomgångar. Grupperna kan alla godkända se, genomgångarna bara stödteamet och ledningen, och en sparad genomgång går inte att ändra i efterhand. Besluten om varje behov sparas i behovet (`portfolio`, `groupId`). En trigger ser till att bara stödteamet kan ändra dem, så den som äger behovet ser beslutet men kan inte skriva över det. Kör den efter de tidigare migreringarna.

## Test mot en riktig databas

`.github/workflows/servertest.yml` startar en lokal Supabase i GitHub vid varje push, bygger appen mot den och låter tre personer logga in med riktiga inloggningsmejl. Testet kontrollerar diarienummer, åtkomstregler, roller, logg och registerutdrag. Det körs separat, så ett fel stoppar inte publiceringen.

## Redaktör, framsyn och utlämnande

Migreringen `20261206000000_redaktor_framsyn_utlamnande.sql` lägger till:

- **Rollen redaktör.** Administratören ger rollen under Administration → Roller. Redaktören ändrar metodkort, tips och stödkatalog, som sparas i `shared_items` med typen `content`. Bara redaktörer och administratörer kan skriva där.
- **Framsyn.** Utmaningsfrågor (`challenge`) ställs av ledningen och stödteamet. Scenarier (`scenario`) kan alla dela och koppla till behov.
- **Utlämnande av allmän handling.** `disclosure_view` ger registrator, arkivarie och stödteamet den diarieförda delen av ett behov. `log_disclosure` loggar varje utlämnande. Loggen visar utlämnanden som *Lämnade ut handling*.

Kör migreringen i SQL Editor efter de två tidigare, i datumordning.

## Beslutsmandat för hinder

Migreringen `20261207000000_beslutsmandat.sql` ser till att bara den som har mandat kan spara ett beslut om ett hinder: en namngiven beslutsfattare, annars direktören i den förvaltning hindret gäller, eller regiondirektören (direktör på ledningskontoret) när nivån är regionledning. Alla med överblick kan fortfarande se hindret, begära komplettering och skicka det till rätt nivå. Bara stödteamet kan ändra vem som beslutar. Kör den efter de tidigare migreringarna.

## AI-funktionen

Funktionen `ai` ger förslag i behovsguiden, verktygen och samordningen när plattformen körs med server. Den är inbyggd i webbplatsen: medarbetarna behöver inget konto hos någon AI-tjänst och behöver inte vara inloggade. Funktionen tar bara emot anrop från `SITE_URL`, begränsar antalet anrop per adress, vägrar text som ser ut som ett personnummer och anropar en modell med ett OpenAI-kompatibelt gränssnitt som regionen har godkänt.

```bash
npm run sync:functions
supabase functions deploy ai --no-verify-jwt
supabase secrets set AI_URL=https://<regionens-modell>/v1/chat/completions AI_KEY=<nyckel> AI_MODEL=<modellnamn>
```

Slå sedan på den i klienten genom att sätta `ai: true` i `src/store/serverConfig.ts`. Utan funktionen används verktygets egna regler, så inget går sönder. **Nyckeln läggs bara som hemlighet i Supabase, aldrig i klienten eller i GitHub.**

## Mejla in behov

Funktionen `inbound-email` tar emot behov som mejlas in. Låt regionens e-post skicka varje mejl till innovationsadressen vidare som JSON `{ "from", "subject", "text" }`, till exempel med en regel i Exchange eller en tjänst för inkommande e-post.

```bash
npm run sync:functions
supabase functions deploy inbound-email --no-verify-jwt
supabase secrets set INTAKE_SECRET=<slumpad> ALLOWED_EMAIL_DOMAIN=regionuppsala.se
```

E-posttjänsten skickar hemligheten i rubriken `x-intake-secret`. Funktionen:

- tar bara emot mejl från `ALLOWED_EMAIL_DOMAIN`. Andra får ett svar om var de kan vända sig.
- registrerar inte mejl som ser ut att innehålla personnummer, och ber avsändaren skicka igen utan dem.
- tar emot högst fem behov per timme och avsändare.
- gör om mejlet med AI-funktionens modell om `AI_URL`, `AI_KEY` och `AI_MODEL` finns, annars med samma regler som i webbläsaren.
- skapar ett konto för avsändaren om det saknas, så att behovet finns där när hen loggar in med samma adress.
- svarar avsändaren med diarienummer, datum för besked, tolkningen och hur man loggar in.
- känner igen svar på plattformens egna mejl på märkningen i ämnesraden: `[fråga:…]` blir ett besked på frågan, `[behov:…]` en komplettering av behovet.

Funktionen `notify` skickar frågor till specialister med e-post även om de inte valt e-post för andra notiser, om de inte uttryckligen valt bara verktyget. Mejlet har snabblänkar och går att svara på direkt.

Migreringen `20261207000000_beslutsmandat.sql` begränsar också diariet till registrator, stödteamet och den som skrev behovet.
