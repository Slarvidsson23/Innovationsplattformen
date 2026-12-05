# Innovationsplattformen

En webbplattform som håller ordning på **vem som gör vad, när och hur det går** när flera hjälper en verksamhet med ett behov, utan att ansvaret blir otydligt eller att arbete hamnar mellan stolarna.

Det här är en **fungerande demonstrationsversion**. Den bygger på design- och specifikationsdokumentet för Region Uppsalas innovationsstöd och är gjord för användartester. All data sparas i webbläsaren, så den kan publiceras som en statisk webbplats, till exempel på GitHub Pages, utan server.

## Det här kan du göra

| Roll | I plattformen |
| --- | --- |
| Medarbetare | Beskriva ett behov med egna ord, en fråga i taget. Svara ”det vet vi inte ännu” och få ett råd utifrån det. Se var utkastet sparas, dela det, kopiera det till ett möte och be om besked |
| Mottagning och stödsamordnare | Ta emot behov, lämna ett av åtta besked, lämna över frågor till namngivna mottagare, lämna tillbaka obesvarade frågor med besked och val, föreslå avslut och besluta om mer stöd |
| Mottagare av en överlämning | Se bara sin fråga. Bekräfta med eget svarsdatum, svara ”inte nu” eller ”inte vi”, lämna till en kollega, ge besked och komplettera i efterhand |
| Helhetsägare (chef) | Se vad som ska avgöras, vad man väntar på och vad man själv behöver göra. Välja väg efter ett kapacitetsbesked och bekräfta en sammanfattning |
| Lokal arbetsledare | Ta på sig föreslagna steg, registrera ett eget test med observation, bekräfta avslut eller be om mer stöd |
| Alla | Idag-vy med det som väntar på ens svar, notiser, beslutsanteckningar, hur bilden av problemet ändrats, metodkort med tipstrappa och en profil med egna inställningar |

### Samordning över tid

- **Portföljgenomgång** under Samordning → Portfölj. Stödteamet prövar behoven som fått besked: *driv vidare*, *vänta* till ett datum eller *lämna till verksamheten*, med ett skäl som verksamheten får läsa. Det som ska prövas igen står först och syns i Idag.
- **Koppla ihop liknande behov** från olika verksamheter, utifrån förslag eller direkt i behovet. Kopplade behov prövas som ett och de ansvariga får veta att de kan prata med varandra.
- **Historik:** varje genomgång sparas med datum, vem som höll i den och alla beslut. Besluten sparas också i behovet.
- **Snabbare laddning:** Supabase-klienten laddas bara när servern används, och React ligger i en egen fil som stannar i webbläsarens cache vid uppdateringar.
- **Godkända konton släpps in direkt**, utan att sidan behöver laddas om.

### Navigation, fler verktyg och moderering

- **Ordnat sidhuvud:** märket, menyn och ditt konto på en rad. Demots rollväljare ligger i ett eget band ovanför.
- **Tillbaka till samma ställe:** knappen *Tillbaka* och webbläsarens bakåt hamnar på samma höjd i listan som du kom ifrån. Behov, fall, kurser, metoder, verktyg och utskrift har en tillbakaknapp.
- **Flytande undermenyer:** undermenyn och flikarna följer med när du scrollar.
- **Info på processen:** håll muspekaren över, eller tabba till, ett steg i processkartan för att se vad som händer, vem som leder och när steget är klart.
- **Metodbanken** har en egen sida och ligger i huvudmenyn, i Stöd och lärande och på startsidan. Filtrera på del av arbetet, för vem, nivå och verktyg.
- **Sju nya verktyg:** testplan (PDSA), empatikarta, beslutsmatris, riskanalys, kommunikationsplan, workshopplan och drivkraftsdiagram.
- **Nya konton:** administratören väljer om plattformen är öppen, öppen för regionens adresser eller om alla granskas, och godkänner eller nekar dem som väntar.
- **Fler administratörer:** en administratör kan ge andra rollen. Den sista kan inte tas bort.

### Förslagen från granskningen av användarupplevelse och lärande

