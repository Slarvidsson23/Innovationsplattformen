// GENERERAD av scripts/sync-functions.mjs från src/domain. Ändra i originalet och kör npm run sync:functions.
// Domänmodell för Innovationsplattformen.
// Motsvarar datamodellen i utvecklingsspecifikationen, avsnitt 3.

export type ISODate = string; // 'YYYY-MM-DD' eller full ISO-tid

export type Approval = 'godkand' | 'vantar' | 'nekad';

/** Portföljbeslut: stödet driver behovet vidare, det väntar till ett datum, eller lämnas tillbaka till verksamheten. */
export type PortfolioChoice = 'driv' | 'vanta' | 'lamna';

export interface PortfolioDecision {
  at: string;
  by: string;
  choice: PortfolioChoice;
  reason: string;
  /** När beslutet ska prövas igen. Krävs när behovet väntar. */
  reviewAt?: string;
  reviewId: string;
  groupId?: string;
}

/** Liknande behov som samordnaren har kopplat ihop och som prövas som ett. */
export interface NeedGroup {
  id: string;
  title: string;
  needIds: string[];
  reason: string;
  createdBy: string;
  at: string;
}

/** En portföljgenomgång: alla beslut som fattades vid samma tillfälle. */
export interface PortfolioReview {
  id: string;
  at: string;
  by: string;
  note: string;
  items: { targetId: string; kind: 'need' | 'group'; title: string; choice: PortfolioChoice; reason: string; reviewAt?: string; needIds: string[] }[];
}

/** En registrering som väntar på eller har fått beslut av en administratör. */
export interface Registration {
  id: string;
  email: string;
  name: string;
  at: string;
  approval: Approval;
  note?: string;
  decidedBy?: string;
  decidedAt?: string;
}

/** Vem som får börja använda plattformen direkt. */
export interface SignupPolicy {
  mode: 'oppen' | 'domaner' | 'alla_granskas';
  domains: string[];
}

export interface Person {
  id: string;
  /** Saknas eller 'godkand' för de flesta. Bara serverläget sätter annat. */
  approval?: Approval;
  name: string;
  /** Visningstitel: yrkestitel och enhet. Räknas fram av withOrg när profilen ändras. */
  title: string;
  /** Förvaltningens namn, eller den politiska organisationen. */
  unit: string;
  initials: string;
  /** Förvaltningen, se content/organisation.ts. */
  forvaltningId?: string;
  /** Avdelning, enhet eller verksamhet inom förvaltningen, eller styrelse och nämnd för förtroendevalda. */
  enhet?: string;
  /** Yrkestitel, till exempel Sjuksköterska. Används när personen inte har en stödroll. */
  jobTitle?: string;
  level?: string;
  /** Yrkesroll i en stödfunktion. Styr vilken stödfunktion personen tar emot frågor för. */
  stodrollId?: string;
  /** Satt om personen tar emot frågor för en stödfunktion. */
  supportActorId?: string;
  /** Satt om personen kan vara mottagning och samordnare. Ges av en administratör. */
  isCoordinator?: boolean;
  /** Administratör: ger roller, ser loggen och styr gallringen. */
  isAdmin?: boolean;
  /** Redaktör: ändrar metodkort, tips och stödkatalog utan att koden ändras. */
  isEditor?: boolean;
}

export interface SupportActor {
  id: string;
  name: string;
  /** Var i regionens organisation funktionen finns. */
  placement?: string;
  helpsWith: string;
  duration: string;
  requires: string;
  contactPersonIds: string[];
  /** Tak för hur många fördjupade uppdrag stödaktören tar samtidigt. */
  cap?: number;
}

export type NeedStatus = 'utkast' | 'inskickat' | 'besked' | 'pagar' | 'pausad' | 'avslutad';

export type ParticipantRole = 'helhetsagare' | 'lokal' | 'samordnare' | 'bidrag';

export interface Participation {
  personId: string;
  role: ParticipantRole;
}

