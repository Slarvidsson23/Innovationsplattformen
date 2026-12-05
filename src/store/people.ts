// Exempelpersoner och stödkatalog för demonstrationen.
// Personerna är påhittade. Förvaltningarna, avdelningarna och yrkesrollerna finns i Region Uppsala.

import type { Person, SupportActor } from '../domain/types';
import { withOrg, type OrgChoice } from '../domain/org';

function mk(id: string, name: string, c: OrgChoice): Person {
  const initials = name.split(' ').map((x) => x[0]).join('').slice(0, 2).toUpperCase();
  return withOrg({ id, name, initials, title: '', unit: '' }, c);
}

const LK = 'ledningskontoret';
const FOI = 'Forsknings- och innovationsavdelningen';
const EKO = 'Avdelningen för ekonomi och styrning';

export const PEOPLE: Person[] = [
  // Verksamheterna
  mk('sara', 'Sara Lind', { forvaltningId: 'trafik', enhet: 'UL', level: 'verksamhetschef' }),
  mk('jonas', 'Jonas Ahl', { forvaltningId: 'trafik', enhet: 'UL', level: 'medarbetare', jobTitle: 'Verksamhetsutvecklare' }),
  mk('lars', 'Lars Öst', { forvaltningId: 'trafik', enhet: 'Kundservice, UL', level: 'enhetschef' }),
  mk('lina', 'Lina Holm', { forvaltningId: 'kultur', enhet: 'Wiks slott', level: 'medarbetare', jobTitle: 'Evenemangsvärd' }),
  mk('omar', 'Omar Said', { forvaltningId: 'kultur', enhet: 'Wiks slott', level: 'enhetschef' }),
  mk('sofia', 'Sofia Berg', { forvaltningId: 'kultur', enhet: 'Region Uppsala folkhögskola', level: 'medarbetare', jobTitle: 'Bibliotekarie' }),
  mk('helena', 'Helena Vik', { forvaltningId: 'akademiska', enhet: 'Hjärtmottagningen', level: 'avdelningschef' }),
  mk('david', 'David Ros', { forvaltningId: 'akademiska', enhet: 'Hjärtmottagningen', level: 'medarbetare', jobTitle: 'Sjuksköterska' }),
  mk('fatima', 'Fatima Nur', { forvaltningId: 'nara', enhet: 'Vårdcentralen Norr', level: 'enhetschef' }),
  // Innovationsstödet: stödsamordnare och mottagning
  mk('erik', 'Erik Nord', { forvaltningId: LK, enhet: FOI, level: 'medarbetare', stodrollId: 'innovationsradgivare' }),
  { ...mk('nora', 'Nora Lind', { forvaltningId: LK, enhet: FOI, level: 'medarbetare', stodrollId: 'innovationsledare' }), isAdmin: true },
  mk('samir', 'Samir Aziz', { forvaltningId: LK, enhet: FOI, level: 'medarbetare', stodrollId: 'innovationsradgivare' }),
  // Stödfunktionerna
  mk('anna', 'Anna Berg', { forvaltningId: LK, enhet: 'IT-centrum', level: 'medarbetare', stodrollId: 'systemforvaltare' }),
  mk('per', 'Per Lund', { forvaltningId: LK, enhet: 'IT-centrum', level: 'medarbetare', stodrollId: 'systemforvaltare' }),
  mk('maria', 'Maria Ek', { forvaltningId: LK, enhet: 'Juridiska enheten', level: 'medarbetare', stodrollId: 'dataskyddsombud' }),
  mk('karin', 'Karin Sjö', { forvaltningId: 'akademiska', enhet: 'Kvalitet och patientsäkerhet', level: 'medarbetare', stodrollId: 'kvalitetsutvecklare' }),
  mk('sanna', 'Sanna Öberg', { forvaltningId: 'nara', enhet: 'Kvalitet och patientsäkerhet', level: 'medarbetare', stodrollId: 'patientsakerhet' }),
  mk('ingrid', 'Ingrid Falk', { forvaltningId: LK, enhet: 'HR-avdelningen', level: 'avdelningschef' }),
  mk('tove', 'Tove Strand', { forvaltningId: LK, enhet: 'HR-avdelningen', level: 'medarbetare', stodrollId: 'hr' }),
  mk('eva', 'Eva Malm', { forvaltningId: LK, enhet: 'Juridiska enheten', level: 'medarbetare', stodrollId: 'jurist' }),
  mk('oskar', 'Oskar Rydén', { forvaltningId: LK, enhet: EKO, level: 'medarbetare', stodrollId: 'upphandlare' }),
  mk('ali', 'Ali Hassan', { forvaltningId: LK, enhet: EKO, level: 'medarbetare', stodrollId: 'controller' }),
  mk('linnea', 'Linnea Dahl', { forvaltningId: LK, enhet: 'Kommunikationsavdelningen', level: 'medarbetare', stodrollId: 'kommunikator' }),
  mk('mikael', 'Mikael Sund', { forvaltningId: LK, enhet: 'Digitaliseringsavdelningen', level: 'medarbetare', stodrollId: 'ai' }),
  mk('hanna', 'Hanna Bergqvist', { forvaltningId: LK, enhet: FOI, level: 'medarbetare', stodrollId: 'forskningsradgivare' }),
  mk('goran', 'Göran Lilja', { forvaltningId: LK, enhet: 'Säkerhet och beredskap', level: 'medarbetare', stodrollId: 'informationssakerhet' }),
  mk('elin', 'Elin Varg', { forvaltningId: LK, enhet: 'Regionarkivet', level: 'medarbetare', stodrollId: 'arkivarie' }),
  mk('peter', 'Peter Holm', { forvaltningId: 'fastighet', enhet: 'Fastighetsförvaltning', level: 'medarbetare', stodrollId: 'verksamhetsutvecklare' }),
  // Ledningen
  mk('malin', 'Malin Ås', { forvaltningId: 'trafik', enhet: 'Förvaltningsledningen', level: 'direktor' }),
  mk('bengt', 'Bengt Ekholm', { forvaltningId: 'politik', enhet: 'Regionstyrelsen', level: 'politiker' }),
  mk('aida', 'Aida Kovač', { forvaltningId: 'politik', enhet: 'Regionstyrelsen', level: 'politiskt_stod' }),
];