- **Vardagsord:** *ansvarig chef*, *arbetsledare*, *samordnare* och *medhjälpare* i gränssnittet. Styrdokumentens begrepp finns kvar i ordlistan.
- **Läget i en mening** överst i varje behov och på korten i Mina behov (`src/domain/statusLine.ts`). Behovet har flikarna *Nästa steg*, *Allt i behovet*, *Utforska och testa* (när det finns test) och *Lärdomar*.
- **Skriv fritt** i behovsguiden: texten fördelas på de sex frågorna med samma tolkning som för mejl.
- **Ett lärsteg per arbetssteg** (`LEARN_BY_STEP` i `src/content/process.ts`): lektion, verktyg och metodkort visas vid uppgiften och under Gör först. Huvudmenyn heter *Stöd och lärande*.
- **Svara från mejlet:** aviseringen om en fråga har snabblänkar för Bekräfta, Inte nu och Svara, och ett svar på mejlet registreras som besked (”Inte nu …”, ”Inte vi …” eller själva svaret). Ett svar på mottagningens svarsmejl blir en komplettering i behovet.
- **Arbetsläge för mottagningen:** sparade vyer i listorna, fördela flera markerade behov på en gång och reserv vid frånvaro (Min profil). Reserven blir medhjälpare och ser kollegans besked och frågor i Idag.
- **Verifierade fall** kräver utgångsläge, mätperiod, resultat, beslut, utfall och vem som följer upp. Också försök som avslutades kan bli fall.

### En roll per funktion, efter stödet och e-post

- **Prova en roll:** 20 roller, en per roll, enhet och kompetens (`src/content/demoRoles.ts`): medarbetare, lokal arbetsledare, verksamhetschef, mottagningen, innovationsledaren, en person per stödfunktion, förvaltningsdirektör och politiker. Övriga personer finns kvar i exemplen men går inte att välja.
- **Tre stabila ingångar** på startsidan: *Beskriv ett problem*, *Följ mina behov* och *Hitta stöd*.
- **Efter stödet** (`src/domain/followup.ts`): behovsägaren avslutar när stödet är klart, följer upp hur nöjd hen var och varför, och kan väcka behovet igen vid nya omständigheter eller om stödet inte räckte. Behovet går då tillbaka till samma samordnare med en ny frist. *Mina behov* delas i Pågående och Avslutade. Innovationsenheten ser nöjdheten under *Samordning → Nöjdhet*.
- **Mejla in ett behov** (`/epost`, `src/domain/emailIntake.ts`, funktionen `inbound-email`): mejlet görs om till behovets sex frågor av plattformens AI-stöd eller regler. Avsändaren får diarienummer, datum för besked, tolkningen och en inbjudan att logga in med samma adress. Mottagningen granskar tolkningen.
- **Tydligt vad som är demonstration:** *Sparat i den här webbläsaren*, *Simulerat inskick* och *simulerat i demonstrationen* vid besked.
- **Varje besked säger vem som kontaktar vem.**
- **Lugnare Idag och Lära:** tips, övning och medaljer i en hopfälld ruta, Lära med sex val och *Mer*. Startturen och Nästa steg öppnas inte av sig själva.
- **Ledningen** börjar i tre frågor med period, källa och antal. Diariet läses bara av registrator, stödteamet och den som skrev behovet.

### Efter användartestet med alla 70 demopersoner