export interface Answer {
  text: string;
  unknown: boolean;
}

export interface Formulation {
  text: string;
  at: ISODate;
  by: string;
  reason?: string;
}

export type BeskedType =
  | 'vagledning'
  | 'vagvisning'
  | 'overlamning'
  | 'utforskning'
  | 'coachning'
  | 'strategiskt'
  | 'paus'
  | 'inget_stod';

export interface Besked {
  type: BeskedType;
  reason: string;
  nextStep: string;
  givenBy: string;
  at: ISODate;
  /** Den som utför nästa steg, om det inte är verksamheten själv. Övriga behöver bara läsa beskedet. */
  nextStepOwnerId?: string;
}

export type CommitmentStatus = 'foreslaget' | 'bekraftat' | 'pagar' | 'klart' | 'avbrutet';

export interface Commitment {
  id: string;
  what: string;
  /** Bekräftad ägare. Saknas tills någon tagit ansvar. */
  ownerId?: string;
  /** Föreslagen ägare. Ger inget ansvar förrän personen bekräftat. */
  proposedOwnerId?: string;
  status: CommitmentStatus;
  due?: ISODate;
  /** Vilket beslut åtagandet ger underlag till. */
  prepares?: string;
  /** Vad som ingår, till exempel vilka data och varifrån. */
  detail?: string;
  reason?: string;
  /** Steg i vägvalet för införandebeslut, eller återkoppling efter stödet. */
  kind?: 'moment' | 'infor' | 'uppfoljning';
  /** Svar eller underlag när ett steg i vägvalet är klart. */
  answer?: string;
  /** Påminnelser från stödteamet, och om frågan har lyfts till någon som kan besluta. */
  reminders?: { at: ISODate; by: string; escalatedTo?: string }[];
}

export type HandoverStatus = 'skickad' | 'bekraftad' | 'inte_nu' | 'inte_vi' | 'tillbakalamnad' | 'klar';

export interface HandoverEvent {
  at: ISODate;
  by: string;
  action: string;
  text?: string;
}

export interface OwnerChoice {
  wait?: { until: ISODate };
  otherWay?: { what: string; proposedOwnerId: string; due: ISODate };
  escalate?: boolean;
  at: ISODate;
}

export interface Handover {
  id: string;
  fromId: string;
  toId: string;
  question: string;
  wantedAnswer: string;
  due: ISODate;
  status: HandoverStatus;
  confirmedDue?: ISODate;
  notNowUntil?: ISODate;
  suggestion?: string;
  answer?: string;
  returnText?: string;
  ownerChoice?: OwnerChoice;
  supplements: { at: ISODate; by: string; text: string }[];
  history: HandoverEvent[];
  /** Utforskningens sammanfattning, om avsändaren valde att skicka med den. Mottagaren ser bara det här, inte hela behovet. */
  context?: ExplorationSummary;
  /** Vilket vägval specialistens besked ska påverka. */
  affects?: string;
  /** Underlag som redan finns, så att mottagaren inte börjar om. */
  basis?: string;
}

/** Överlämningens fyra fält. Den första versionen sparas, så att skillnaden mot den senaste visar vad utforskningen tillförde. */
export interface ExplorationSummary {
  seen: string;
  interpret: string;
  unknown: string;
  propose: string;
}

/** De fem frågorna före första test. Stöd för omdömet, ingen grind. */
export type PrepQuestionId = 'berors' | 'sett' | 'alternativ' | 'saknas' | 'test';
export interface TestPreparation {
  answers: Partial<Record<PrepQuestionId, string>>;
  /** Vem som beslutar om testet. */
  deciderId?: string;
  by: string;
  at: ISODate;
}

