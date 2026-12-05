# Specifikation

Plattformen bygger på design- och specifikationsdokumentet för Innovationsplattformen (Region Uppsala). Dokumentet har två delar:

- **Tjänstebeskrivningen**: syfte, principer, roller, besked, uppdragsmodell, informationsmodell, utsidan och samordningsytan, juridik, design, anpassning, gamification och inbyggt lärande.
- **Utvecklingsspecifikationen**: etapper, datamodell, tillstånd och kontrakt, åtkomstmatris, händelser, skärmar, designsystem, icke-funktionella krav, arkitektur, mätning och acceptanskriterier.

## Så här motsvarar koden specifikationen

| Specifikation | Kod |
| --- | --- |
| Överlämningens kontrakt och gränsfall | `src/domain/handover.ts` |
| Avslutets kontrakt | `src/domain/closure.ts` |
| Åtkomst per behov, åtagande och underlag | `src/domain/access.ts` |
| Åtta besked och när en stödsamordnare utses | `src/domain/besked.ts` |
| Behovsguiden och råd efter ”det vet vi inte ännu” | `src/domain/guide.ts` |
| Frågor som behöver besked (mellan stolarna) | `src/domain/risks.ts` |
| Situationen i text i stället för nivånummer | `src/domain/situation.ts` |
| Var saker sparas | `src/store/repository.ts` |
| Tipstrappan | `src/components/ui.tsx` (`TipCard`) och `src/content/methods.ts` |

## Etapp 1 i demonstrationen

Demonstrationen täcker etapp 1 och delar av etapp 2 och 3: behovsguide, besked, överlämning, åtaganden, Idag, behovets översikt, frågor som behöver besked, en enkel uppdragsöverenskommelse med avslut, beslutsanteckningar, formuleringsresan, metodkort och profil.

Utanför demonstrationen: riktig inloggning och server, registrering i diariet, notiser via e-post, inlärda förslag, signalkort, portföljlandskap och öppet API.