- **Gör först öppnar rätt uppgift.** Länken går till just det åtagande, den fråga eller det test som kortet lovar, och fokus hamnar där. Den som får ett åtagande blir deltagare i behovet, så att ingen länk leder till *Du har inte tillgång*. Den som både deltar och har fått en specialistfråga ser frågan i behovet. `e2e/rollfloden.py` klickar på varje demopersons Gör först och körs före varje publicering.
- **Det som låser upp arbetet först.** Ett val efter ett specialistbesked går före beslutet det påverkar, och kortet säger varför. Nya behov som ingen i mottagningen tagit visas som ett gemensamt kort. Den som tagit ett behov får det som sin uppgift.
- **Beslutsmandat för hinder.** Bara den som har mandat sparar ett beslut: direktören i rätt förvaltning, regiondirektören eller en namngiven beslutsfattare. Andra kan läsa underlaget, begära komplettering och skicka frågan till rätt nivå. Samma regel gäller i databasen.
- **Startsida för ledning och politik** med det som kräver ett ställningstagande, återkommande hinder och vad verksamheterna har lärt sig. Chefer ser skillnad på *det här behöver du avgöra* och *det här pågår i ditt team*.
- **Behovsguiden** återupptar på den fråga man var på, även efter omladdning. Osäkra temaförslag är tydligt märkta och förklarade. En kontroll före inskick visar mottagare, innehåll och vad som händer sedan.
- **Kapacitet** visar vad teamet kan göra när det är fullt: uppdrag som kan lämnas tillbaka, behov som kan få vägledning direkt och åtaganden som kräver ett gemensamt beslut. Det kommer också med i veckans genomgång.
- **Specialistfrågor** anger vilket vägval beskedet ska påverka och vilket underlag som finns. Breda frågor flaggas.
- **Åtaganden** visar vad som ingår och vilket beslut de ger underlag till.
- **Övningar** går att göra om, och efter rätt svar kan man skriva en egen intervjufråga och få återkoppling.
- **Signaler** visar vad de har lett till, och ledningen kan återkoppla till den som delade dem.
- **Avslut av coachning** visar vilka förmågor verksamheten leder själv och vilket underlag som visar det.

### Lära, planera och komma igång

- **Stödformer och begrepp** (`/stodformer`): de åtta stödformerna från samtal till uppdrag, när de passar, vem som äger nästa steg och hur länge, en jämförelse av vägledning, vägvisning och överlämning, och en sökbar ordlista med cirka 40 begrepp. Begreppen har också **tooltips** där de används (håll muspekaren över eller tabba till ordet).
- **Processkartan förklarar sina siffror.** Siffran på en cirkel är hur många av dina behov som är i steget just nu. Håll muspekaren över cirkeln för en förklaring, klicka för att visa bara de behoven.
- **Kurser** (`/kurser`): sju korta kurser med lektioner, saker att komma ihåg, en kontrollfråga, en reflektion och något att göra direkt. Kursintyg när kursen är klar.
- **Verktyg** (`/verktyg`): tio verktyg att fylla i, med en bild av resultatet som växer medan man skriver: från lösning till behov, intressentkarta, fem varför, fiskben, prioritering, användarresa, förhandsobduktion, nyttokalkyl, intervjuguide och förändringsteori. Resultatet kan sparas i ett behov.
- **Metodbanken** har 21 metoder, och varje metodkort har tid, antal personer, material, steg för steg, frågor att ställa, ett exempel, vanliga fallgropar, varianter, relaterade metoder och kurser.
- **Kopiera, skriv ut och ladda ned** är tre separata knappar överallt där det går att ta med sig text.
- **Kalender, tidslinje och inkorg** under Idag. Kalendern visar åtaganden, svar på frågor, besked, beslut, test, uppdrag och pauser, och kan laddas ned som kalenderfil (.ics). Tidslinjen är ett GANTT-schema över stöd, test och pauser. Inkorgen samlar frågor, kollegafrågor, förslag, besked och notiser.
- **Veckans genomgång** för stödteamet under Samordning: inflöde, frågor att lyfta, beslut, uppdrag som slutar, hinder och signaler, med ett veckobrev att kopiera.
- **Starthandledning** (frågetecknet i sidhuvudet): elva steg där man följer ett behov från idé till första test i fem roller. Varje steg kan göras själv eller med *Gör det åt mig*.
- **Nästa steg**: en knapp nere till vänster med tips för sidan och vad som väntar på en.
- **Arton medaljer.**
- **AI inbyggt i plattformen** (`src/domain/aiService.ts`): hjälp att göra svaren i behovsguiden tydligare, förslag på rubrik, stödform och första steg, följdfrågor till intervjuer, problemformuleringar, överlämningsfrågor, scenarier, bedömningsstöd och veckobrev. Ingen behöver logga in på någon AI-tjänst eller ha ett eget konto. I demonstrationen svarar plattformens egna regler i webbläsaren. I drift kan regionen koppla en godkänd modell till plattformens egen serverfunktion `ai`. Text som ser ut som ett personnummer skickas aldrig. Den som vill tala in sina svar använder datorns inbyggda diktering.