/** Beslutsanteckningen och återblicken är samma sak, så att ingen skriver samma sak två gånger. */
export interface DecisionNote {
  id: string;
  at: ISODate;
  by: string;
  decision: string;
  believed: string;
  saw: string;
  changed: string;
  next: string;
  /** De fem frågorna: vilka andra förklaringar finns, vad kan ändra beslutet, vem behöver vara med eller veta. */
  otherExplanations?: string;
  canChange?: string;
  whoNeedsToKnow?: string;
  /** Dubbelloopsfrågan: justera arbetssättet, eller ompröva antagandet, regeln eller målet bakom det? */
  doubleLoop?: 'justera' | 'ompröva';
  doubleLoopText?: string;
  testId?: string;
  kind?: 'beslut' | 'aterblick' | 'infor';
  level?: 'verksamheten' | 'ledningen';
  basis?: string;
}

export interface TestPoint { at: ISODate; value: number; note?: string }

export type TestStatus = 'planerat' | 'pagar' | 'klart' | 'beslutat';
export type TestDecision = 'fortsatt' | 'justera' | 'avsluta' | 'infor';

/** Ett litet test med förutsägelse. Förutsägelsen låses när testet startar. */
export interface Test {
  id: string;
  change: string;
  prediction: string;
  measure: string;
  confidenceBefore: number;
  ownerId: string;
  createdBy: string;
  createdAt: ISODate;
  plannedEnd: ISODate;
  startedAt?: ISODate;
  baseline: TestPoint[];
  points: TestPoint[];
  status: TestStatus;
  result?: string;
  predictionHeld?: 'ja' | 'delvis' | 'nej';
  /** Vad som skilde sig från förutsägelsen. */
  surprise?: string;
  /** Om testet bygger på ett annat teams fall. */
  template?: { fromNeedId: string; differs: string; retest: string };
  /** Om testet är en justering av ett tidigare test. */
  previousTestId?: string;
  confidenceAfter?: number;
  decision?: TestDecision;
  decisionText?: string;
  decidedBy?: string;
  decidedAt?: ISODate;
}

export type CapabilityState = 'ovar' | 'med_stod' | 'sjalva';

export type ClosureState = 'pagar' | 'foreslaget' | 'avslutat';

export interface SupportRequest {
  by: string;
  at: ISODate;
  text: string;
  status: 'vantar' | 'beviljad' | 'avslagen';
  reply?: string;
  decidedBy?: string;
}

export interface Assignment {
  goal: string;
  localLeadId: string;
  capabilities: string[];
  alreadyCan: string;
  endDate: ISODate;
  timeFromBusiness: string;
  timeFromSupport: string;
  closure: ClosureState;
  closureProposedBy?: string;
  closureConfirmedBy?: string;
  nextTimeAnswer?: string;
  observations: string[];
  moreSupport?: SupportRequest;
  /** Vilket konkret arbete som ska visa att verksamheten kan göra mer själv. */
  proofWork?: string;
  /** Uppföljning per avtalad förmåga. Inget betyg, bara vad som visar det. */
  capabilityStatus?: Record<string, { state: CapabilityState; evidence?: string; at: ISODate; by: string; ledBy?: string; nextBy?: string }>;
  certificateAt?: ISODate;
  /** Vem i stödteamet som kan hjälpa den huvudansvariga. */
  backupId?: string;
  /** Avslutets tre frågor till chefen. */
  closureAnswers?: { selfLead: string; nextStepBy: string; returnWhen: string };
}

