// Exempeldata för demonstration. Alla personer och behov är påhittade.
import { withWorkers } from '../domain/access';
import type { Database, Need, PortfolioReview, Preferences } from '../domain/types';
import { addDays, todayISO } from '../domain/util';
import { extraNeeds, extraPeople } from './seedExtra';
import { PEOPLE, SUPPORT_ACTORS } from './people';
import { scaleContentEdits, scaleEvents, scaleForesight, scaleNeeds, scaleObstacles, scalePeople } from './seedScale';
import { backfillDiarium } from '../domain/diarium';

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

export const DB_VERSION = 13;

/** Demonstrationens startdata. Med scale: false bara grundexemplen, som de äldre testerna räknar på. */
// En tidigare portföljgenomgång och en grupp av liknande behov, så att samordningen över tid går att prova.
const PORTFOLIO_DECISIONS = (iso: (n: number) => string) => [
  { needId: 'behov-kallelser', choice: 'vanta' as const, reason: 'Kapaciteten går till trafikstörningarna under hösten. Prövas igen i början av december.', reviewAt: iso(-3).slice(0, 10) },
  { needId: 'behov-trafik', choice: 'driv' as const, reason: 'Störningarna drabbar många resenärer, och UL har avsatt tid.' },
  { needId: 'behov-anslag', choice: 'lamna' as const, reason: 'Verksamheten har det som behövs för att fortsätta själv med den nya rutinen.' },
];
const PORTFOLIO_REVIEW = (iso: (n: number) => string): PortfolioReview => ({
  id: 'genomgang-oktober', at: iso(-35), by: 'nora', note: 'Kvartalsgenomgång med stödteamet',
  items: PORTFOLIO_DECISIONS(iso).map((d) => ({ targetId: d.needId, kind: 'need', title: { 'behov-kallelser': 'Patienter missar återbesök efter kallelse', 'behov-trafik': 'Hitta rätt byte vid störning', 'behov-anslag': 'Personalen missar information på anslagstavlan' }[d.needId]!, choice: d.choice, reason: d.reason, reviewAt: d.reviewAt, needIds: [d.needId] })),
});
function withPortfolio(needs: Need[], iso: (n: number) => string): Need[] {
  const ds = PORTFOLIO_DECISIONS(iso);
  return needs.map((n) => {
    const d = ds.find((x) => x.needId === n.id);
    const withD = d ? { ...n, portfolio: [{ at: iso(-35), by: 'nora', choice: d.choice, reason: d.reason, reviewAt: d.reviewAt, reviewId: 'genomgang-oktober' }] } : n;
    return ['behov-kallelser', 'behov-ombokning'].includes(n.id) ? { ...withD, groupId: 'grupp-besok' } : withD;
  });
}

export function seed(now: Date = new Date(), opts: { scale?: boolean } = {}): Database {
  return backfillDiarium(baseSeed(now, opts.scale ?? true));
}

