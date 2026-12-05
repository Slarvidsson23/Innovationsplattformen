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

Prova hela fallet genom att byta person uppe till höger. Startsidan har snabbknappar och **Om demonstrationen** beskriver stegen.

## Kom igång lokalt

Kräver [Node.js](https://nodejs.org) 20 eller senare.

```bash
npm install
npm run dev      # startar på http://localhost:5173
npm test         # kör domäntesterna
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
- Välj en licens. För offentlig sektor är [EUPL-1.2](https://joinup.ec.europa.eu/collection/eupl) vanlig. Lägg licenstexten i en fil som heter `LICENSE`.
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