export interface Need {
  id: string;
  title: string;
  status: NeedStatus;
  authorId: string;
  unit: string;
  theme: string;
  createdAt: ISODate;
  submittedAt?: ISODate;
  answers: Record<string, Answer>;
  formulations: Formulation[];
  participants: Participation[];
  sharedWith: string[];
  besked?: Besked;
  /** När behovet avslutades, av vem och varför. */
  closedAt?: ISODate;
  closedBy?: string;
  closedNote?: string;
  /** Tidigare besked, om behovet har väckts igen. */
  beskedHistory?: Besked[];
  /** När behovsägaren väckte behovet igen, och varför. */
  reopenings?: Reopening[];
  /** Portföljbesluten om behovet, äldst först. */
  portfolio?: PortfolioDecision[];
  /** Gruppen av liknande behov som behovet ingår i. */
  groupId?: string;
  /** Behovsägarens uppföljning av stödet: hur nöjd och varför. */
  supportFeedback?: SupportFeedback[];
  /** Kompletteringar från behovsägaren, till exempel svar på mejlet från mottagningen. */
  additions?: { at: ISODate; by: string; text: string; via: 'epost' | 'plattform' }[];
  /** Behovet kom in med e-post. Avsändaren har ännu inget konto, eller har inte loggat in. */
  viaEmail?: EmailIntake;
  commitments: Commitment[];
  handovers: Handover[];
  decisions: DecisionNote[];
  assignment?: Assignment;
  pause?: { condition: string; ownerId: string; until: ISODate };
  nextDecision?: { what: string; byId: string; due: ISODate };
  milestones: { at: ISODate; text: string; observation?: string }[];
  tests?: Test[];
  /** Erkännande mellan kollegor: tack för ett bidrag, direkt i behovet. */
  thanks?: { id: string; fromId: string; toId: string; for: string; at: ISODate }[];
  /** Utmaningar som teamet själv väljer. Inga poäng. */
  challenges?: { id: string; text: string; until: ISODate; chosenBy: string; doneAt?: ISODate }[];
  /** Vägvalet för införandebeslut. Stegen är åtaganden av typen 'infor'. */
  implementation?: { startedAt: ISODate; startedBy: string; testId?: string; decisionId?: string };
  /** Gemensam bedömning mellan inflöde och besked. Flera i stödteamet kan bidra. */
  assessments?: Assessment[];
  /** Omprövning innan ett test bestäms: vad vi sett, annan förklaring och vad som skulle ändra uppfattningen. */
  exploration?: { seen: string; alternative: string; wouldChange: string; by: string; at: ISODate }[];
  /** De fem frågorna före första test, i den ordning teamet besvarade dem. */
  testPrep?: TestPreparation[];
  /** Överlämningens fyra fält. Första posten är den första formuleringen, sista den reviderade. */
  summaries?: (ExplorationSummary & { by: string; at: ISODate })[];
  /** Motexempel från kollegor. */
  counterExamples?: { id: string; by: string; text: string; at: ISODate }[];
  /** Omfattning för införandet. Styr vilka frågor som behöver besvaras. */
  implementationScope?: 'enhet' | 'forvaltning' | 'region';
  /** Uppgifter för publicerade fall. */
  caseInfo?: { origin: 'demo' | 'dokumenterat'; behaviourChange: string; followUp: string; investigate: string; review?: CaseReview; evidence?: CaseEvidence };
  /** Med server: vad personen får se av behovet enligt åtkomstmatrisen, och vilken version som lästes. */
  _access?: 'full' | 'recipient' | 'summary';
  _version?: number;
  /** Diarienummer när behovet skickades in. Ett inskickat behov kan vara allmän handling. */
  registry?: { dnr: string; registeredAt: ISODate; secrecyCheck: boolean; server?: string };
  /** Resultat från verktygen, till exempel en intressentkarta eller fem varför. */
  toolResults?: { id: string; tool: string; title: string; text: string; data: Record<string, unknown>; by: string; at: ISODate }[];
  /** Om behovet formulerades utifrån ett scenario eller en signal i framsynen. */
  origin?: { scenarioId?: string; signalId?: string };
  /** Den som tagit emot ett besked och tagit nästa steg själv. */
  beskedAck?: { by: string; at: ISODate; asCommitment: boolean };
}

export interface AppEvent {
  id: string;
  at: ISODate;
  actorId: string;
  needId: string;
  /** Länk när händelsen inte gäller ett behov, till exempel en kollegafråga. */
  href?: string;
  text: string;
  notify: string[];
  read: string[];
  /** Påminnelser skapas av verktyget och har en nyckel så att samma påminnelse aldrig skickas två gånger. */
  kind?: 'handelse' | 'paminnelse';
  key?: string;
}