### Underlag inför test, framsyn, redaktion, utskrift och skala

- **Utforska och testa** är en egen flik i behovet, så att behovssidan blir kortare för den som leder ett test. Där finns:
  - de fem frågorna före första test, som stöd för omdömet och med vem som beslutar om testet
  - överlämningens fyra fält: vad vi har sett, hur vi tolkar det, vad vi ännu inte vet och vad vi föreslår. Den första versionen sparas, så att skillnaden visar vad utforskningen tillförde. Fälten kan skickas med när en fråga lämnas över, och mottagaren ser dem men inte resten av behovet.
  - motexempel, testslingan och vägvalet för införande
- **Idékraft och framsyn** (`/framsyn`):
  - utmaningsfrågor från ledningen, med hur många signaler, scenarier och behov de har gett
  - signalkort där *vad som är osäkert* är obligatoriskt, tillsammans med vilka som berörs och vad som talar emot
  - scenarier med minst två varianter. Ett scenario kan bli ett behov direkt i guiden, eller bevakas, testas eller lyftas till beslut.
- **Redaktion** (`/redaktion`): en redaktör ändrar metodkort, tips och stödkatalog utan att koden ändras. Ändringarna läggs ovanpå grundinnehållet, kan döljas eller återställas och loggas. Rollen ges av en administratör.
- **Utskrift och PDF** av behovskortet och uppdragskortet (`/behov/:id/utskrift`). Registrator, arkivarie och stödteamet kan lämna ut behovskortet som **allmän handling**: de diarieförda delarna, sekretessprövning per uppgift, maskering med skäl, och logg över varje utlämnande. Utlämnandet nås från diariet.
- **Samordningen i skala:** *Står på tur* visar inflödet i den ordning beskeden ska lämnas, med ta och fördela. *Påminnelser* samlar allt som passerat sitt datum per person, med påminn, påminn alla och lyft till närmaste chef efter två påminnelser. Kapacitet och Mina behov har egna flikar.
- **Demonstrationen i skala:** 146 behov, 70 personer, drygt 300 diarieförda handlingar, utmaningsfrågor, signaler, scenarier och hinder, så att det går att se hur verktyget fungerar när det är mycket. Generatorn är deterministisk (`src/store/seedScale.ts`).
- **Snabbare första laddning:** sidorna laddas först när de öppnas, PDF-stödet först när någon ber om en PDF, och demonstrationen bygger utan Supabase-klienten.
- **Tillgänglighetsredogörelse** (`/tillganglighet`) enligt lagen om tillgänglighet till digital offentlig service, med kända brister, hur tjänsten granskats och ett formulär för att anmäla brister. Meddelanden kan stängas och läsas igen där.

### Server, diarium, verifierade fall och licens

- **Inloggning och delad data** med Supabase inom EU: engångslänk via e-post, åtkomstregler i databasen enligt åtkomstmatrisen, versionskontroll och realtid. Se [supabase/README.md](supabase/README.md). Utan server körs demonstrationen som tidigare.
- **Påminnelser och notiser via e-post:** samma påminnelseregler i demonstrationen och på servern (`src/domain/reminders.ts`). Direkta notiser, dagliga eller veckovisa sammanfattningar och tysta timmar 18–07.
- **Diarium:** diarienummer vid inskick, besked, avslut och verifierat fall i samma ärende, och export av ärendeförteckning (`/diarium`).
- **Verifierade fall:** helhetsägaren och den lokala ledaren bekräftar fakta, att texten saknar personuppgifter och att fallet får publiceras. Servern lämnar bara ut verifierade fall i det öppna API:t.
- **Licens:** koden under EUPL 1.2 (`LICENSE`), öppna data under CC0 1.0 (`LICENSE-DATA`). OpenAPI-beskrivning i `api/openapi.json`.
- **Tester:** `npm test` (domänen), `npm run test:sql` (schema och åtkomstregler i Postgres), `e2e/` (genomspelningar i webbläsare).

### Design, process, mått och lärande