function baseSeed(now: Date, withScale: boolean): Database {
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
      vem: { text: 'Föreningar som vill hyra lokaler på Wiks slott.', unknown: false },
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

  const people = [...PEOPLE.map((p) => (p.id === 'linnea' ? { ...p, isEditor: true } : p)), ...extraPeople, ...(withScale ? scalePeople : [])];
  const scale = withScale ? scaleNeeds(d, iso, [...PEOPLE, ...extraPeople]) : [];
  const fs = withScale ? scaleForesight(iso) : { challenges: [], signals: [], scenarios: [] };
  const allNeeds = [trafik, kultur, ...extraNeeds(d, iso), ...scale];
  return {
    version: DB_VERSION,
    people,
    supportActors: SUPPORT_ACTORS,
    needs: withPortfolio(withFollowUp(allNeeds, iso).map(withWorkers), iso),
    needGroups: [{ id: 'grupp-besok', title: 'Tillgänglighet: missade och ombokade besök', needIds: ['behov-kallelser', 'behov-ombokning'], reason: 'Båda handlar om att invånare inte kommer till sin tid och inte kan ändra den själva.', createdBy: 'erik', at: iso(-2) }],
    portfolioReviews: [PORTFOLIO_REVIEW(iso)],
    events: [{ id: 'h-registreringar', at: iso(-1), actorId: 'system', needId: '', href: '/admin/registreringar', text: 'Tre nya konton väntar på godkännande. Deras adresser godkänns inte automatiskt.', notify: ['nora'], read: [] }, ...scaleEvents(scale, iso)],
    challenges: fs.challenges,
    scenarios: fs.scenarios,
    contentEdits: withScale ? scaleContentEdits(iso) : [],
    preferences: {},
    obstacles: [{
      id: 'hinder-ombokning', description: 'Tidboken i primärvården och specialistvården saknar digital ombokning. Invånare måste ringa, och de som inte kommer fram uteblir.',
      owningFunction: 'IT-centrum, systemförvaltningen för vårdens tidbok', level: 'forvaltning', status: 'nytt', needIds: ['behov-ombokning', 'behov-kallelser'], createdBy: 'nora', at: iso(-2),
    }, {
      id: 'hinder-trafikinfo', description: 'Trafikinformationen kan inte visa vilka byten som fortfarande fungerar vid en störning. Behov hos UL och kundservice stannar här.',
      owningFunction: 'Systemförvaltningen för trafikinformation', level: 'forvaltning', forvaltningId: 'trafik', status: 'nytt', needIds: ['behov-trafik'], createdBy: 'erik', at: iso(-3),
    }, ...(withScale ? scaleObstacles(iso, scale) : [])],
    externalSignals: [{
      id: 'sig-kommun', by: 'samir', at: iso(-6), seen: 'Uppsala kommun har låtit föreningar boka lokaler direkt i en öppen kalender sedan i våras. Antalet samtal till bokningen halverades enligt deras egen uppföljning.',
      source: 'Samtal med kommunens fritidsförvaltning på ett nätverksmöte', decision: 'Om Wiks slott ska be IT-centrum om ett nytt bokningssystem eller pröva en enklare väg först',
      trigger: 'Om vi kan låna deras upplägg utan nytt system', linkedNeedId: 'behov-lokaler', supporters: ['lina'],
      uncertain: 'Om kommunens föreningar liknar dem som hyr på Wiks slott', affected: 'Föreningar och personalen som bokar', against: 'Kommunen har fler lokaler och en egen bokningsorganisation',
    }, ...fs.signals],
    themeWatches: {},
    // Registreringar som väntar på en administratör. Regeln godkänner regionens adresser direkt.
    signupPolicy: { mode: 'domaner', domains: ['regionuppsala.se'] },
    registrations: [
      { id: 'reg-konsult', email: 'maja.lind@konsultbolaget.se', name: 'Maja Lind', at: iso(-1), approval: 'vantar' },
      { id: 'reg-kommun', email: 'johan.ek@uppsala.se', name: 'Johan Ek', at: iso(-2), approval: 'vantar' },
      { id: 'reg-privat', email: 'nisse1977@gmail.com', name: '', at: iso(-4), approval: 'vantar' },
      { id: 'reg-student', email: 'sara.student@student.uu.se', name: 'Sara Berg', at: iso(-12), approval: 'godkand', note: 'Praktik på Innovationsenheten hösten 2026', decidedBy: 'rebecka', decidedAt: iso(-11) },
    ],
  };
}

/** Uppföljning av stödet i exemplen: de flesta avslutade behov har ett svar, och ett behov har väckts igen. */
function withFollowUp(needs: Need[], iso: (days: number) => string): Need[] {
  const SVAR: { rating: number; got: 'ja' | 'delvis' | 'nej'; why: string; better?: string }[] = [
    { rating: 5, got: 'ja', why: 'Vi fick hjälp att pröva i liten skala i stället för att beställa ett system. Det sparade månader.' },
    { rating: 4, got: 'ja', why: 'Tydligt besked inom en vecka och en namngiven person att prata med.', better: 'Mer stöd i hur vi mäter.' },
    { rating: 3, got: 'delvis', why: 'Vägledningen var bra, men vi saknade någon som kunde hjälpa till med data.', better: 'Koppla in ekonomi eller IT tidigare.' },
    { rating: 4, got: 'ja', why: 'Överlämningen till juridik gick snabbt, och vi slapp leta själva.' },
    { rating: 2, got: 'nej', why: 'Stödet slutade innan vi hade hunnit pröva. Vi blev ensamma med mätningen.', better: 'Ett uppföljningssamtal efter en månad.' },
  ];
  let k = 0; let reopened = false;
  return needs.map((n) => {
    if (n.status !== 'avslutad') return n;
    const owner = n.participants.find((p) => p.role === 'helhetsagare')?.personId ?? n.authorId;
    const closedAt = n.closedAt ?? (n.assignment?.endDate ? `${n.assignment.endDate}T15:00:00.000Z` : iso(-10));
    const i = k++;
    if (i % 4 === 3) return { ...n, closedAt };
    const svar = SVAR[i % SVAR.length];
    const fb = [{ ...svar, at: new Date(Date.parse(closedAt) + 3 * 86400000).toISOString(), by: owner, beskedType: n.besked?.type }];
    // Ett behov där stödet inte räckte har väckts igen och ligger hos mottagningen.
    if (svar.got === 'nej' && !reopened) {
      reopened = true;
      return { ...n, status: 'inskickat', submittedAt: iso(-2), closedAt, supportFeedback: fb, beskedHistory: n.besked ? [n.besked] : [], besked: undefined,
        reopenings: [{ at: iso(-2), by: owner, reason: 'stodet_rackte_inte', text: 'Vi kom inte vidare med mätningen på egen hand. Vi behöver hjälp att sätta upp den, en eller två träffar.' }] };
    }
    return { ...n, closedAt, supportFeedback: fb };
  });
}