/** Granskning innan ett fall märks som dokumenterat och får publiceras som öppna data. */
export interface CaseReview {
  status: 'granskas' | 'verifierat' | 'atervisat';
  requestedBy: string;
  requestedAt: ISODate;
  /** Personer som måste godkänna: den ansvariga chefen och den lokala ledaren. */
  reviewers: string[];
  approvals: { by: string; at: ISODate; facts: boolean; noPersonalData: boolean; openData: boolean; note?: string }[];
  returned?: { by: string; at: ISODate; note: string };
  verifiedAt?: ISODate;
}

export interface DiaryEntry {
  dnr: string;
  needId: string;
  at: ISODate;
  handling: 'Inkommet behov' | 'Besked' | 'Avslut av stödet' | 'Verifierat fall';
  title: string;
  unit: string;
  by: string;
  /** Sant om texten kan innehålla uppgifter som behöver sekretessprövas. */
  secrecyCheck: boolean;
}

export interface Preferences {
  detail: 'kort' | 'utforlig';
  tips: 'manga' | 'fa' | 'av';
  milestones: boolean;
  digest: 'direkt' | 'dagligen' | 'veckovis';
  dismissedTips: string[];
  tipFeedback: Record<string, 'upp' | 'ned'>;
  /** Hur personen helst ser saker: som bild, som text eller låt verktyget välja. */
  representation: 'auto' | 'visuell' | 'text';
  /** Vald startvy. Tom = härleds från personens roller. */
  lens: '' | RoleLens;
  /** Senaste valen per vy, t.ex. lista eller tidslinje. Används för att lära sig vad personen föredrar. */
  viewChoices: Record<string, string[]>;
  /** Slutsatser personen har stängt av. */
  inferenceOff: string[];
  /** Övningar med utspridd repetition (Leitner-lådor). */
  practice: Record<string, { box: number; due: ISODate; answered: number; correct: number }>;
  /** Frivillig träning, en fråga om dagen. Skild från tipsen i arbetet. */
  exercises: boolean;
  /** Om personen syns i Hitta en kollega. Personen väljer själv. */
  findable: boolean;
  /** Inlärning av användningsmönster kräver ett aktivt ja och kan stängas av när som helst. */
  learningConsent: 'ej_tillfragad' | 'ja' | 'nej';
  /** Förslag personen har godkänt. Verktyget ändrar aldrig något i tysthet. */
  inferenceAccepted: string[];
  /** Självskattad erfarenhet per metod. Styr hur mycket stöd som visas. */
  experience: Record<string, 'ny' | 'nagon' | 'van'>;
  /** Teman personen är intresserad av. Styr vilka fall, signaler och utmaningar som visas först. */
  interests: string[];
  language: 'klarsprak' | 'lattlast' | 'engelska';
  /** Medaljer personen redan har sett, som 'id:nivå'. Nya visas med en kort animering. */
  medalsSeen?: string[];
  /** Spelinslag på eller av: milstolpar, lärandemärken, utmaningar och upptäcktskartan. */
  gamification: boolean;
  channel: 'verktyget' | 'epost';
  /** Kurser: klara lektioner och när kursen blev klar. */
  courses?: Record<string, { done: string[]; completedAt?: ISODate }>;
  /** Utkast i verktygen, sparade per verktyg. */
  toolDrafts?: Record<string, Record<string, unknown>>;
  /** Starthandledningen: var personen är, och om den är klar eller avbruten. */
  tour?: { step: number; done?: boolean; dismissed?: boolean };
  /** Sidor där personen har stängt tipsrutan Nästa steg. */
  coachSeen?: string[];
  /** Sparade vyer per lista: namn och filter, sortering och gruppering. */
  savedViews?: Record<string, { name: string; state: { q: string; sel: Record<string, string[]>; sort: string; group: string; view: string } }[]>;
  /** Frånvaro: under perioden tar reserven över det personen håller i. */
  away?: { from: ISODate; to: ISODate; backupId: string };
}

