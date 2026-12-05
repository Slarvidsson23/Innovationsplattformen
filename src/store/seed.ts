// Exempeldata för demonstration. Alla personer och behov är påhittade.
import type { Database, Need, Preferences } from '../domain/types';
import { addDays, todayISO } from '../domain/util';
import { extraNeeds, extraPeople } from './seedExtra';

export const DEFAULT_PREFS: Preferences = {
  detail: 'kort',
  tips: 'manga',
  milestones: true,
  digest: 'dagligen',
  dismissedTips: [],
  tipFeedback: {},
  representation: 'auto',
  lens: '',
  viewChoices: {},
  inferenceOff: [],
  practice: {},
  exercises: true,
  findable: true,
  learningConsent: 'ej_tillfragad',
  inferenceAccepted: [],
  experience: {},
  interests: [],
  language: 'klarsprak',
  gamification: true,
  channel: 'verktyget',
};

export const DB_VERSION = 6;

export function seed(now: Date = new Date()): Database {
  const t = todayISO(now);
  const d = (n: number) => addDays(t, n);
  const iso = (n: number) => new Date(now.getTime() + n * 86400000).toISOString();

  const trafik: Need = {
    id: 'behov-trafik',
    title: 'Hitta rätt byte vid störning',
    status: 'pagar',
    authorId: 'sara',
    unit: 'Trafik och samhälle',
    theme: 'Tillgänglighet',
    createdAt: d(-45),
    submittedAt: d(-44),
    answers: {
      vem: { text: 'Resenärer som behöver byta buss eller tåg när en avgång ställs in.', unknown: false },
      idag: { text: 'De får veta att det är en störning, men kan inte avgöra vilket byte som fortfarande fungerar.', unknown: false },
      sett: { text: 'Många frågor till kundservice efter störningar. Tre intervjuer bekräftar bilden.', unknown: false },
      provat: { text: 'Utrop på stationen. Det hjälpte inte resenärer på mindre hållplatser.', unknown: false },
      battre: { text: 'Fler resenärer hittar och genomför ett fungerande alternativ.', unknown: false },
      hjalp: { text: 'Vad ska vårt första test gälla?', unknown: false },
    },
    formulations: [
      { text: 'Vi behöver en ny app för trafikstörningar.', at: iso(-45), by: 'sara' },
      { text: 'Resenärer får inte veta om störningar i tid.', at: iso(-30), by: 'jonas', reason: 'Efter första samtalet med kundservice.' },
      { text: 'Resenärer får veta att det är en störning, men kan inte avgöra vilket byte som fortfarande fungerar.', at: iso(-12), by: 'jonas', reason: 'Intervju 1 och ett motexempel från kundservice.' },
    ],
    participants: [
      { personId: 'sara', role: 'helhetsagare' },
      { personId: 'jonas', role: 'lokal' },
      { personId: 'erik', role: 'samordnare' },
    ],
    sharedWith: [],
    besked: { type: 'coachning', reason: 'Viktigt problem som berör många resenärer, och verksamheten har avsatt tid.', nextStep: 'Intervjua resenärer och förbered ett första test.', givenBy: 'erik', at: d(-40) },
    commitments: [
      { id: 'c-intervju', what: 'Intervjua tre resenärer om den senaste störningen', ownerId: 'jonas', status: 'pagar', due: d(8), prepares: 'Vad ska test 1 gälla?' },
      { id: 'c-test1', what: 'Förbered test 1', proposedOwnerId: 'jonas', status: 'foreslaget', due: d(14) },
    ],
    handovers: [
      {
        id: 'ov-system', fromId: 'erik', toId: 'anna', status: 'skickad', due: d(4),
        question: 'Vilka visningslägen finns i trafikinformationen vid störning?',
        wantedAnswer: 'Kan systemet visa vilka byten som fortfarande fungerar, utan ny utveckling?',
        supplements: [], history: [{ at: iso(-2), by: 'erik', action: 'skickad' }],
      },
      {
        id: 'ov-dataskydd', fromId: 'erik', toId: 'maria', status: 'bekraftad', due: d(30), confirmedDue: d(40),
        question: 'Får vi utöka resenärsenkäten med postnummer?',
        wantedAnswer: 'Råd om utökad datainsamling. Beslutet fattas av verksamheten.',
        supplements: [], history: [{ at: iso(-6), by: 'erik', action: 'skickad' }, { at: iso(-5), by: 'maria', action: 'bekrafta' }],
      },
    ],
    decisions: [
      {
        id: 'b-1', at: iso(-12), by: 'jonas', decision: 'Vi undersöker beslutet vid bytet, inte informationskanalen.',
        believed: 'Att resenärer behövde en ny app.', saw: 'Resenärer fick veta om störningen men visste inte vilket byte som fungerade. Kundservice gav ett motexempel.',
        changed: 'Problemet handlar om vad resenären kan avgöra, inte om en ny kanal.', next: 'Tre intervjuer innan vi väljer test.',
      },
    ],
    assignment: {
      goal: 'Förstå varför resenärer missar fungerande byten och genomföra ett första test.',
      localLeadId: 'jonas',
      capabilities: ['Arbetsledaren leder intervjuerna', 'Teamet tolkar testet och föreslår beslut'],
      alreadyCan: 'Teamet samlar in resenärers synpunkter regelbundet.',
      endDate: d(55),
      timeFromBusiness: 'Jonas 4 timmar i veckan',
      timeFromSupport: 'Erik 2 timmar i veckan',
      closure: 'pagar',
      observations: [],
      backupId: 'samir',
    },
    nextDecision: { what: 'Ska test 1 gälla informationen, bytesmöjligheten eller samordningen?', byId: 'sara', due: d(13) },
    milestones: [{ at: iso(-9), text: 'Första intervjun gjord' }],
  };

  const kultur: Need = {
    id: 'behov-lokaler',
    title: 'Föreningar har svårt att boka lokaler',
    status: 'inskickat',
    authorId: 'omar',
    unit: 'Kultur och bildning',
    theme: 'Frigöra tid',
    createdAt: d(-2),
    submittedAt: d(-1),
    answers: {
      vem: { text: 'Föreningar som vill hyra lokaler på kulturhuset.', unknown: false },
      idag: { text: 'De ringer flera gånger innan de får ett besked, och personalen bokar manuellt.', unknown: false },
      sett: { text: '', unknown: true },
      provat: { text: 'En e-postadress för bokningar. Den blev snabbt full.', unknown: false },
      battre: { text: '', unknown: true },
      hjalp: { text: 'Vi vet inte om vi ska be IT om ett system eller börja med något annat.', unknown: false },
    },
    formulations: [{ text: 'Föreningar har svårt att boka lokaler', at: iso(-2), by: 'omar' }],
    participants: [{ personId: 'omar', role: 'helhetsagare' }],
    sharedWith: [],
    commitments: [],
    handovers: [],
    decisions: [],
    milestones: [],
  };

  return {
    version: DB_VERSION,
    people: [
      { id: 'lina', name: 'Lina Holm', title: 'Medarbetare, kulturhuset', unit: 'Kultur och bildning', initials: 'LH' },
      { id: 'omar', name: 'Omar Said', title: 'Enhetschef, kulturhuset', unit: 'Kultur och bildning', initials: 'OS' },
      { id: 'sara', name: 'Sara Lind', title: 'Verksamhetschef', unit: 'Trafik och samhälle', initials: 'SL' },
      { id: 'jonas', name: 'Jonas Ahl', title: 'Utvecklingsledare', unit: 'Trafik och samhälle', initials: 'JA' },
      { id: 'erik', name: 'Erik Nord', title: 'Stödsamordnare, innovationsstödet', unit: 'Innovationsenheten', initials: 'EN', isCoordinator: true, supportActorId: 'innovation' },
      { id: 'anna', name: 'Anna Berg', title: 'Systemförvaltare', unit: 'Systemförvaltningen', initials: 'AB', supportActorId: 'system' },
      { id: 'per', name: 'Per Lund', title: 'Systemförvaltare', unit: 'Systemförvaltningen', initials: 'PL', supportActorId: 'system' },
      { id: 'maria', name: 'Maria Ek', title: 'Dataskyddsombud', unit: 'Dataskydd', initials: 'ME', supportActorId: 'dataskydd' },
      { id: 'karin', name: 'Karin Sjö', title: 'Kvalitetsutvecklare', unit: 'Kvalitetsstödet', initials: 'KS', supportActorId: 'kvalitet' },
      ...extraPeople,
    ],
    supportActors: [
      { id: 'innovation', name: 'Innovationsstödet', helpsWith: 'Att förstå ett viktigt problem, pröva ett nytt arbetssätt och bli bättre på att göra det själva', duration: 'Från ett samtal till några månaders coachning', requires: 'En chef som äger frågan och avsatt tid för en lokal arbetsledare vid coachning', contactPersonIds: ['erik', 'nora', 'samir'], cap: 6 },
      { id: 'system', name: 'Systemförvaltningen', helpsWith: 'Vad befintliga system kan göra, och vad en ändring skulle kräva', duration: 'Besked inom två veckor', requires: 'En konkret fråga', contactPersonIds: ['anna', 'per'] },
      { id: 'dataskydd', name: 'Dataskyddsombudet', helpsWith: 'Råd om behandling av personuppgifter. Beslutet fattas av verksamheten', duration: 'Råd inom fyra veckor', requires: 'En avgränsad fråga och underlag', contactPersonIds: ['maria'] },
      { id: 'kvalitet', name: 'Kvalitetsstödet', helpsWith: 'Lokalt förbättringsarbete, uppföljning och mätning', duration: 'Från ett samtal till ett förbättringsarbete', requires: 'En verksamhet som vill följa upp sitt arbete', contactPersonIds: ['karin'] },
    ],
    needs: [trafik, kultur, ...extraNeeds(d, iso)],
    events: [],
    preferences: {},
    obstacles: [{
      id: 'hinder-ombokning', description: 'Tidboken i primärvården och specialistvården saknar digital ombokning. Invånare måste ringa, och de som inte kommer fram uteblir.',
      owningFunction: 'Systemförvaltningen för vårdens tidbok', level: 'forvaltning', status: 'nytt', needIds: ['behov-ombokning', 'behov-kallelser'], createdBy: 'nora', at: iso(-2),
    }],
    externalSignals: [{
      id: 'sig-kommun', by: 'samir', at: iso(-6), seen: 'Uppsala kommun har låtit föreningar boka lokaler direkt i en öppen kalender sedan i våras. Antalet samtal till bokningen halverades enligt deras egen uppföljning.',
      source: 'Samtal med kommunens fritidsförvaltning på ett nätverksmöte', decision: 'Om kulturhuset ska be IT om ett nytt bokningssystem eller pröva en enklare väg först',
      trigger: 'Om vi kan låna deras upplägg utan nytt system', linkedNeedId: 'behov-lokaler', supporters: ['lina'],
    }],
    themeWatches: {},
  };
}