export const SUPPORT_ACTORS: SupportActor[] = [
  { id: 'innovation', name: 'Region Uppsala Innovation', placement: `${FOI}, ledningskontoret`, helpsWith: 'Att förstå ett viktigt problem, pröva ett nytt arbetssätt och bli bättre på att göra det själva', duration: 'Från ett samtal till några månaders coachning', requires: 'En chef som äger frågan och avsatt tid för en lokal arbetsledare vid coachning', contactPersonIds: ['erik', 'nora', 'samir'], cap: 6 },
  { id: 'verksamhetsutveckling', name: 'Verksamhetsutvecklare i förvaltningen', placement: 'Förvaltningarnas staber', helpsWith: 'Förbättringsarbete i den egna förvaltningen, processkartläggning och uppföljning', duration: 'Från ett samtal till ett längre förbättringsarbete', requires: 'Att chefen prioriterar arbetet', contactPersonIds: ['peter'] },
  { id: 'kvalitet', name: 'Kvalitet och patientsäkerhet', placement: 'Vårdförvaltningarna: Akademiska sjukhuset, Lasarettet i Enköping, Nära vård och hälsa och Folktandvården', helpsWith: 'Lokalt förbättringsarbete, mätning, avvikelser och patientsäkerhet', duration: 'Från ett samtal till ett förbättringsarbete', requires: 'En verksamhet som vill följa upp sitt arbete', contactPersonIds: ['karin', 'sanna'] },
  { id: 'system', name: 'IT-centrum', placement: 'Ledningskontoret (tidigare Resurscentrum)', helpsWith: 'Vad befintliga system kan göra, och vad en ändring skulle kräva', duration: 'Besked inom två veckor', requires: 'En konkret fråga', contactPersonIds: ['anna', 'per'] },
  { id: 'ai', name: 'Digitalisering och AI', placement: 'Digitaliseringsavdelningen, ledningskontoret', helpsWith: 'Om AI eller annan digital lösning passar behovet, och vad som krävs för att pröva den', duration: 'Ett samtal inom två veckor', requires: 'Ett beskrivet behov, inte en färdig lösning', contactPersonIds: ['mikael'] },
  { id: 'dataskydd', name: 'Dataskyddsombudet', placement: 'Ledningskontoret', helpsWith: 'Råd om behandling av personuppgifter. Beslutet fattas av verksamheten', duration: 'Råd inom fyra veckor', requires: 'En avgränsad fråga och underlag', contactPersonIds: ['maria'] },
  { id: 'sakerhet', name: 'Säkerhet och beredskap', placement: 'Ledningskontoret', helpsWith: 'Informationssäkerhet, säkerhetsskydd och kontinuitet när ett arbetssätt eller system ändras', duration: 'Besked inom tre veckor', requires: 'En beskrivning av vilken information som berörs', contactPersonIds: ['goran'] },
  { id: 'juridik', name: 'Juridiska enheten', placement: 'Ledningskontoret', helpsWith: 'Om något är tillåtet, avtal, sekretess och offentlighet', duration: 'Besked inom tre veckor', requires: 'En konkret rättslig fråga', contactPersonIds: ['eva'] },
  { id: 'inkop', name: 'Inköp och upphandling', placement: `${EKO}, ledningskontoret`, helpsWith: 'Om det finns avtal, om ett köp kräver upphandling och hur man prövar en lösning innan köp', duration: 'Besked inom två veckor', requires: 'Vad ni vill pröva eller köpa, och ungefärlig kostnad', contactPersonIds: ['oskar'] },
  { id: 'ekonomi', name: 'Ekonomi och controlling', placement: `${EKO}, ledningskontoret`, helpsWith: 'Kostnad och nytta, finansiering av ett test och vad ett införande kostar över tid', duration: 'Besked inom två veckor', requires: 'En uppskattning av tid och kostnader', contactPersonIds: ['ali'] },
  { id: 'hr', name: 'HR-avdelningen', placement: 'Ledningskontoret', helpsWith: 'Arbetsmiljö, roller, kompetens och samverkan med fackliga parter när arbetssätt ändras', duration: 'Från ett samtal till ett gemensamt arbete', requires: 'En beskrivning av vad som ändras för medarbetarna', contactPersonIds: ['tove'] },
  { id: 'kommunikation', name: 'Kommunikationsavdelningen', placement: 'Ledningskontoret', helpsWith: 'Hur invånare, patienter eller medarbetare får veta om förändringen, och klarspråk', duration: 'Från ett samtal till en kommunikationsplan', requires: 'Vem som behöver veta vad, och när', contactPersonIds: ['linnea'] },
  { id: 'forskning', name: 'Forskningsstöd', placement: `${FOI}, ledningskontoret`, helpsWith: 'Om arbetet är forskning eller utveckling, etikprövning och samarbete med Uppsala universitet', duration: 'Ett samtal inom två veckor', requires: 'En beskrivning av vad ni vill ta reda på', contactPersonIds: ['hanna'] },
  { id: 'arkiv', name: 'Regionarkivet', placement: 'Ledningskontoret (tidigare Resurscentrum)', helpsWith: 'Vad som blir allmän handling, hur det ska diarieföras och bevaras', duration: 'Besked inom två veckor', requires: 'Vilka handlingar arbetet skapar', contactPersonIds: ['elin'] },
];