export type RoleLens = 'samordnare' | 'specialist' | 'chef' | 'ledare' | 'medarbetare';

export interface Database {
  version: number;
  people: Person[];
  supportActors: SupportActor[];
  needs: Need[];
  events: AppEvent[];
  preferences: Record<string, Preferences>;
  /** Bevakning av signaler: vem bevakar, vad som skulle få oss att agera och vilket beslut det kan påverka. */
  signalWatches?: Record<string, { ownerId: string; trigger: string; decision: string; at: ISODate }>;
  /** Frågor mellan kollegor via Hitta en kollega. */
  colleagueQuestions?: ColleagueQuestion[];
  obstacles?: Obstacle[];
  externalSignals?: ExternalSignal[];
  /** Bevakning av teman: vem som får en notis när ett nytt behov inom temat kommer in. */
  themeWatches?: Record<string, string[]>;
  /** Diariet: registrerade handlingar med diarienummer. */
  diarium?: DiaryEntry[];
  /** Logg över ändringar: vem gjorde vad och när. Innehållet loggas inte, bara vilka fält som ändrades. */
  audit?: AuditEntry[];
  /** Gallringsregler i månader. */
  gallring?: Gallring;
  /** Registreringar som en administratör granskar. */
  registrations?: Registration[];
  needGroups?: NeedGroup[];
  portfolioReviews?: PortfolioReview[];
  signupPolicy?: SignupPolicy;
  /** Utmaningsfrågor från ledningen. */
  challenges?: ChallengeQuestion[];
  scenarios?: Scenario[];
  /** Redaktörens ändringar av metodkort, tips och stödkatalog. */
  contentEdits?: ContentEdit[];
}

export type CriterionVerdict = 'starkt' | 'klarlaggas' | 'svagt';
export interface Assessment {
  id: string; by: string; at: ISODate;
  criteria: Record<string, { verdict: CriterionVerdict; note: string }>;
  known: string; uncertain: string; nextDecision: string; capability: string;
  proposal: 'coachning' | 'vagvisning' | 'paus' | 'inget_stod' | 'utforskning' | 'overlamning' | 'vagledning' | 'strategiskt';
}

/** Ett hinder som en ansvarig funktion behöver lösa. Kopplat till flera behov. */
export interface Obstacle {
  id: string; description: string; owningFunction: string; level: 'forvaltning' | 'regionledning';
  status: 'nytt' | 'agt' | 'pagar' | 'lost'; needIds: string[]; createdBy: string; at: ISODate;
  ownerId?: string; decision?: { text: string; at: ISODate; by: string };
  /** Förvaltningen som beslutar när nivån är förvaltning. Räknas fram ur behoven om den saknas. */
  forvaltningId?: string;
  /** Namngiven person med mandat. Annars direktören på rätt nivå. */
  deciderId?: string;
  /** Begäran om komplettering och när frågan skickats till den som beslutar. */
  requests?: { at: ISODate; by: string; kind: 'komplettering' | 'skickad'; text: string }[];
}

/** En observation utifrån, till exempel från en Idékraft-ambassadör. Signalkortet. */
export interface ExternalSignal {
  id: string; by: string; at: ISODate; seen: string; source: string; decision: string; trigger: string;
  linkedNeedId?: string; linkedQuestion?: string; supporters: string[];
  /** Vilka som kan beröras. */
  affected?: string;
  /** Vad som är osäkert i tolkningen. */
  uncertain?: string;
  /** Återkoppling från ledningen eller stödteamet om vad signalen ledde till. */
  feedback?: { at: ISODate; by: string; text: string }[];
  /** Vad som skulle tala emot tolkningen. */
  against?: string;
  /** Utmaningsfrågan från ledningen som signalen kan belysa. */
  challengeId?: string;
}