- **Region Uppsalas grafiska profil:** liljeröd, Source Sans 3, ljusgrå bakgrund, plattor med nästan raka hörn och rundade knappar. Mörkt läge följer systeminställningen. Designlagret finns i `src/design.css`.
- **Informationshierarki:** varje vy har ett sidhuvud med en primär handling (fylld), sekundära handlingar (kontur) och tertiär information (textlänk eller dämpad text). Rubriker i fem nivåer, kursiv för citat och frågor, fet för det viktigaste.
- **Färgtaggar:** samma förvaltning, tema eller processteg har alltid samma färg (`src/content/tags.ts`).
- **Skala:** Behov, Fall, Stöd och metoder och Styrdokument har sök, filter med antal per val, aktiva filter som chip, sortering, gruppering och vyerna kort, lista och tavla. Valen sparas per lista.
- **Klickbar processkarta** (`/process`): sju steg med vem som leder, metoder, platsen i verktyget och förankringen i styrdokumenten. Samma karta visar var varje behov är och filtrerar Behov.
- **Styrdokument** (`/styrdokument`): innovationsstrategin i sammandrag och övriga dokument med beslut och diarienummer, med länkar till var de följs i verktyget.
- **Mål och mått** (`/matt`): fem mål från innovationsstrategin och elva mått som räknas på verktygets data, med mål, trend och ansvarig. Inga fåfängemått och inga mått per person.
- **AI-förslag:** tema, förvaltning, varning för lösningsspråk, liknande behov och en sammanfattning inför bedömningen. I demonstrationen byggs de av regler och ordlikhet, utan AI-tjänst (`src/domain/ai.ts`).
- **Medaljer** (`/medaljer`): arton förmågor med brons, silver och guld, räknade på det personen faktiskt gör. Bara för personen själv, inga poäng eller topplistor.
- **Organisationen** följer ledningskontoret sedan 2024 (Regionkontoret och Resurscentrum sammanslagna), med nämnd per förvaltning. Kvalitet och patientsäkerhet finns i vårdförvaltningarna.

### Efter granskningen: regionens organisation och rättningar

- **Region Uppsalas organisation i profilerna.** De nio förvaltningarna, regionkontorets avdelningar och regiondirektörens stab finns i `src/content/organisation.ts`. I Min profil väljer varje person förvaltning, enhet, nivå och eventuell roll i en stödfunktion.
- **Nivåer:** medarbetare, enhetschef, avdelningschef, verksamhetschef, direktör, politiker och politiskt stöd. Från verksamhetschef och uppåt räknas personen som ledning och ser sammanställningar över många behov.
- **Stödfunktioner med verkliga namn och roller:** Region Uppsala Innovation, IT-centrum, Juridiska enheten, Inköp och upphandling, Ekonomi och controlling, HR-avdelningen, Kommunikationsavdelningen, Digitalisering och AI, Forskningsstöd, Säkerhet och beredskap, Kvalitet och patientsäkerhet, Dataskyddsombudet, Regionarkivet och verksamhetsutvecklare i förvaltningarna. Personerna är påhittade.
- **Inflöde i Idag.** Mottagningen ser varje inskickat behov som Lämna besked, med väntetid och datum för senaste besked. Idag sorteras på datum efter Gör först.
- **Åtkomstmatrisen.** Översikt bara för stödteamet och ledningen. Kontaktpersoner bara inloggad. Kollegornas bedömningar visas först när den egna är sparad.
- **Fem menyval:** Idag, Behov, Samordning eller Översikt, Lära och Min profil. Behov har sökning som följer åtkomstreglerna. Lära samlar Mitt lärande, Fall, Stöd och metoder och Hitta en kollega.
- **Progressiv visning i behovet.** Tomma sektioner visas inte. Mitt nästa steg visar bara personens egna åtaganden.
- **Mobil.** Sidhuvudet följer inte med och är hälften så högt. Åtaganden blir kort.
- **Guiden** varnar för personnummer och stoppar inskick. Kvittensen visar när beskedet kommer och att behovet kan bli allmän handling.

### Etapp 5: mönster, framsyn och öppenhet

- **Hinder** (`#/oversikt/hinder`):
  - Ett hinder har en ägande funktion, en beslutsnivå och en status, och är kopplat till flera behov.
  - Förvaltningen eller ledningen kan registrera sitt beslut.
  - Möjliga hinder föreslås utifrån frågor som fått ”inte nu” eller ”inte vi”.
- **Signalkort och bevakning:**
  - Mönster i behoven och signaler utifrån, till exempel från en Idékraft-ambassadör, med fyra frågor: vad vi såg, varifrån observationen kommer, vilket beslut den kan påverka och vad som skulle få oss att agera.
  - Kollegor kan ansluta till en signal och pröva den i ett första test.
  - Teman kan bevakas. Den som bevakar får en notis utan behovets innehåll.
- **Portföljlandskapet** kan filtreras på tema och verksamhet.
- **Påverkan för ledningen:** hinder som behöver beslut, resultat, omprövade antaganden och mönster, plus ett ledningsunderlag som kan kopieras.
- **Öppet API:**
  - `api/index.json`, `api/fall.json` och `api/metoder.json` skapas vid varje bygge.
  - Fallen innehåller inga personnamn.
  - Sidan `#/oppna-data` beskriver filerna.

### Feedback efter etapp 4

- **Löftet överst i varje behov:** vem gör nästa steg, vilket stöd vi har lovat och vad verksamheten ska kunna själv efteråt.
- **Besked:**
  - Stödformen styr vem som föreslås äga nästa steg.
  - Mottagarens vy visas innan beskedet lämnas.
  - En paus kräver en namngiven ägare och ett villkor eller datum.
- **Samordning för stödteamet:**
  - Gemensam bedömning med sex kriterier och koppling till styrdokument. Omdömena räknas aldrig ihop till en poäng.
  - Behov som konkurrerar om samma kapacitet syns bredvid varandra.
  - Det lovade stödet visas med tak och återlämningsdatum, och vem som kan hjälpa den huvudansvariga.
- **Omprövning före test:** tre frågor och motexempel från kollegor.
- **Ansvarskartan:** skiljer bekräftade från föreslagna ägare och visar historik.
- **Testflödet:**
  - Efter ”justera” lyfts nästa test fram och införande erbjuds inte.
  - Vägvalet för införande har en vald omfattning med de frågor som gäller för den.
  - Kördiagrammet förklarar när underlaget är för litet.
- **Förmågor:** vem som ledde momentet, vilket underlag som visar det och vem som gör det nästa gång.
- **Avslutet:** chefens tre frågor, ”Vad leder ni själva nu?”, ”Vem tar nästa steg?” och ”När behöver ni återkomma?”.
- **Fall:**
  - Ursprunget är märkt, så att det syns om fallet är dokumenterat eller ett demoexempel.
  - Varje fall beskriver vad som ändrades i vardagen, hur det följs upp och vad nästa team ska undersöka.
  - Ett nytt fall från en intern stödfunktion.
- **Tips:** högst ett fullständigt tips per vy.

### Etapp 4: anpassning och engagemang

- **Linser på behovet:**
  - Nästa steg, förvald för den som har steg att göra.
  - Helheten, förvald för helhetsägaren.
  - Risk, förvald för stödsamordnaren.
  - Lärande, förvald efter avslut.
  - Under Översikt finns dessutom linsen Påverkan för ledningen.
- **Uttalade preferenser:** startsida, detaljnivå, bild eller text, språk (lättläst i guiden), tips, notiser med kanal och sammanfattning, intresseområden, spelinslag och självskattad erfarenhet per metod.
- **Inlärda förslag:**
  - Kräver ett aktivt ja.
  - Verktyget föreslår och personen godkänner. Inget ändras i tysthet.
  - Allt går att se, ångra, återställa och exportera.
- **Stöd som trappas ned:** mer handledning första gången, mindre för den som har gjort det förut eller är van.
- **Spelinslag**, som kan slås av:
  - milstolpar som härleds ur händelser
  - lärandemärken
  - utmaningar som teamet väljer själv
  - tack mellan kollegor
  - upptäcktskarta med outforskade metoder
  - ett gemensamt mål för stödnätverket

  Inga poäng, topplistor eller svitar.