/** En fråga från ledningen som framsynen ska hjälpa till att besvara. */
export interface ChallengeQuestion {
  id: string; by: string; at: ISODate;
  question: string;
  /** Varför frågan är viktig och vilket beslut den förbereder. */
  why: string;
  /** Tidshorisont, till exempel 1–3 år. */
  horizon: string;
  status: 'oppen' | 'stangd';
  /** Vad ledningen gjorde med det som kom fram, när frågan stängs. */
  outcome?: string;
}

/** Ett scenario: pröva flera möjliga framtider innan ni formulerar ett behov. */
export interface Scenario {
  id: string; by: string; at: ISODate;
  title: string;
  challengeId?: string;
  signalIds: string[];
  /** Anta att … */
  premise: string;
  /** Två eller fler varianter att pröva mot varandra. */
  variants: { name: string; text: string }[];
  /** Vilka grupper som förlorar eller vinner något. */
  affected: string;
  /** En möjlig följd som kan bli ett behov. */
  consequence: string;
  /** Vad ni gör nu. */
  next?: { type: 'bevaka' | 'testa' | 'lyft'; text: string; ownerId: string; at: ISODate };
  /** Behovet som formulerades utifrån scenariot. */
  needId?: string;
  /** Kollegor som tolkat scenariot med sin verksamhet. */
  comments: { id: string; by: string; at: ISODate; text: string }[];
}

/** En ändring av metodkort, tips eller stödkatalog som en redaktör har gjort. Koden ändras inte. */
export interface ContentEdit {
  /** 'method:<id>' eller 'support:<id>'. */
  id: string;
  kind: 'method' | 'support';
  targetId: string;
  fields: Record<string, string | string[] | number>;
  hidden?: boolean;
  /** Nytt innehåll som inte finns i grundutbudet. */
  isNew?: boolean;
  by: string;
  at: ISODate;
  history: { by: string; at: ISODate; falt: string[] }[];
}

export interface ColleagueQuestion { id: string; fromId: string; toId: string; about: string; text: string; at: ISODate; answer?: string; answeredAt?: ISODate }

export interface AuditEntry {
  id: string;
  at: ISODate;
  actor: string;
  tabell: string;
  rad: string;
  handling: 'skapad' | 'andrad' | 'borttagen' | 'gallrad' | 'roll' | 'konto_borttaget' | 'export' | 'utlamnad';
  falt: string[];
  beskrivning: string;
}

export interface Gallring { utkastManader: number; notiserManader: number; loggManader: number }

export type ReopenReason = 'nya_omstandigheter' | 'stodet_rackte_inte' | 'problemet_kom_tillbaka';
export interface Reopening { at: ISODate; by: string; reason: ReopenReason; text: string }

export interface SupportFeedback {
  at: ISODate; by: string;
  /** 1–5: hur väl stödet hjälpte. */
  rating: number;
  /** Fick ni det ni behövde? */
  got: 'ja' | 'delvis' | 'nej';
  why: string;
  better?: string;
  /** Vilket besked och vilken stödform uppföljningen gäller. */
  beskedType?: BeskedType;
}

export interface EmailIntake {
  from: string; receivedAt: ISODate; subject: string; body: string;
  /** Hur mejlet gjordes om till behovets form: av plattformens AI-stöd eller av dess regler. */
  convertedBy: 'server' | 'regler';
  /** Svaret som skickades till avsändaren. */
  reply: string;
  /** Mottagningen har läst och godkänt tolkningen. */
  reviewedBy?: string;
}

/** Det ett verifierat fall måste visa: utgångsläge, mätperiod, resultat, beslut och vem som följer upp. Också försök som avslutades. */
export interface CaseEvidence {
  baseline: string;
  period: string;
  result: string;
  decision: string;
  outcome: 'infort' | 'justerat' | 'avslutat_forsok';
  followUpBy: string;
  followUpAt: ISODate;
  /** Höll förändringen vid uppföljningen? Fylls i efteråt. */
  held?: 'ja' | 'delvis' | 'nej';
}