- **Underlag för konsekvensbedömning och samverkan:** `docs/etapp4-underlag-konsekvensbedomning.md`.

### Etapp 3: lärande och inspiration

- **Metodbanken:** en upptäcktskarta med faserna Förstå, Pröva, Besluta och lära och Införa. Den går att filtrera per roll. Varje metodkort visar i vilket arbetsmoment det används och länkar direkt dit i ens egna behov.
- **Tips:** tipsen är kopplade till verkliga arbetsmoment. Ett tips kan omsättas direkt, till exempel i en testplan, en återblick eller ett åtagande.
- **Ansvarskarta:** i varje behov syns vem som äger vad, vad som är föreslaget och vad som saknar ägare. Man kan föreslå en ägare direkt.
- **Fall:**
  - Fallen är kopplade till Hitta en kollega.
  - **Använd testupplägget som mall** för över ett fall till ett eget behov. Teamet måste då skriva vad som skiljer sig hos dem och vad de behöver pröva på nytt.
- **Hitta en kollega** (`#/kollegor`):
  - Erfarenhet härleds ur det personer faktiskt har gjort.
  - Var och en väljer själv om hen vill synas.
  - Pågående arbete visas med namn bara för dem som redan har tillgång till behovet.
  - Frågor och svar går via Idag.

### Etapp 2: uppdrag och beslut

- **Testslingan:** förändring och förutsägelse med säkerhet i procent. Förutsägelsen låses när testet startar. Därefter mätpunkter i ett kördiagram med mittlinje, där sex punkter i rad på samma sida markeras. Testet avslutas med ett resultat, säkerhet efter och verksamhetens beslut: fortsätta, justera, avsluta eller gå mot införande.
- **Återblick:** beslutsanteckningen med de fem frågorna och dubbelloopsfrågan, alltså om man ska justera arbetssättet eller ompröva antagandet bakom det.
- **Vägvalet för införandebeslut:** fem frågor blir steg med ägare och datum. Beslutet sparas med svaren som underlag, inom eget mandat eller lämnat till ledningen.
- **Uppdragskort:**
  - Förmågor följs som ”vi övar”, ”med stöd” och ”själva”. ”Själva” kräver något som visar det.
  - Arbetet som ska visa att verksamheten kan mer själv anges i kortet.
  - Vid avslut skapas ett avslutsbevis och en återkoppling efter tre månader.
- **Nästa handling:** en gemensam regel (`src/domain/actions.ts`) gör att Idag, behovets överblick och platsen där handlingen utförs alltid visar samma sak.
- **Fall** (`#/fall`): avslutade behov med första problembild, det som ändrade den, testet, det verksamheten sedan kunde själv, lärdomen och vad nästa team kan pröva.

### Översikt, lärande och anpassning

- **Översikt** (`#/oversikt`):
  - Portföljlandskapet, där verksamheterna står på rader och var i arbetet de är på kolumner. Behov man inte deltar i visas utan namn.
  - Var det väntar, uppdelat per stödfunktion.
  - Signaler: liknande behov från olika verksamheter, flaskhalsar, återkommande teman och lärdomar att dela.
  - Mätning av flöde och lärande, med trender vecka för vecka.
  - Allt går att visa både som bild och som text.
- **Behovets resa**: en tidslinje i varje behov med formuleringar, beslut, överlämningar, åtaganden och milstolpar. Under den visas liknande behov.
- **Lärande** (`#/larande`):
  - En lärresa som byggs av det man faktiskt har gjort. Inga poäng, nivåer eller topplistor.
  - Dagens övning, som bygger på hämtningsövning och utspridd repetition.
  - Lärdomar från avslutade behov och metoder för den egna rollen.
  - Nio metodkort med källor.
- **Anpassning**:
  - Startsidan anpassas efter rollen i behoven: samordnare, chef, lokal ledare, specialist eller medarbetare.
  - Verktyget lär sig av ens egna val, till exempel lista eller tidslinje, bild eller text, och vilka tips som hjälpte.
  - Varje slutsats visas i profilen med en förklaring och kan stängas av.

Prova hela fallet genom att byta person uppe till höger. Startsidan har snabbknappar och **Om demonstrationen** beskriver stegen.

## Kom igång lokalt

Kräver [Node.js](https://nodejs.org) 20 eller senare.

```bash
npm install
npm run dev      # startar på http://localhost:5173
npm test         # kör domäntesterna (159 tester)
npm run build    # bygger till mappen dist/
```

## Publicera på GitHub Pages

1. Skapa ett nytt repository på GitHub, till exempel `innovationsplattformen`. Välj om det ska vara publikt eller privat. Pages för privata repon kräver ett betalt GitHub-konto eller en organisation med Pages aktiverat.
2. Ladda upp koden från den här mappen:
   ```bash
   git remote add origin https://github.com/<ditt-konto>/innovationsplattformen.git
   git push -u origin main
   ```
   Har du GitHub CLI fungerar också `gh repo create innovationsplattformen --public --source=. --push`.
3. Gå till **Settings → Pages** i repot och välj **Source: GitHub Actions**.
4. Arbetsflödet i `.github/workflows/deploy.yml` kör testerna, bygger och publicerar automatiskt vid varje push till `main`. Efter någon minut finns plattformen på `https://<ditt-konto>.github.io/innovationsplattformen/`.

Appen använder relativa sökvägar och hash-routing (`#/behov/...`), så den fungerar i en undermapp utan extra inställningar. Den kan också läggas på vilken statisk webbserver som helst, till exempel regionens egen, genom att kopiera innehållet i `dist/`.

### Innan du publicerar publikt

- Demonstrationen innehåller **påhittade personer och behov**. Den visar Region Uppsalas namn i rubriken. Kontrollera med kommunikationsavdelningen att det är okej att publicera den under regionens namn, eller byt rubriken i `src/App.tsx`.
- Koden är licensierad under [EUPL-1.2](LICENSE). Öppna data är fria att använda enligt [CC0 1.0](LICENSE-DATA).
- Bannern ”Demonstration. Allt sparas bara i den här webbläsaren” ska ligga kvar så länge ingen riktig server används.

## Arkitektur

```
src/
  domain/        Regler utan gränssnitt: överlämningens kontrakt, avslutets kontrakt,
                 åtkomst per behov, besked, behovsguidens råd, risker (”mellan stolarna”)
  store/         Datalager bakom ett gränssnitt (Repository) och appens tillstånd
  content/       Metodkort och tips
  pages/         Sidorna: Start, Guide, Idag, Behovet, Samordning, Stöd, Metod, Profil, Om
  components/    Gemensamma komponenter
```

- **Domänlagret** följer utvecklingsspecifikationen. Varje handling kontrolleras mot vem som utför den. Otillåtna handlingar ger ett begripligt meddelande. Testerna i `src/domain/domain.test.ts` täcker kontrakten, till exempel samtidiga svar, komplettering efter avslut, åtkomst när samma person har olika roller och avslut med öppet specialistbesked.
- **Datalagret** är utbytbart. `LocalRepository` sparar i webbläsaren. I en riktig version ersätts den av en implementation som anropar regionens API, med inloggning, behörighet och lagring på servern. Sidorna behöver inte ändras.
- **Tillgänglighet**: riktiga knappar och formulärfält, synligt fokus, statusar med text och inte bara färg, datum som går att ändra i en lista och inte bara genom att dra, och respekt för reducerad rörelse.

## Från demonstration till drift

Det här behövs innan plattformen kan användas på riktigt. Mer finns i specifikationens utvecklingsflik.

1. **Server och API** med regionens inloggning, behörighetskontroll på servern och lagring enligt informationsklassning.
2. **Registrering** av inskickade behov i ärendehantering och diarium.
3. **Notiser** via e-post eller meddelanden.
4. **Bedömningar** av dataskydd, informationssäkerhet, arkiv och tillgänglighet. För anpassning efter användaren krävs en konsekvensbedömning och samverkan med fackliga organisationer.
5. **Användartester** med de fem genomspelningarna innan fler funktioner byggs.

## Dokumentation

- `docs/specifikation.md` – länkar och sammanfattning av design- och specifikationsdokumentet.
