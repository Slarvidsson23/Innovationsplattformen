import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { applyEmailReply, cleanBody, demoEmailOf, emailReply, replyTarget, type ConvertedEmail } from '../domain/emailIntake';
import { REOPEN_LABEL, addFeedback, closeNeed, reopenNeed } from '../domain/followup';
import type { Approval, SignupPolicy, ReopenReason, AppEvent, BeskedType, Commitment, Database, DecisionNote, Gallring, Need, OwnerChoice, Person, Preferences } from '../domain/types';
import { applyHandoverAction, createHandover, type HandoverAction } from '../domain/handover';
import { confirmClosure, decideMoreSupport, proposeClosure, requestMoreSupport } from '../domain/closure';
import { beskedDef } from '../domain/besked';
import { coordinatorId, ownerId, roleOf, withWorkers } from '../domain/access';
import { DomainError, addDays, formatDate, todayISO, uid } from '../domain/util';
import { beskedDue } from '../domain/actions';
import { LocalRepository, type Repository } from './repository';
import { chooseChallenge, completeChallenge, milestonesOf, thank } from '../domain/engagement';
import { ackBesked, addPoint, afterClosure, createTest, decideTest, finishTest, implementationBlockers, setCapability, startImplementation, startTest } from '../domain/stage2';
import type { Assessment, CapabilityState, CaseEvidence, Obstacle, TestDecision, TestPoint } from '../domain/types';
import { addAssessment, canDecideObstacle, createObstacle, obstacleDecider, obstacleForvaltning } from '../domain/coordination';
import { DEFAULT_PREFS } from './seed';
import { isLedning, withOrg, type OrgChoice } from '../domain/org';
import { suggestTheme } from '../domain/ai';
import { diaryHooks } from '../domain/diarium';
import { approveCase, requestReview, returnCase, setEvidence } from '../domain/verification';
import { dueReminders, toEvents } from '../domain/reminders';
import { createGroup, removeFromGroup, saveReview, type DecisionInput } from '../domain/portfolio';
import { decideRegistration, deleteAccount, disclosureEntry, exportMyData, gallra, setRolesLocal, withAudit } from '../domain/audit';
import type { ContentEdit, ExplorationSummary, PrepQuestionId } from '../domain/types';
import { addPreparation, addSummary, latestSummary } from '../domain/exploration';
import { addReminder, claimNeed, escalationTarget, type FollowItem } from '../domain/queue';
import { createChallenge, createScenario, validateSignal } from '../domain/foresight';
import { resetEdit, saveEdit, setHidden } from '../domain/content';
import { setMethodEdits } from '../content/methods';

interface Toast { id: number; text: string; kind: 'ok' | 'fel' }

interface Store {
  /** Lokal demonstration eller delad data på en server. */
  mode: 'lokal' | 'server';
  logout: () => void;
  /** Server: hämta på nytt, till exempel när kontot väntar på godkännande. */
  recheck: () => Promise<void>;
  db: Database;
  me: Person | null;
  prefs: Preferences;
  deviceDrafts: Need[];
  toasts: Toast[];
  person: (id?: string) => Person | undefined;
  need: (id: string) => Need | undefined;
  login: (personId: string | null) => void;
  saveDraft: (draft: Need) => void;
  deleteDraft: (id: string) => void;
  shareDraft: (needId: string, personId: string) => void;
  submitNeed: (draft: Need) => Need | undefined;
  giveBesked: (needId: string, type: BeskedType, reason: string, nextStep: string, iTakeNextStep?: boolean, pause?: { ownerId: string; condition: string; until: string }) => void;
  sendHandover: (needId: string, toId: string, question: string, wantedAnswer: string, due: string, withSummary?: boolean, extra?: { affects?: string; basis?: string }) => void;
  /** De fem frågorna före första test. */
  prepareTest: (needId: string, answers: Partial<Record<PrepQuestionId, string>>, deciderId: string) => void;
  /** Överlämningens fyra fält. */
  summarize: (needId: string, s: ExplorationSummary) => void;
  /** Påminn om en fråga eller ett åtagande, eller lyft det till någon som kan besluta. */
  remind: (item: FollowItem, escalate?: boolean) => void;
  /** Påminner flera på en gång, med ett enda besked. */
  remindMany: (items: FollowItem[]) => void;
  /** Ta ett behov i inflödet, eller fördela det till en kollega i stödteamet. */
  claimNeed: (needId: string, coordId: string) => void;
  /** Frånvaro: reserven tar över det personen håller i under perioden. Null tar bort frånvaron. */
  setAway: (away: { from: string; to: string; backupId: string } | null) => void;
  /** Fördela flera nya behov på en gång. */
  claimMany: (needIds: string[], coordId: string) => void;
  challengeQuestion: (a: { type: 'skapa'; question: string; why: string; horizon: string } | { type: 'stang'; id: string; outcome: string }) => boolean;
  scenario: (a: { type: 'skapa'; title: string; premise: string; variants: { name: string; text: string }[]; affected: string; consequence: string; challengeId?: string; signalIds?: string[] } | { type: 'kommentar'; id: string; text: string } | { type: 'nasta'; id: string; next: 'bevaka' | 'testa' | 'lyft'; text: string }) => boolean;
  editContent: (a: { type: 'spara'; kind: ContentEdit['kind']; targetId: string; values: Record<string, string | string[] | number>; isNew?: boolean } | { type: 'dolj'; kind: ContentEdit['kind']; targetId: string; hidden: boolean } | { type: 'aterstall'; id: string }) => boolean;
  /** Den diarieförda delen av ett behov, för den som prövar ett utlämnande. */
  fetchRecord: (needId: string) => Promise<Need | undefined>;
  /** Sparar ett verktygsresultat i ett behov. */
  saveToolResult: (needId: string, r: { tool: string; title: string; text: string; data: Record<string, unknown> }) => void;
  /** Loggar att ett behovskort lämnats ut som allmän handling. */
  logDisclosure: (needId: string, note: string) => void;
  handoverAction: (needId: string, handoverId: string, action: HandoverAction) => void;
  ownerChoose: (needId: string, handoverId: string, choice: Omit<OwnerChoice, 'at'>) => void;
  proposeCommitment: (needId: string, c: { what: string; proposedOwnerId?: string; due?: string; prepares?: string; detail?: string }) => void;
  commitmentAction: (needId: string, cid: string, action: 'bekrafta' | 'pagar' | 'klart' | 'avbrutet' | 'datum' | 'foresla', value?: string) => void;
  askColleague: (toId: string, about: string, text: string) => void;
  thank: (needId: string, toId: string, forWhat: string) => void;
  assess: (needId: string, a: Omit<Assessment, 'id' | 'by' | 'at'>) => void;
  setBackup: (needId: string, personId: string) => void;
  explore: (needId: string, a: { type: 'omprova'; seen: string; alternative: string; wouldChange: string } | { type: 'motexempel'; text: string } | { type: 'be_om_motexempel' }) => void;
  obstacle: (a: { type: 'skapa'; description: string; owningFunction: string; level: Obstacle['level']; needIds: string[] } | { type: 'koppla'; id: string; needId: string } | { type: 'status'; id: string; status: Obstacle['status']; ownerId?: string } | { type: 'besluta'; id: string; text: string } | { type: 'komplettering'; id: string; text: string } | { type: 'skicka'; id: string; text: string }) => void;
  externalSignal: (a: { type: 'skapa'; seen: string; source: string; decision: string; trigger: string; linkedNeedId?: string; linkedQuestion?: string; affected?: string; uncertain?: string; against?: string; challengeId?: string } | { type: 'stod'; id: string } | { type: 'aterkoppla'; id: string; text: string }) => boolean | void;
  watchTheme: (theme: string, on: boolean) => void;
  challenge: (needId: string, a: { type: 'valj'; text: string } | { type: 'klar'; id: string }) => void;
  answerColleague: (qid: string, answer: string) => void;
  addDecision: (needId: string, note: Omit<DecisionNote, 'id' | 'at' | 'by'>, newFormulation?: string) => void;
  registerOwnTest: (needId: string, observation: string) => void;
  closure: (needId: string, action: 'foresla' | 'bekrafta' | 'mer_stod' | 'bevilja' | 'avsla', text?: string, date?: string, answers?: { selfLead: string; nextStepBy: string; returnWhen: string }) => void;
  /** Ett behov som kom in med e-post, redan omgjort till behovets form. Returnerar behovet och svaret till avsändaren. */
  receiveEmail: (mail: { from: string; subject: string; body: string }, conv: ConvertedEmail, convertedBy: 'server' | 'regler') => { need: Need; reply: string } | null;
  /** Ett svar på ett mejl från plattformen: ett besked på en fråga, eller en komplettering av ett behov. */
  emailReplyIn: (mail: { from: string; subject: string; body: string }) => string | null;
  /** Mottagningen har granskat hur mejlet tolkades. */
  reviewEmail: (needId: string) => void;
  /** Efter stödet: avsluta, följa upp och väcka igen. */
  afterSupport: (needId: string, a: { type: 'avsluta'; note: string } | { type: 'nojd'; rating: number; got: 'ja' | 'delvis' | 'nej'; why: string; better?: string } | { type: 'vack'; reason: ReopenReason; text: string }) => void;
  /** Läsmarkerar notiser: alla, eller bara de angivna. */
  markRead: (ids?: string[]) => void;
  testAction: (needId: string, a: TestAct) => void;
  implementation: (needId: string, a: { type: 'starta'; scope?: 'enhet' | 'forvaltning' | 'region' } | { type: 'besluta'; text: string; level: 'verksamheten' | 'ledningen'; basis: string }) => void;
  capability: (needId: string, cap: string, state: CapabilityState, evidence: string, ledBy?: string, nextBy?: string) => void;
  ackBesked: (needId: string, asCommitment: boolean) => void;
  watchSignal: (signalId: string, w: { trigger: string; decision: string } | null) => void;
  setPrefs: (p: Partial<Preferences>) => void;
  setRoles: (personId: string, roles: { isCoordinator: boolean; isAdmin: boolean; isEditor?: boolean }) => void;
  setGallring: (g: Gallring) => void;
  setApproval: (id: string, approval: Approval, note?: string) => void;
  linkNeeds: (needIds: string[], title: string, reason: string) => boolean;
  unlinkNeed: (groupId: string, needId: string) => void;
  savePortfolioReview: (decisions: DecisionInput[], note: string) => boolean;
  setSignupPolicy: (p: SignupPolicy) => void;
  runGallring: () => Promise<void>;
  exportMyData: () => Promise<unknown>;
  deleteMyAccount: () => Promise<void>;
  caseReview: (needId: string, a: { type: 'underlag'; evidence: CaseEvidence } | { type: 'begar' } | { type: 'godkann'; facts: boolean; noPersonalData: boolean; openData: boolean; note?: string } | { type: 'atervisa'; note: string }) => void;
  /** Ändrar förvaltning, enhet, nivå och stödroll i den egna profilen. */
  setOrg: (c: OrgChoice) => void;
  resetDemo: () => void;
  toast: (text: string, kind?: 'ok' | 'fel') => void;
  dismissToast: (id: number) => void;
  /** De senaste meddelandena, så att den som missade ett meddelande kan läsa det igen. */
  toastHistory: (Toast & { at: string })[];
  /** Anmäl en brist i tillgängligheten. Går till administratörerna. */
  reportAccessibility: (text: string, page: string) => boolean;
}

export type TestAct =
  | { type: 'skapa'; change: string; prediction: string; measure: string; confidenceBefore: number; plannedEnd: string; baseline?: TestPoint[]; template?: { fromNeedId: string; differs: string; retest: string }; previousTestId?: string }
  | { type: 'starta'; testId: string }
  | { type: 'punkt'; testId: string; point: TestPoint; phase: 'baseline' | 'test' }
  | { type: 'avsluta'; testId: string; result: string; predictionHeld?: 'ja' | 'delvis' | 'nej'; confidenceAfter: number; surprise?: string }
  | { type: 'besluta'; testId: string; decision: TestDecision; text: string };

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children, repository }: { children: ReactNode; repository?: Repository }) {
  const repo = useRef<Repository>(repository ?? new LocalRepository()).current;
  const [db, setDb] = useState<Database>(() => repo.load());
  const [meId, setMeId] = useState<string | null>(() => repo.loadSession());
  const meIdRef = useRef(meId); meIdRef.current = meId;
  const [deviceDrafts, setDeviceDrafts] = useState<Need[]>(() => repo.loadDeviceDrafts());
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [history, setHistory] = useState<(Toast & { at: string })[]>([]);

  const toast = useCallback((text: string, kind: 'ok' | 'fel' = 'ok') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, kind }]);
    // Felmeddelanden står kvar längre. Alla kan stängas, och de finns kvar under Senaste meddelanden.
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === 'fel' ? 15000 : 7000);
    setHistory((h) => [{ id, text, kind, at: new Date().toISOString() }, ...h].slice(0, 20));
  }, []);
  const dismissToast = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  // Påminnelser i demonstrationen. Med server skapas de av en schemalagd funktion i stället.
  useEffect(() => {
    if (repo.kind !== 'lokal') return;
    const due = dueReminders(db);
    if (due.length) setDb((prev) => { const next = { ...prev, events: [...prev.events, ...toEvents(dueReminders(prev))] }; repo.save(next, prev); return next; });
  }, [repo]); // eslint-disable-line react-hooks/exhaustive-deps
  // Server: ta emot ändringar som andra har gjort, och visa fel från servern.
  useEffect(() => repo.subscribe?.((remote) => setDb(remote)), [repo]);
  useEffect(() => {
    const onErr = (e: Event) => toast((e as CustomEvent<string>).detail, 'fel');
    window.addEventListener('innov-fel', onErr);
    return () => window.removeEventListener('innov-fel', onErr);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Med server loggar databasen ändringarna. I demonstrationen görs det här.
  const audited = (prev: Database, next: Database) => (repo.kind === 'lokal' ? withAudit(prev, next, meIdRef.current ?? 'system') : next);
  const commit = useCallback((next0: Database) => { setDb((prev) => { const next = audited(prev, next0); repo.save(next, prev); return next; }); }, [repo]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Kör en ändring på ett behov. Domänfel visas som begripliga meddelanden. */
  const mutateNeed = useCallback(
    (needId: string, fn: (n: Need) => { need: Need; event?: Omit<AppEvent, 'id' | 'at' | 'read' | 'needId' | 'actorId'>; ok?: string }) => {
      setDb((cur) => {
        const n = cur.needs.find((x) => x.id === needId);
        if (!n) return cur;
        try {
          const res0 = fn(n);
          // Diariet: inskick, besked, avslut och verifierade fall registreras som handlingar.
          const reg = diaryHooks(cur, n, res0.need, meId ?? 'okand');
          const res = { ...res0, need: withWorkers(reg.need) };
          const events = res.event
            ? [...cur.events, { id: uid('h'), at: new Date().toISOString(), actorId: meId ?? 'okand', needId, read: [], ...res.event }]
            : cur.events;
          const next = audited(cur, { ...reg.db, needs: cur.needs.map((x) => (x.id === needId ? res.need : x)), events });
          repo.save(next, cur);
          if (res.ok) window.setTimeout(() => toast(res.ok!), 0);
          // Små vinster: en ny milstolpe visas för den som har spelinslag på.
          const before = new Set(milestonesOf(n).map((m) => m.text));
          const fresh = milestonesOf(res.need).filter((m) => !before.has(m.text));
          const wants = meId ? (cur.preferences[meId]?.gamification ?? true) : false;
          if (fresh.length && wants) window.setTimeout(() => toast(`Milstolpe: ${fresh.map((m) => m.text).join(', ')}`), 50);
          return next;
        } catch (e) {
          const msg = e instanceof DomainError ? e.message : 'Något gick fel. Försök igen.';
          window.setTimeout(() => toast(msg, 'fel'), 0);
          return cur;
        }
      });
    },
    [meId, repo, toast],
  );

  // Redaktörens ändringar av metodkorten läggs ovanpå grundinnehållet innan sidorna ritas.
  useMemo(() => setMethodEdits(db.contentEdits), [db.contentEdits]);

  const store = useMemo<Store>(() => {
    const me = db.people.find((p) => p.id === meId) ?? null;
    const person = (id?: string) => db.people.find((p) => p.id === id);
    const name = (id?: string) => person(id)?.name ?? 'okänd';
    const require = () => { if (!me) throw new DomainError('Logga in för att göra det här.'); return me; };

    return {
      db, me, deviceDrafts, toasts, toast, dismissToast, toastHistory: history,
      reportAccessibility: (text, page) => {
        if (!me) { toast('Logga in för att anmäla, eller kontakta regionen på det sätt som anges på sidan.', 'fel'); return false; }
        if (text.trim().length < 10) { toast('Beskriv vad som inte fungerade, med några ord.', 'fel'); return false; }
        const admins = db.people.filter((p) => p.isAdmin).map((p) => p.id);
        commit({ ...db, events: [...db.events, { id: uid('h'), at: new Date().toISOString(), actorId: me.id, needId: '', href: '/tillganglighet', text: `Brist i tillgängligheten anmäld av ${me.name} (${page}): ${text.trim()}`, notify: admins, read: [] }] });
        toast('Tack. Anmälan har gått till förvaltarna av verktyget, som återkommer till dig.');
        return true;
      },
      prefs: { ...DEFAULT_PREFS, ...(meId ? db.preferences[meId] : {}) },
      person,
      need: (id) => db.needs.find((n) => n.id === id) ?? deviceDrafts.find((n) => n.id === id),

      mode: repo.kind,
      recheck: async () => { await repo.refresh?.(); },
      logout: () => { void import('./supabase').then(({ getSupabase }) => getSupabase()).then((sb) => sb?.auth.signOut()); },
      login: (personId) => {
        if (repo.kind === 'server') return; setMeId(personId); repo.saveSession(personId); setToasts([]); },

      saveDraft: (draft) => {
        if (!me) {
          const next = [...deviceDrafts.filter((d) => d.id !== draft.id), { ...draft, authorId: 'enhet' }];
          setDeviceDrafts(next); repo.saveDeviceDrafts(next);
          return;
        }
        const exists = db.needs.some((n) => n.id === draft.id);
        commit({ ...db, needs: exists ? db.needs.map((n) => (n.id === draft.id ? { ...draft, authorId: me.id } : n)) : [...db.needs, { ...draft, authorId: me.id }] });
        if (deviceDrafts.some((d) => d.id === draft.id)) {
          const next = deviceDrafts.filter((d) => d.id !== draft.id);
          setDeviceDrafts(next); repo.saveDeviceDrafts(next);
        }
      },

      deleteDraft: (id) => {
        const nextDev = deviceDrafts.filter((d) => d.id !== id);
        setDeviceDrafts(nextDev); repo.saveDeviceDrafts(nextDev);
        commit({ ...db, needs: db.needs.filter((n) => !(n.id === id && n.status === 'utkast')) });
      },

      shareDraft: (needId, personId) =>
        mutateNeed(needId, (n) => ({
          need: { ...n, sharedWith: Array.from(new Set([...n.sharedWith, personId])) },
          event: { text: `${me?.name ?? 'En kollega'} delade utkastet ”${n.title}” med dig. Det är inte skickat till stödet.`, notify: [personId] },
          ok: `Delat med ${name(personId)}. Utkastet är inte skickat till stödet.`,
        })),

      submitNeed: (draft) => {
        const m = require();
        const coords = db.people.filter((p) => p.isCoordinator).map((p) => p.id);
        const updated: Need = {
          ...draft, authorId: m.id, status: 'inskickat', submittedAt: new Date().toISOString(),
          unit: draft.unit || m.unit, theme: draft.theme || suggestTheme(draft).find((x) => x.sure)?.theme || 'Övrigt',
          formulations: draft.formulations.length ? draft.formulations : [{ text: draft.title, at: new Date().toISOString(), by: m.id }],
          participants: draft.participants.length ? draft.participants : [{ personId: m.id, role: 'helhetsagare' }],
        };
        const watchers = (db.themeWatches?.[draft.theme] ?? []).filter((x) => !coords.includes(x) && x !== m.id);
        const ev: AppEvent = { id: uid('h'), at: new Date().toISOString(), actorId: m.id, needId: draft.id, text: `Nytt behov i inflödet: ”${draft.title}”`, notify: coords, read: [] };
        // Den som bevakar ett tema får veta att något kommit in, men inte vad, eftersom hen inte deltar i behovet.
        const watchEv: AppEvent[] = watchers.length ? [{ id: uid('h'), at: ev.at, actorId: m.id, needId: '', href: '/oversikt/landskap', text: `Ett nytt behov inom ${draft.theme.toLowerCase()} har kommit in.`, notify: watchers, read: [] }] : [];
        const exists = db.needs.some((x) => x.id === draft.id);
        const reg = diaryHooks(db, db.needs.find((x) => x.id === draft.id), updated, m.id);
        // Ett behov som formulerats utifrån ett scenario kopplas tillbaka till scenariot.
        const scenarios = updated.origin?.scenarioId ? (db.scenarios ?? []).map((x) => (x.id === updated.origin!.scenarioId ? { ...x, needId: updated.id } : x)) : db.scenarios;
        commit({ ...reg.db, scenarios, needs: exists ? db.needs.map((x) => (x.id === draft.id ? reg.need : x)) : [...db.needs, reg.need], events: [...db.events, ev, ...watchEv] });
        if (deviceDrafts.some((d) => d.id === draft.id)) {
          const next = deviceDrafts.filter((d) => d.id !== draft.id);
          setDeviceDrafts(next); repo.saveDeviceDrafts(next);
        }
        return reg.need;
      },

      giveBesked: (needId, type, reason, nextStep, iTakeNextStep, pause) =>
        mutateNeed(needId, (n) => {
          const m = require();
          if (!m.isCoordinator) throw new DomainError('Bara mottagningen kan lämna besked.');
          if (!reason.trim()) throw new DomainError('Ett besked behöver ett skäl.');
          const def = beskedDef(type);
          const participants = def.needsCoordinator && !coordinatorId(n)
            ? [...n.participants, { personId: m.id, role: 'samordnare' as const }]
            : n.participants;
          const status: Need['status'] = type === 'paus' ? 'pausad' : def.needsCoordinator ? 'pagar' : 'besked';
          const assignment = type === 'coachning' && !n.assignment
            ? { goal: nextStep, localLeadId: ownerId(n) ?? n.authorId, capabilities: [], alreadyCan: '', endDate: new Date(Date.now() + 60 * 86400000).toISOString().slice(0, 10), timeFromBusiness: '', timeFromSupport: '', closure: 'pagar' as const, observations: [] }
            : n.assignment;
          if (!nextStep.trim()) throw new DomainError('Ett besked behöver ett nästa steg.');
          if (type === 'paus' && (!pause?.ownerId || (!pause.condition.trim() && !pause.until))) throw new DomainError('En paus behöver en namngiven ägare och ett villkor eller datum för när frågan tas upp igen.');
          const own = iTakeNextStep ? [{ id: uid('c'), what: nextStep.trim(), ownerId: m.id, status: 'bekraftat' as const, due: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10), kind: 'moment' as const }] : [];
          return {
            need: { ...n, status, participants, assignment, commitments: [...n.commitments, ...own], pause: type === 'paus' && pause ? { ownerId: pause.ownerId, condition: pause.condition.trim(), until: pause.until } : n.pause, besked: { type, reason: reason.trim(), nextStep: nextStep.trim(), givenBy: m.id, at: new Date().toISOString(), nextStepOwnerId: type === 'paus' && pause ? pause.ownerId : iTakeNextStep ? m.id : undefined } },
            event: { text: `Besked på ”${n.title}”: ${def.label}. ${def.needsCoordinator ? `${m.name} håller ihop stödet.` : ''}`, notify: [ownerId(n) ?? n.authorId] },
            ok: `Beskedet ${def.label.toLowerCase()} är lämnat.`,
          };
        }),

      sendHandover: (needId, toId, question, wantedAnswer, due, withSummary, extra) =>
        mutateNeed(needId, (n) => {
          const m = require();
          if (coordinatorId(n) !== m.id) throw new DomainError('Bara samordnaren kan lämna över en fråga.');
          const h0 = createHandover({ fromId: m.id, toId, question, wantedAnswer, due });
          const ctx = withSummary ? latestSummary(n) : undefined;
          const h = { ...h0, ...(ctx ? { context: ctx } : {}), ...(extra?.affects?.trim() ? { affects: extra.affects.trim() } : {}), ...(extra?.basis?.trim() ? { basis: extra.basis.trim() } : {}) };
          return {
            need: { ...n, handovers: [...n.handovers, h] },
            event: { text: `${m.name} lämnar över en fråga till dig: ”${h.question}”. Svar önskas senast ${due}. Öppna länken för att bekräfta, svara eller säga inte nu, direkt.`, notify: [toId], href: `/behov/${needId}?till=mottagare&mal=ov-${h.id}` },
            ok: `Överlämnad till ${name(toId)}. Den visas som ”väntar på besked” tills ${name(toId)} bekräftat.`,
          };
        }),

      handoverAction: (needId, handoverId, action) =>
        mutateNeed(needId, (n) => {
          const m = require();
          const h = n.handovers.find((x) => x.id === handoverId);
          if (!h) throw new DomainError('Överlämningen finns inte.');
          const next = applyHandoverAction(h, action, m.id);
          const owner = ownerId(n) ?? n.authorId;
          const notify: Record<HandoverAction['type'], { to: string[]; text: string; ok: string }> = {
            bekrafta: { to: [h.fromId, owner], text: `${m.name} tar ansvar för att svara på ”${h.question}” senast ${next.confirmedDue}.`, ok: 'Du ansvarar nu för att svara på frågan.' },
            lamna_till_kollega: { to: [next.toId, h.fromId], text: `”${h.question}” har lämnats till ${name(next.toId)}, som behöver bekräfta.`, ok: `Lämnad till ${name(next.toId)}.` },
            inte_nu: { to: [h.fromId], text: `${m.name} svarar inte nu på ”${h.question}”. Frågan kan prövas igen tidigast ${next.notNowUntil}.`, ok: `Ditt besked är lämnat. ${name(h.fromId)} lämnar det vidare.` },
            inte_vi: { to: [h.fromId], text: `${m.name} svarar inte vi på ”${h.question}” och föreslår: ${next.suggestion}`, ok: `Ditt besked är lämnat. ${name(h.fromId)} lämnar det vidare.` },
            lamna_tillbaka: { to: [owner, h.toId], text: `Besked om ”${h.question}”: ${next.returnText} Välj hur ni går vidare.`, ok: 'Frågan är tillbakalämnad med besked. Din del är klar när den ansvariga chefen valt väg.' },
            besvara: { to: [owner, h.fromId], text: `${m.name} har besvarat ”${h.question}”.`, ok: `Ditt besked är skickat till ${name(owner)}.` },
            komplettera: { to: [owner], text: `${m.name} har skickat en komplettering om ”${h.question}”.`, ok: `Kompletteringen är skickad till ${name(owner)}.` },
          };
          const info = notify[action.type];
          return { need: { ...n, handovers: n.handovers.map((x) => (x.id === h.id ? next : x)) }, event: { text: info.text, notify: info.to.filter((x) => x !== m.id) }, ok: info.ok };
        }),

      ownerChoose: (needId, handoverId, choice) =>
        mutateNeed(needId, (n) => {
          const m = require();
          if (roleOf(n, m.id) !== 'helhetsagare') throw new DomainError('Bara den ansvariga chefen väljer väg.');
          const h = n.handovers.find((x) => x.id === handoverId);
          if (!h || h.status !== 'tillbakalamnad') throw new DomainError('Det finns inget besked att välja väg för.');
          if (!choice.wait && !choice.otherWay && !choice.escalate) throw new DomainError('Välj minst en väg.');
          const added: Commitment[] = [];
          if (choice.otherWay) added.push({ id: uid('c'), what: choice.otherWay.what, proposedOwnerId: choice.otherWay.proposedOwnerId, status: 'foreslaget', due: choice.otherWay.due });
          if (choice.wait) added.push({ id: uid('c'), what: `Ta ställning till ”${h.question}” igen`, ownerId: m.id, status: 'bekraftat', due: choice.wait.until });
          if (choice.escalate) added.push({ id: uid('c'), what: `Förbered en fråga till förvaltningsledningen om prioriteringen av ”${h.question}”`, ownerId: m.id, status: 'bekraftat', due: todayISO() });
          const notifyIds = [choice.otherWay?.proposedOwnerId, h.fromId].filter(Boolean) as string[];
          return {
            need: { ...n, commitments: [...n.commitments, ...added], handovers: n.handovers.map((x) => (x.id === h.id ? { ...x, ownerChoice: { ...choice, at: new Date().toISOString() } } : x)) },
            event: { text: `${m.name} har valt väg efter beskedet om ”${h.question}”.${choice.otherWay ? ` ${name(choice.otherWay.proposedOwnerId)} föreslås för: ${choice.otherWay.what}.` : ''}`, notify: notifyIds },
            ok: 'Ditt val är sparat. Föreslagna steg visas som föreslagna tills någon bekräftat.',
          };
        }),

      proposeCommitment: (needId, c) =>
        mutateNeed(needId, (n) => {
          const m = require();
          if (!roleOf(n, m.id)) throw new DomainError('Du deltar inte i behovet.');
          if (!c.what.trim()) throw new DomainError('Beskriv åtagandet.');
          const selfOwned = c.proposedOwnerId === m.id;
          const item: Commitment = { id: uid('c'), what: c.what.trim(), due: c.due, prepares: c.prepares?.trim() || undefined, detail: c.detail?.trim() || undefined, status: selfOwned ? 'bekraftat' : 'foreslaget', ownerId: selfOwned ? m.id : undefined, proposedOwnerId: selfOwned ? undefined : c.proposedOwnerId };
          return {
            need: { ...n, commitments: [...n.commitments, item] },
            event: c.proposedOwnerId && !selfOwned ? { text: `${m.name} föreslår att du tar: ”${item.what}”.`, notify: [c.proposedOwnerId] } : undefined,
            ok: selfOwned ? 'Åtagandet är ditt.' : c.proposedOwnerId ? `Föreslaget till ${name(c.proposedOwnerId)}. Det blir hens först när hen bekräftar.` : 'Åtagandet saknar ägare och visas bland frågor som behöver besked.',
          };
        }),

      commitmentAction: (needId, cid, action, value) =>
        mutateNeed(needId, (n) => {
          const m = require();
          const c = n.commitments.find((x) => x.id === cid);
          if (!c) throw new DomainError('Åtagandet finns inte.');
          let next = { ...c };
          let milestone: Need['milestones'][number] | undefined;
          if (action === 'bekrafta') {
            if (c.proposedOwnerId !== m.id && !(c.proposedOwnerId === undefined && !c.ownerId)) throw new DomainError('Bara den föreslagna personen kan bekräfta.');
            next = { ...c, ownerId: m.id, proposedOwnerId: undefined, status: 'bekraftat' };
            if (roleOf(n, m.id) === 'lokal' && n.assignment) milestone = { at: new Date().toISOString(), text: 'Verksamheten tar över nästa moment' };
          } else if (action === 'foresla') {
            if (!roleOf(n, m.id)) throw new DomainError('Du deltar inte i behovet.');
            if (c.ownerId) throw new DomainError('Åtagandet har redan en ägare.');
            if (!value) throw new DomainError('Välj vem du föreslår.');
            next = { ...c, proposedOwnerId: value, status: 'foreslaget' };
          } else if (action === 'datum') {
            const r = roleOf(n, m.id);
            if (c.ownerId !== m.id && r !== 'helhetsagare') throw new DomainError('Bara ägaren eller den ansvariga chefen kan ändra datum.');
            next = { ...c, due: value };
          } else {
            if (c.ownerId !== m.id) throw new DomainError('Bara ägaren av åtagandet kan ändra dess status.');
            if (action === 'avbrutet' && !value?.trim()) throw new DomainError('Ett avbrott behöver en motivering.');
            if (action === 'klart' && c.kind === 'infor' && (value ?? '').trim().length < 5) throw new DomainError('Skriv svaret eller underlaget innan steget markeras som klart.');
            next = { ...c, status: action, reason: action === 'avbrutet' ? value : c.reason, answer: action === 'klart' && value ? value.trim() : c.answer };
          }
          const notifyTo = [ownerId(n), coordinatorId(n)].filter((x): x is string => !!x && x !== m.id);
          return {
            need: { ...n, commitments: n.commitments.map((x) => (x.id === cid ? next : x)), milestones: milestone && !n.milestones.some((x) => x.text === milestone!.text) ? [...n.milestones, milestone] : n.milestones },
            event: action === 'foresla'
              ? { text: `${m.name} föreslår att du tar: ”${c.what}”.`, notify: [value!].filter((x) => x !== m.id) }
              : { text: `${m.name}: ”${c.what}” är nu ${action === 'bekrafta' ? 'bekräftat' : action === 'datum' ? `flyttat till ${value}` : action}.`, notify: notifyTo },
            ok: action === 'foresla' ? `Föreslaget till ${name(value)}. Det blir hens först när hen bekräftar.` : undefined,
          };
        }),

      addDecision: (needId, note, newFormulation) =>
        mutateNeed(needId, (n) => {
          const m = require();
          if (!roleOf(n, m.id)) throw new DomainError('Du deltar inte i behovet.');
          if (!note.decision.trim()) throw new DomainError('Skriv vilket beslut ni fattade.');
          const d: DecisionNote = { ...note, id: uid('b'), at: new Date().toISOString(), by: m.id };
          const formulations = newFormulation?.trim() && newFormulation.trim() !== n.formulations.at(-1)?.text
            ? [...n.formulations, { text: newFormulation.trim(), at: d.at, by: m.id, reason: note.saw }]
            : n.formulations;
          return { need: { ...n, decisions: [...n.decisions, d], formulations, nextDecision: n.nextDecision?.byId === m.id ? undefined : n.nextDecision }, event: { text: `Nytt beslut i ”${n.title}”: ${d.decision}`, notify: n.participants.map((p) => p.personId).filter((x) => x !== m.id) }, ok: note.kind === 'aterblick' ? 'Återblicken är sparad. Den följer med till avslut och case.' : 'Beslutsanteckningen är sparad.' };
        }),

      registerOwnTest: (needId, observation) =>
        mutateNeed(needId, (n) => {
          const m = require();
          if (!n.assignment) throw new DomainError('Behovet har ingen uppdragsöverenskommelse.');
          if (!roleOf(n, m.id)) throw new DomainError('Du deltar inte i behovet.');
          if (observation.trim().length < 15) throw new DomainError('Beskriv kort vad verksamheten gjorde, till exempel vem som ledde testet och hur utfallet tolkades.');
          return {
            need: { ...n, assignment: { ...n.assignment, observations: [...n.assignment.observations, observation.trim()] }, milestones: [...n.milestones, { at: new Date().toISOString(), text: 'Verksamheten har lett ett eget test', observation: observation.trim() }] },
            ok: 'Registrerat, med observationen som underlag.',
          };
        }),

      receiveEmail: (mail, conv, convertedBy) => {
        const from = mail.from.trim().toLowerCase();
        if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/.test(from)) { toast('Ange en giltig e-postadress.', 'fel'); return null; }
        if (!mail.body.trim()) { toast('Mejlet är tomt.', 'fel'); return null; }
        const at = new Date().toISOString();
        const known = db.people.find((p) => demoEmailOf(p.name) === from);
        const author: Person = known ?? { id: `epost-${from.replace(/[^a-z0-9]/g, '-')}`, name: from, initials: from.slice(0, 2).toUpperCase(), title: 'Har mejlat in ett behov', unit: '' };
        const people = known || db.people.some((p) => p.id === author.id) ? db.people : [...db.people, author];
        const coords = db.people.filter((p) => p.isCoordinator).map((p) => p.id);
        const base: Need = {
          id: uid('behov'), title: conv.title, status: 'inskickat', authorId: author.id, unit: author.unit, theme: suggestTheme({ title: conv.title, answers: conv.answers }).find((x) => x.sure)?.theme || 'Övrigt',
          createdAt: at, submittedAt: at, answers: conv.answers, formulations: [{ text: conv.title, at, by: author.id }],
          participants: [{ personId: author.id, role: 'helhetsagare' }], sharedWith: [], commitments: [], handovers: [], decisions: [], milestones: [],
        };
        const reg = diaryHooks({ ...db, people }, undefined, base, author.id);
        const due = formatDate(beskedDue(reg.need), true);
        const reply = emailReply({ title: conv.title, dnr: reg.need.registry?.dnr, due, answers: conv.answers, siteUrl: 'https://slarvidsson23.github.io/Innovationsplattformen/', hasAccount: !!known });
        const need: Need = { ...reg.need, viaEmail: { from, receivedAt: at, subject: mail.subject.trim(), body: mail.body.trim(), convertedBy, reply } };
        const ev: AppEvent = { id: uid('h'), at, actorId: author.id, needId: need.id, text: `Nytt behov via e-post från ${from}: ”${need.title}”. Granska tolkningen.`, notify: coords, read: [] };
        commit({ ...reg.db, people, needs: [...db.needs, need], events: [...db.events, ev] });
        toast('Mejlet har blivit ett behov i inflödet, och avsändaren har fått ett svar.');
        return { need, reply };
      },

      emailReplyIn: (mail) => {
        const t = replyTarget(mail.subject);
        const from = mail.from.trim().toLowerCase();
        const sender = db.people.find((p) => demoEmailOf(p.name) === from || (p.id.startsWith('epost-') && p.name === from));
        const n = t && db.needs.find((x) => x.id === t.needId);
        if (!t || !n) { toast('Svaret kunde inte kopplas till ett behov. Ämnesraden saknar märkningen.', 'fel'); return null; }
        if (!sender) { toast('Avsändaren är okänd.', 'fel'); return null; }
        const at = new Date().toISOString();
        const coord = coordinatorId(n);
        try {
          if (t.kind === 'fraga') {
            const h = n.handovers.find((x) => x.id === t.handoverId);
            if (!h) throw new DomainError('Frågan finns inte.');
            const next = applyEmailReply(h, sender.id, mail.body);
            const need = { ...n, handovers: n.handovers.map((x) => (x.id === h.id ? next : x)) };
            const label = next.status === 'inte_nu' ? 'svarat inte nu på' : next.status === 'inte_vi' ? 'svarat inte vi på' : 'svarat på';
            const ev: AppEvent = { id: uid('h'), at, actorId: sender.id, needId: n.id, read: [], notify: [h.fromId, ownerId(n)].filter((x): x is string => !!x && x !== sender.id), text: `${sender.name} har ${label} frågan ”${h.question}” via e-post.` };
            commit({ ...db, needs: db.needs.map((x) => (x.id === n.id ? need : x)), events: [...db.events, ev] });
            const msg = `Svaret registrerades på frågan: ${next.status === 'inte_nu' ? 'inte nu' : next.status === 'inte_vi' ? 'inte vi' : 'besked lämnat'}.`;
            toast(msg); return msg;
          }
          if ((ownerId(n) ?? n.authorId) !== sender.id && n.authorId !== sender.id) throw new DomainError('Bara den som äger behovet kan komplettera det via e-post.');
          const text = cleanBody(mail.body);
          if (!text) throw new DomainError('Svaret är tomt.');
          const need = { ...n, additions: [...(n.additions ?? []), { at, by: sender.id, text, via: 'epost' as const }] };
          const ev: AppEvent = { id: uid('h'), at, actorId: sender.id, needId: n.id, read: [], notify: coord ? [coord] : db.people.filter((p) => p.isCoordinator).map((p) => p.id), text: `${sender.name} har kompletterat ”${n.title}” via e-post.` };
          commit({ ...db, needs: db.needs.map((x) => (x.id === n.id ? need : x)), events: [...db.events, ev] });
          toast('Kompletteringen har lagts till i behovet.'); return 'Kompletteringen har lagts till i behovet.';
        } catch (e) { toast(e instanceof Error ? e.message : 'Något gick fel.', 'fel'); return null; }
      },

      reviewEmail: (needId) =>
        mutateNeed(needId, (n) => {
          const m = require();
          if (!m.isCoordinator) throw new DomainError('Mottagningen granskar tolkningen.');
          if (!n.viaEmail) throw new DomainError('Behovet kom inte in med e-post.');
          return { need: { ...n, viaEmail: { ...n.viaEmail, reviewedBy: m.id } }, ok: 'Tolkningen är granskad.' };
        }),

      afterSupport: (needId, a) =>
        mutateNeed(needId, (n) => {
          const m = require();
          const coord = coordinatorId(n);
          if (a.type === 'avsluta') return { need: closeNeed(n, m.id, a.note), event: coord ? { text: `${m.name} har avslutat ”${n.title}”. Stödet är klart.`, notify: [coord] } : undefined, ok: 'Behovet är avslutat. Du hittar det under Avslutade, och kan väcka det igen om något ändras.' };
          if (a.type === 'nojd') {
            const next = addFeedback(n, m.id, { rating: a.rating, got: a.got, why: a.why, better: a.better });
            return { need: next, event: coord ? { text: `${m.name} har följt upp stödet i ”${n.title}”: ${a.rating} av 5. ${a.why.trim()}`, notify: [coord] } : undefined, ok: 'Tack. Svaret går till innovationsenheten.' };
          }
          const next = reopenNeed(n, m.id, a.reason, a.text);
          const notify = coord ? [coord] : db.people.filter((p) => p.isCoordinator && p.supportActorId === 'innovation').map((p) => p.id);
          return { need: next, event: { text: `${m.name} har väckt ”${n.title}” igen: ${REOPEN_LABEL[a.reason].toLowerCase()}. ${a.text.trim()}`, notify }, ok: `Behovet är väckt igen. ${coord ? `${name(coord)} får det och` : 'Mottagningen'} lämnar ett nytt besked senast om sju dagar.` };
        }),

      closure: (needId, action, text = '', date, answers) =>
        mutateNeed(needId, (n) => {
          const m = require();
          const owner = ownerId(n) ?? n.authorId;
          const lead = n.assignment?.localLeadId;
          const coord = coordinatorId(n);
          if (action === 'foresla') {
            const a = proposeClosure(n, m.id);
            return { need: { ...n, assignment: a }, event: { text: `${m.name} föreslår att stödets del i ”${n.title}” avslutas. Bekräfta att ni tar över eller be om mer stöd.`, notify: [owner, lead].filter((x): x is string => !!x) }, ok: 'Avslut föreslaget. Verksamheten behöver bekräfta.' };
          }
          if (action === 'bekrafta') {
            if (answers && (!answers.selfLead.trim() || !answers.nextStepBy || !answers.returnWhen.trim())) throw new DomainError('Svara på de tre frågorna: vad ni leder själva, vem som tar nästa steg och när ni behöver återkomma.');
            const a = { ...confirmClosure(n, m.id, text), closureAnswers: answers };
            return { need: afterClosure({ ...n, assignment: a }), event: { text: `${m.name} har bekräftat att verksamheten tar över ”${n.title}”.`, notify: [coord, owner].filter((x): x is string => !!x && x !== m.id) }, ok: 'Ni leder nu arbetet. Överenskommelsen och lärdomarna finns kvar i behovet.' };
          }
          if (action === 'mer_stod') {
            const a = requestMoreSupport(n, m.id, text);
            return { need: { ...n, assignment: a }, event: { text: `${m.name} ber om mer stöd i ”${n.title}”: ${text}`, notify: [coord].filter((x): x is string => !!x) }, ok: `Din begäran är skickad till ${name(coord)}, som beslutar och lämnar besked.` };
          }
          const a = decideMoreSupport(n, m.id, action === 'bevilja', text, date);
          return { need: afterClosure({ ...n, assignment: a }), event: { text: `Besked om mer stöd i ”${n.title}”: ${text}`, notify: [owner, lead].filter((x): x is string => !!x) }, ok: 'Beskedet är lämnat.' };
        }),

      testAction: (needId, a) =>
        mutateNeed(needId, (n) => {
          const m = require();
          const notify = n.participants.map((p) => p.personId).filter((x) => x !== m.id);
          if (a.type === 'skapa') return { need: createTest(n, m.id, a), event: { text: `${m.name} planerar ett test i ”${n.title}”: ${a.change}`, notify }, ok: 'Testet är planerat. Förutsägelsen kan ändras tills ni startar.' };
          if (a.type === 'starta') return { need: startTest(n, a.testId, m.id), ok: 'Testet har startat. Förutsägelsen är nu låst.' };
          if (a.type === 'punkt') return { need: addPoint(n, a.testId, m.id, a.point, a.phase), ok: 'Mätpunkten är sparad.' };
          if (a.type === 'avsluta') return { need: finishTest(n, a.testId, m.id, a), event: { text: `Resultatet från testet i ”${n.title}” är dokumenterat. Nu behövs ett beslut.`, notify: [ownerId(n)].filter((x): x is string => !!x && x !== m.id) }, ok: 'Resultatet är sparat. Nästa steg är ett beslut.' };
          const next = decideTest(n, a.testId, m.id, a.decision, a.text);
          return { need: next, event: { text: `Beslut om testet i ”${n.title}”: ${({ fortsatt: 'fortsätta', justera: 'justera och testa igen', avsluta: 'avsluta', infor: 'gå vidare mot införande' } as const)[a.decision]}.`, notify }, ok: a.decision === 'infor' ? 'Beslutet är sparat. Vägvalet för införande har startat med fem frågor.' : 'Beslutet är sparat. Gör gärna en kort återblick.' };
        }),

      implementation: (needId, a) =>
        mutateNeed(needId, (n) => {
          const m = require();
          if (a.type === 'starta') return { need: startImplementation(n, m.id, undefined, new Date(), a.scope), event: { text: `Vägvalet för införande har startat i ”${n.title}”.`, notify: n.participants.map((p) => p.personId).filter((x) => x !== m.id) }, ok: 'Fem frågor är föreslagna som steg med ägare och datum.' };
          if (roleOf(n, m.id) !== 'helhetsagare') throw new DomainError('Införandebeslutet fattas av den ansvariga chefen, eller av ledningen om det går utöver eget mandat.');
          const open = implementationBlockers(n);
          if (open.length) throw new DomainError(`${open.length} frågor i vägvalet saknar svar. Besvara dem eller avbryt dem med en motivering först.`);
          if (a.text.trim().length < 5) throw new DomainError('Skriv vad som beslutades.');
          const d: DecisionNote = { id: uid('b'), at: new Date().toISOString(), by: m.id, kind: 'infor', decision: a.text.trim(), level: a.level, basis: a.basis.trim(), believed: '', saw: '', changed: '', next: a.level === 'ledningen' ? 'Underlaget lämnas till ledningen.' : '' };
          return { need: { ...n, decisions: [...n.decisions, d], implementation: { ...n.implementation!, decisionId: d.id } }, event: { text: `Införandebeslut i ”${n.title}”: ${d.decision}`, notify: n.participants.map((p) => p.personId).filter((x) => x !== m.id) }, ok: 'Införandebeslutet är sparat med underlaget.' };
        }),

      capability: (needId, cap, state, evidence, ledBy, nextBy) =>
        mutateNeed(needId, (n) => {
          const next = setCapability(n, require().id, cap, state, evidence);
          const st = next.assignment!.capabilityStatus![cap];
          return { need: { ...next, assignment: { ...next.assignment!, capabilityStatus: { ...next.assignment!.capabilityStatus, [cap]: { ...st, ledBy: ledBy || undefined, nextBy: nextBy || undefined } } } }, ok: 'Förmågan är uppdaterad.' };
        }),

      ackBesked: (needId, asCommitment) =>
        mutateNeed(needId, (n) => ({ need: ackBesked(n, require().id, asCommitment), event: { text: `${me?.name} har tagit emot beskedet i ”${n.title}”.`, notify: [n.besked?.givenBy].filter((x): x is string => !!x) }, ok: asCommitment ? 'Nästa steg är ditt åtagande, med ett datum om två veckor. Du kan ändra datumet.' : 'Beskedet är mottaget.' })),

      thank: (needId, toId, forWhat) =>
        mutateNeed(needId, (n) => {
          const m = require();
          return { need: thank(n, m.id, toId, forWhat), event: { text: `${m.name} tackar dig för: ${forWhat}`, notify: [toId] }, ok: `Ditt tack är skickat till ${name(toId)}.` };
        }),

      challenge: (needId, a) =>
        mutateNeed(needId, (n) => {
          const m = require();
          if (a.type === 'valj') return { need: chooseChallenge(n, m.id, a.text), event: { text: `Teamet i ”${n.title}” har valt en utmaning: ${a.text}`, notify: n.participants.map((p) => p.personId).filter((x) => x !== m.id) }, ok: 'Utmaningen är vald. Den gäller i 30 dagar.' };
          return { need: completeChallenge(n, m.id, a.id), ok: 'Bra gjort. Utmaningen är klar.' };
        }),

      assess: (needId, a) =>
        mutateNeed(needId, (n) => {
          const m = require();
          return { need: addAssessment(n, m.id, a, !!m.isCoordinator), event: { text: `${m.name} har gjort en bedömning av ”${n.title}”.`, notify: db.people.filter((p) => p.isCoordinator && p.id !== m.id).map((p) => p.id) }, ok: 'Din bedömning är sparad. Den syns för stödteamet bredvid kollegornas.' };
        }),

      setBackup: (needId, personId) =>
        mutateNeed(needId, (n) => {
          const m = require();
          if (!m.isCoordinator) throw new DomainError('Stödteamet fördelar vem som kan hjälpa.');
          if (!n.assignment) throw new DomainError('Behovet har inget uppdrag.');
          return { need: { ...n, assignment: { ...n.assignment, backupId: personId || undefined } }, event: personId ? { text: `Du kan hjälpa till i ”${n.title}” om den huvudansvariga behöver.`, notify: [personId] } : undefined, ok: personId ? `${name(personId)} kan hjälpa den huvudansvariga.` : 'Ingen reserv vald.' };
        }),

      explore: (needId, a) =>
        mutateNeed(needId, (n) => {
          const m = require();
          if (!roleOf(n, m.id) && !m.isCoordinator) throw new DomainError('Du deltar inte i behovet.');
          if (a.type === 'omprova') {
            if (a.seen.trim().length < 5 || a.alternative.trim().length < 5 || a.wouldChange.trim().length < 5) throw new DomainError('Svara på alla tre frågorna, med några ord var.');
            return { need: { ...n, exploration: [...(n.exploration ?? []), { seen: a.seen.trim(), alternative: a.alternative.trim(), wouldChange: a.wouldChange.trim(), by: m.id, at: new Date().toISOString() }] }, ok: 'Omprövningen är sparad.' };
          }
          if (a.type === 'motexempel') {
            if (a.text.trim().length < 10) throw new DomainError('Beskriv motexemplet med några ord.');
            return { need: { ...n, counterExamples: [...(n.counterExamples ?? []), { id: uid('mot'), by: m.id, text: a.text.trim(), at: new Date().toISOString() }] }, event: { text: `${m.name} har lagt till ett motexempel i ”${n.title}”.`, notify: n.participants.map((p) => p.personId).filter((x) => x !== m.id) }, ok: 'Tack. Motexemplet syns för alla som deltar.' };
          }
          return { need: n, event: { text: `${m.name} ber om motexempel i ”${n.title}”: finns det något som talar emot vår bild?`, notify: n.participants.map((p) => p.personId).filter((x) => x !== m.id) }, ok: 'Frågan är skickad till alla som deltar.' };
        }),

      prepareTest: (needId, answers, deciderId) =>
        mutateNeed(needId, (n) => {
          const m = require();
          if (!roleOf(n, m.id) && !m.isCoordinator) throw new DomainError('Du deltar inte i behovet.');
          const next = addPreparation(n, answers, deciderId, m.id, new Date().toISOString());
          const others = n.participants.map((p) => p.personId).filter((x) => x !== m.id);
          return { need: next, event: deciderId !== m.id ? { text: `${m.name} har förberett ett test i ”${n.title}”. Du beslutar om testet.`, notify: [deciderId] } : others.length ? { text: `${m.name} har svarat på frågorna före test i ”${n.title}”.`, notify: others } : undefined, ok: 'Svaren är sparade. Ni kan fylla på dem när ni vet mer.' };
        }),

      summarize: (needId, sum) =>
        mutateNeed(needId, (n) => {
          const m = require();
          if (!roleOf(n, m.id) && !m.isCoordinator) throw new DomainError('Du deltar inte i behovet.');
          const next = addSummary(n, sum, m.id, new Date().toISOString());
          return { need: next, ok: (next.summaries?.length ?? 0) > 1 ? 'Den reviderade versionen är sparad. Den första finns kvar att jämföra med.' : 'Sammanfattningen är sparad. Den kan skickas med när en fråga lämnas över.' };
        }),

      remind: (item, escalate) =>
        mutateNeed(item.need.id, (n) => {
          const m = require();
          if (!m.isCoordinator) throw new DomainError('Stödteamet påminner och lyfter frågor.');
          const at = new Date().toISOString();
          const target = escalate ? escalationTarget(db, item) : undefined;
          if (escalate && !target) throw new DomainError('Det finns ingen chef eller ansvarig chef att lyfta frågan till.');
          const next = addReminder(n, item, m.id, at, target?.id);
          const who = name(item.personId);
          return escalate
            ? { need: next, event: { text: `${m.name} lyfter en fråga som väntat ${item.daysLate} dagar i ”${n.title}”: ”${item.text}”. ${who} har fått ${item.reminders.length} påminnelser. Kan du hjälpa till att få ett besked?`, notify: [target!.id] }, ok: `Frågan är lyft till ${target!.name}.` }
            : { need: next, event: { text: `Påminnelse från ${m.name}: ”${item.text}” i ”${n.title}” skulle ha varit klart ${item.due}. Ett ärligt ”inte nu” är också ett svar.`, notify: [item.personId] }, ok: `${who} är påmind.` };
        }),

      remindMany: (items) => {
        const m = me;
        if (!m?.isCoordinator) { toast('Stödteamet påminner och lyfter frågor.', 'fel'); return; }
        const at = new Date().toISOString();
        const byNeed = new Map<string, FollowItem[]>();
        for (const x of items) if (x.ref.handoverId || x.ref.commitmentId) byNeed.set(x.need.id, [...(byNeed.get(x.need.id) ?? []), x]);
        let needs = db.needs; const events: AppEvent[] = [];
        for (const [id, list] of byNeed) {
          let n = needs.find((x) => x.id === id);
          if (!n) continue;
          for (const x of list) {
            n = addReminder(n, x, m.id, at);
            events.push({ id: uid('h'), at, actorId: m.id, needId: id, read: [], text: `Påminnelse från ${m.name}: ”${x.text}” i ”${n.title}” skulle ha varit klart ${x.due}. Ett ärligt ”inte nu” är också ett svar.`, notify: [x.personId] });
          }
          const done = n;
          needs = needs.map((x) => (x.id === id ? done : x));
        }
        const people = new Set(items.map((x) => x.personId)).size;
        commit({ ...db, needs, events: [...db.events, ...events] });
        toast(`${events.length} påminnelser skickade till ${people} personer.`);
      },

      setAway: (away) => {
        const m = me;
        if (!m) return;
        const cur = db.preferences[m.id] ?? DEFAULT_PREFS;
        if (!away) { commit({ ...db, preferences: { ...db.preferences, [m.id]: { ...cur, away: undefined } } }); toast('Frånvaron är borttagen.'); return; }
        if (!away.from || !away.to || away.to < away.from) { toast('Ange från och till, i rätt ordning.', 'fel'); return; }
        const b = db.people.find((p) => p.id === away.backupId);
        if (!b?.isCoordinator || b.id === m.id) { toast('Välj en reserv i stödteamet.', 'fel'); return; }
        // Reserven blir medhjälpare i de behov personen samordnar, så att reserven kan öppna dem och agera.
        const mine = db.needs.filter((n) => coordinatorId(n) === m.id && n.status !== 'avslutad');
        const needs = db.needs.map((n) => (coordinatorId(n) === m.id && n.status !== 'avslutad' && !n.participants.some((p) => p.personId === b.id) ? { ...n, participants: [...n.participants, { personId: b.id, role: 'bidrag' as const }] } : n));
        const ev: AppEvent = { id: uid('h'), at: new Date().toISOString(), actorId: m.id, needId: '', href: '/idag', read: [], notify: [b.id], text: `${m.name} är borta ${away.from} till ${away.to}. Du är reserv för ${mine.length} behov.` };
        commit({ ...db, needs, events: [...db.events, ev], preferences: { ...db.preferences, [m.id]: { ...cur, away } } });
        toast(`${b.name} är reserv ${away.from} till ${away.to} och har fått veta det.`);
      },

      claimMany: (needIds, coordId) => {
        const m = me;
        if (!m?.isCoordinator) { toast('Stödteamet fördelar inflödet.', 'fel'); return; }
        const c = db.people.find((p) => p.id === coordId);
        if (!c?.isCoordinator) { toast('Välj någon i stödteamet.', 'fel'); return; }
        const ids = new Set(needIds);
        const moved = db.needs.filter((n) => ids.has(n.id) && n.status === 'inskickat');
        const needs = db.needs.map((n) => (ids.has(n.id) && n.status === 'inskickat' ? claimNeed(n, coordId) : n));
        const ev: AppEvent[] = coordId !== m.id && moved.length ? [{ id: uid('h'), at: new Date().toISOString(), actorId: m.id, needId: '', href: '/samordning/tur', read: [], notify: [coordId], text: `${m.name} har fördelat ${moved.length} nya behov till dig: ${moved.map((n) => `”${n.title}”`).join(', ')}.` }] : [];
        commit({ ...db, needs, events: [...db.events, ...ev] });
        toast(`${moved.length} behov fördelade till ${coordId === m.id ? 'dig' : c.name}.`);
      },

      claimNeed: (needId, coordId) =>
        mutateNeed(needId, (n) => {
          const m = require();
          if (!m.isCoordinator) throw new DomainError('Stödteamet fördelar inflödet.');
          if (!person(coordId)?.isCoordinator) throw new DomainError('Välj någon i stödteamet.');
          return { need: claimNeed(n, coordId), event: coordId !== m.id ? { text: `${m.name} har fördelat ”${n.title}” till dig. Beskedet ska lämnas senast ${addDays((n.submittedAt ?? n.createdAt).slice(0, 10), 7)}.`, notify: [coordId] } : undefined, ok: coordId === m.id ? 'Du har tagit behovet.' : `${name(coordId)} har fått behovet.` };
        }),

      challengeQuestion: (a) => {
        const m = me;
        if (!m) return false;
        try {
          const list = db.challenges ?? [];
          if (a.type === 'skapa') {
            const c = createChallenge(db, m, a, new Date().toISOString());
            commit({ ...db, challenges: [c, ...list] });
            toast('Utmaningsfrågan är publicerad. Ambassadörer och kollegor kan nu koppla signaler och scenarier till den.'); return true;
          } else {
            const c = list.find((x) => x.id === a.id);
            if (!c) throw new DomainError('Frågan finns inte.');
            if (c.by !== m.id && !m.isCoordinator) throw new DomainError('Den som ställde frågan eller stödteamet stänger den.');
            if (a.outcome.trim().length < 5) throw new DomainError('Skriv vad ni gjorde med det som kom fram.');
            commit({ ...db, challenges: list.map((x) => (x.id === a.id ? { ...x, status: 'stangd' as const, outcome: a.outcome.trim() } : x)) });
            toast('Frågan är stängd med ett besked om vad som hände.'); return true;
          }
        } catch (e) { toast(e instanceof DomainError ? e.message : 'Något gick fel.', 'fel'); return false; }
      },

      scenario: (a) => {
        const m = me;
        if (!m) return false;
        try {
          const list = db.scenarios ?? [];
          const at = new Date().toISOString();
          if (a.type === 'skapa') {
            commit({ ...db, scenarios: [createScenario(m.id, a, at), ...list] });
            toast('Scenariot är delat. Be kollegor tolka det med sin verksamhet.');
            return true;
          }
          const s = list.find((x) => x.id === a.id);
          if (!s) throw new DomainError('Scenariot finns inte.');
          if (a.type === 'kommentar') {
            if (a.text.trim().length < 5) throw new DomainError('Skriv vad ni ser i er verksamhet.');
            commit({ ...db, scenarios: list.map((x) => (x.id === a.id ? { ...x, comments: [...x.comments, { id: uid('k'), by: m.id, at, text: a.text.trim() }] } : x)) });
            toast('Tack. Tolkningen syns för alla.');
            return true;
          }
          if (a.text.trim().length < 5) throw new DomainError(a.next === 'bevaka' ? 'Skriv vad som skulle få er att agera.' : a.next === 'testa' ? 'Skriv vad ni vill pröva.' : 'Skriv vilket beslut som behövs och av vem.');
          commit({ ...db, scenarios: list.map((x) => (x.id === a.id ? { ...x, next: { type: a.next, text: a.text.trim(), ownerId: m.id, at } } : x)) });
          toast(a.next === 'bevaka' ? 'Du bevakar scenariot.' : a.next === 'testa' ? 'Sparat. Formulera gärna ett behov så att testet får en ägare.' : 'Sparat som en fråga till ledningen.'); return true;
        } catch (e) { toast(e instanceof DomainError ? e.message : 'Något gick fel.', 'fel'); return false; }
      },

      editContent: (a) => {
        const m = me;
        if (!m) return false;
        try {
          const at = new Date().toISOString();
          const next = a.type === 'spara' ? saveEdit(db, m, a.kind, a.targetId, a.values, at, a.isNew)
            : a.type === 'dolj' ? setHidden(db, m, a.kind, a.targetId, a.hidden, at)
            : resetEdit(db, m, a.id);
          commit({ ...db, contentEdits: next });
          toast(a.type === 'spara' ? 'Ändringen syns direkt för alla.' : a.type === 'dolj' ? (a.hidden ? 'Dolt för alla. Du kan visa det igen.' : 'Visas igen.') : 'Återställt till grundinnehållet.');
          return true;
        } catch (e) { toast(e instanceof DomainError ? e.message : 'Något gick fel.', 'fel'); return false; }
      },

      saveToolResult: (needId, r) =>
        mutateNeed(needId, (n) => {
          const m = require();
          if (!roleOf(n, m.id) && !m.isCoordinator) throw new DomainError('Du kan bara spara i behov du deltar i.');
          if (!r.text.trim()) throw new DomainError('Verktyget är tomt.');
          return { need: { ...n, toolResults: [...(n.toolResults ?? []), { id: uid('verktyg'), ...r, by: m.id, at: new Date().toISOString() }] }, event: { text: `${m.name} har sparat ${r.title.toLowerCase()} i ”${n.title}”.`, notify: n.participants.map((p) => p.personId).filter((x) => x !== m.id) }, ok: 'Sparat i behovet. Det syns under Helheten.' };
        }),

      fetchRecord: async (needId) => {
        const local = db.needs.find((n) => n.id === needId);
        if (repo.kind !== 'server' || (local && local._access === 'full')) return local;
        try { return (await repo.rpc!('disclosure_view', { p_need: needId }, { refresh: false })) as Need; } catch (e) { toast((e as Error).message, 'fel'); return undefined; }
      },
      logDisclosure: (needId, note) => {
        const m = me;
        if (!m) return;
        if (repo.kind === 'server') { void repo.rpc?.('log_disclosure', { p_need: needId, p_note: note }).catch(() => undefined); return; }
        setDb((prev) => { const next = { ...prev, audit: [...(prev.audit ?? []), disclosureEntry(m.id, needId, note)] }; repo.save(next, prev); return next; });
      },

      obstacle: (a) => {
        const m = me;
        if (!m) return;
        try {
          const list = db.obstacles ?? [];
          let next = list;
          let msg = '';
          if (a.type === 'skapa') { next = [...list, createObstacle(db, m.id, a)]; msg = 'Hindret är registrerat. Stödteamet ser till att rätt funktion får frågan.'; }
          else {
            const o = list.find((x) => x.id === a.id);
            if (!o) throw new DomainError('Hindret finns inte.');
            if (a.type === 'koppla') { next = list.map((x) => (x.id === a.id ? { ...x, needIds: [...new Set([...x.needIds, a.needId])] } : x)); msg = 'Behovet är kopplat till hindret.'; }
            if (a.type === 'status') {
              if (!m.isCoordinator && o.ownerId !== m.id) throw new DomainError('Stödteamet eller hindrets ägare uppdaterar status.');
              next = list.map((x) => (x.id === a.id ? { ...x, status: a.status, ownerId: a.ownerId ?? x.ownerId } : x)); msg = 'Status är uppdaterad.';
            }
            if (a.type === 'komplettering' || a.type === 'skicka') {
              if (a.text.trim().length < 5) throw new DomainError(a.type === 'komplettering' ? 'Skriv vad som behöver kompletteras.' : 'Skriv en rad om vad beslutet gäller.');
              const dec = obstacleDecider(db, o);
              const to = a.type === 'komplettering' ? [o.createdBy, o.ownerId].filter((x): x is string => !!x && x !== m.id) : dec.personIds.filter((x) => x !== m.id);
              next = list.map((x) => (x.id === a.id ? { ...x, requests: [...(x.requests ?? []), { at: new Date().toISOString(), by: m.id, kind: a.type === 'komplettering' ? 'komplettering' : 'skickad', text: a.text.trim() }] } : x));
              const ev = { id: uid('h'), at: new Date().toISOString(), actorId: m.id, needId: o.needIds[0] ?? '', read: [], notify: to, text: a.type === 'komplettering' ? `${m.name} ber om komplettering av hindret ”${o.description.slice(0, 60)}”: ${a.text.trim()}` : `${m.name} har skickat hindret ”${o.description.slice(0, 60)}” till dig för beslut: ${a.text.trim()}` };
              commit({ ...db, obstacles: next, events: to.length ? [...db.events, ev] : db.events });
              toast(a.type === 'komplettering' ? 'Begäran om komplettering är skickad till den som registrerade hindret.' : `Hindret är skickat till ${dec.label}.`);
              return;
            }
            if (a.type === 'besluta') {
              if (!canDecideObstacle(db, o, m.id)) throw new DomainError(`Beslutet fattas av ${obstacleDecider(db, o).label}.`);
              if (a.text.trim().length < 5) throw new DomainError('Skriv vad som beslutades.');
              next = list.map((x) => (x.id === a.id ? { ...x, forvaltningId: x.forvaltningId ?? obstacleForvaltning(db, x), decision: { text: a.text.trim(), at: new Date().toISOString(), by: m.id }, status: x.status === 'nytt' ? 'agt' : x.status } : x)); msg = 'Beslutet är sparat med hindret.';
            }
          }
          commit({ ...db, obstacles: next });
          toast(msg);
        } catch (e) { toast(e instanceof DomainError ? e.message : 'Något gick fel.', 'fel'); }
      },

      externalSignal: (a) => {
        const m = me;
        if (!m) return;
        const list = db.externalSignals ?? [];
        if (a.type === 'skapa') {
          try { validateSignal(a); } catch (e) { toast((e as Error).message, 'fel'); return false; }
          const t = (x?: string) => x?.trim() || undefined;
          commit({ ...db, externalSignals: [{ id: uid('sig'), by: m.id, at: new Date().toISOString(), seen: a.seen.trim(), source: a.source.trim(), decision: a.decision.trim(), trigger: a.trigger.trim(), linkedNeedId: a.linkedNeedId || undefined, linkedQuestion: t(a.linkedQuestion), affected: t(a.affected), uncertain: t(a.uncertain), against: t(a.against), challengeId: a.challengeId || undefined, supporters: [] }, ...list] });
          toast('Signalen är delad. Kollegor kan nu se den och ansluta.');
          return true;
        }
        const sig = list.find((x) => x.id === a.id);
        if (!sig) return;
        if (a.type === 'aterkoppla') {
          if (!m.isCoordinator && !isLedning(m)) { toast('Återkoppling ges av ledningen eller stödteamet.', 'fel'); return false; }
          if (a.text.trim().length < 5) { toast('Skriv vad signalen ledde till.', 'fel'); return false; }
          const ev = { id: uid('h'), at: new Date().toISOString(), actorId: m.id, needId: '', href: '/framsyn/signaler', read: [], notify: [sig.by, ...sig.supporters].filter((x) => x !== m.id), text: `${m.name} återkopplar om signalen du delade: ${a.text.trim()}` };
          commit({ ...db, externalSignals: list.map((x) => (x.id === a.id ? { ...x, feedback: [...(x.feedback ?? []), { at: ev.at, by: m.id, text: a.text.trim() }] } : x)), events: ev.notify.length ? [...db.events, ev] : db.events });
          toast('Återkopplingen är skickad till den som delade signalen och de som ser samma sak.');
          return true;
        }
        const adding = !sig.supporters.includes(m.id);
        const ev = adding && sig.by !== m.id ? [{ id: uid('h'), at: new Date().toISOString(), actorId: m.id, needId: '', href: '/framsyn/signaler', read: [], notify: [sig.by], text: `${m.name} ser samma sak som du: ”${sig.seen.slice(0, 70)}”` }] : [];
        commit({ ...db, externalSignals: list.map((x) => (x.id === a.id ? { ...x, supporters: adding ? [...x.supporters, m.id] : x.supporters.filter((y) => y !== m.id) } : x)), events: [...db.events, ...ev] });
      },

      watchTheme: (theme, on) => {
        const m = me;
        if (!m) return;
        const cur = db.themeWatches ?? {};
        const list = cur[theme] ?? [];
        commit({ ...db, themeWatches: { ...cur, [theme]: on ? [...new Set([...list, m.id])] : list.filter((x) => x !== m.id) } });
        toast(on ? `Du får en notis när ett nytt behov inom ${theme.toLowerCase()} kommer in.` : 'Bevakningen är borttagen.');
      },

      watchSignal: (signalId, w) => {
        const m = me;
        if (!m) return;
        const cur = { ...(db.signalWatches ?? {}) };
        if (w) {
          if (!w.trigger.trim() || !w.decision.trim()) { toast('Skriv vad som skulle få er att agera och vilket beslut signalen kan påverka.', 'fel'); return; }
          cur[signalId] = { ownerId: m.id, trigger: w.trigger.trim(), decision: w.decision.trim(), at: new Date().toISOString() };
        } else delete cur[signalId];
        commit({ ...db, signalWatches: cur });
        toast(w ? 'Du bevakar signalen.' : 'Bevakningen är borttagen.');
      },

      askColleague: (toId, about, text) => {
        const m = me;
        if (!m) return;
        if (text.trim().length < 10) { toast('Skriv din fråga med några ord, så att kollegan kan svara utan att ringa upp.', 'fel'); return; }
        const q = { id: uid('kf'), fromId: m.id, toId, about, text: text.trim(), at: new Date().toISOString() };
        const ev: AppEvent = { id: uid('h'), at: q.at, actorId: m.id, needId: '', href: `/kollegor?fraga=${q.id}`, text: `${m.name} har en fråga om ${about}.`, notify: [toId], read: [] };
        commit({ ...db, colleagueQuestions: [...(db.colleagueQuestions ?? []), q], events: [...db.events, ev] });
        toast(`Frågan är skickad till ${name(toId)}. Svaret kommer i Idag.`);
      },

      answerColleague: (qid, answer) => {
        const m = me;
        const q = (db.colleagueQuestions ?? []).find((x) => x.id === qid);
        if (!m || !q) return;
        if (q.toId !== m.id) { toast('Frågan är ställd till någon annan.', 'fel'); return; }
        if (answer.trim().length < 5) { toast('Skriv ett svar.', 'fel'); return; }
        const at = new Date().toISOString();
        const ev: AppEvent = { id: uid('h'), at, actorId: m.id, needId: '', href: '/kollegor', text: `${m.name} har svarat på din fråga om ${q.about}.`, notify: [q.fromId], read: [] };
        commit({ ...db, colleagueQuestions: (db.colleagueQuestions ?? []).map((x) => (x.id === qid ? { ...x, answer: answer.trim(), answeredAt: at } : x)), events: [...db.events, ev] });
        toast('Ditt svar är skickat.');
      },

      markRead: (ids) => {
        if (!me) return;
        const only = ids ? new Set(ids) : null;
        commit({ ...db, events: db.events.map((e) => (e.notify.includes(me.id) && !e.read.includes(me.id) && (!only || only.has(e.id)) ? { ...e, read: [...e.read, me.id] } : e)) });
      },

      setPrefs: (p) => {
        if (!me) return;
        const cur = { ...DEFAULT_PREFS, ...db.preferences[me.id] };
        commit({ ...db, preferences: { ...db.preferences, [me.id]: { ...cur, ...p } } });
      },

      caseReview: (needId, a) =>
        mutateNeed(needId, (n) => {
          const m = require();
          if (a.type === 'underlag') return { need: setEvidence(n, m.id, a.evidence), ok: 'Underlaget är sparat.' };
          if (a.type === 'begar') {
            const next = requestReview(n, m.id);
            return { need: next, event: { text: `${m.name} ber dig granska fallet ”${n.title}” innan det märks som dokumenterat och publiceras som öppna data.`, notify: next.caseInfo!.review!.reviewers.filter((x) => x !== m.id), href: `/fall/${n.id}` }, ok: 'Granskningen är begärd.' };
          }
          if (a.type === 'godkann') {
            const next = approveCase(n, m.id, a);
            const done = next.caseInfo?.review?.status === 'verifierat';
            return { need: next, event: done ? { text: `Fallet ”${n.title}” är verifierat och kan publiceras som öppna data.`, notify: [next.caseInfo!.review!.requestedBy].filter((x) => x !== m.id), href: `/fall/${n.id}` } : undefined, ok: done ? 'Fallet är verifierat.' : 'Ditt godkännande är sparat. Fallet väntar på den andra granskaren.' };
          }
          const next = returnCase(n, m.id, a.note);
          return { need: next, event: { text: `${m.name} har återvisat fallet ”${n.title}”: ${a.note}`, notify: [next.caseInfo!.review!.requestedBy], href: `/fall/${n.id}` }, ok: 'Fallet är återvisat med din kommentar.' };
        }),

      setRoles: (personId, roles) => {
        if (!me) return;
        try { commit(setRolesLocal(db, me.id, personId, roles)); toast('Rollerna är ändrade.'); } catch (e) { toast(e instanceof DomainError ? e.message : 'Något gick fel.', 'fel'); }
      },
      linkNeeds: (needIds, title, reason) => {
        if (!me) return false;
        try { commit(createGroup(db, me.id, needIds, title, reason)); toast('Behoven är kopplade ihop. De ansvariga får veta det.'); return true; } catch (e) { toast(e instanceof DomainError ? e.message : 'Något gick fel.', 'fel'); return false; }
      },
      unlinkNeed: (groupId, needId) => {
        if (!me) return;
        try { commit(removeFromGroup(db, me.id, groupId, needId)); toast('Behovet är inte längre kopplat till gruppen.'); } catch (e) { toast(e instanceof DomainError ? e.message : 'Något gick fel.', 'fel'); }
      },
      savePortfolioReview: (decisions, note) => {
        if (!me) return false;
        try { commit(saveReview(db, me.id, decisions, note)); toast(`Genomgången är sparad med ${decisions.length} beslut. De som äger behoven har fått besked.`); return true; } catch (e) { toast(e instanceof DomainError ? e.message : 'Något gick fel.', 'fel'); return false; }
      },
      setApproval: (id, approval, note) => {
        if (!me) return;
        try {
          commit(decideRegistration(db, me.id, id, approval, note, new Date().toISOString()));
          toast(approval === 'godkand' ? 'Kontot är godkänt. Personen får besked och kan börja.' : approval === 'nekad' ? 'Kontot är nekat.' : 'Registreringen väntar igen.');
        } catch (e) { toast(e instanceof DomainError ? e.message : 'Något gick fel.', 'fel'); }
      },
      setSignupPolicy: (p) => { if (me?.isAdmin) { commit({ ...db, signupPolicy: p }); toast('Regeln för nya konton är sparad.'); } },
      setGallring: (g) => { if (me?.isAdmin) { commit({ ...db, gallring: g }); toast('Gallringsreglerna är sparade.'); } },
      runGallring: async () => {
        if (!me?.isAdmin) return;
        if (repo.kind === 'server') {
          try { const c = (await repo.rpc!('run_gallring')) as { utkast: number; notiser: number; logg: number }; toast(`Gallrat: ${c.utkast} utkast, ${c.notiser} notiser och ${c.logg} loggrader.`); } catch (e) { toast((e as Error).message, 'fel'); }
          return;
        }
        const r = gallra(db, me.id);
        setDb((prev) => { repo.save(r.db, prev); return r.db; });
        toast(`Gallrat: ${r.counts.utkast} utkast, ${r.counts.notiser} notiser och ${r.counts.logg} loggrader.`);
      },
      exportMyData: async () => {
        if (!me) return null;
        return repo.kind === 'server' ? repo.rpc!('my_data') : exportMyData(db, me.id);
      },
      deleteMyAccount: async () => {
        if (!me) return;
        if (repo.kind === 'server') {
          try { await repo.rpc!('delete_my_account'); const { getSupabase } = await import('./supabase'); await (await getSupabase())?.auth.signOut(); } catch (e) { toast((e as Error).message, 'fel'); }
          return;
        }
        try { const next = deleteAccount(db, me.id); setDb((prev) => { repo.save(next, prev); return next; }); setMeId(null); repo.saveSession(null); toast('Kontot är borttaget. Inskickade behov finns kvar utan ditt namn.'); } catch (e) { toast(e instanceof DomainError ? e.message : 'Något gick fel.', 'fel'); }
      },

      setOrg: (c) => {
        if (!me) return;
        // Med server ges rollerna mottagning och administratör av en administratör, inte av personen själv.
        const next0 = withOrg(me, c);
        const next = repo.kind === 'server' ? { ...next0, isCoordinator: me.isCoordinator, isAdmin: me.isAdmin } : { ...next0, isAdmin: me.isAdmin };
        commit({ ...db, people: db.people.map((p) => (p.id === me.id ? next : p)) });
        toast(next.isCoordinator && !me.isCoordinator ? 'Din plats i regionen är sparad. Du är nu också mottagning för nya behov.' : 'Din plats i regionen är sparad.');
      },

      resetDemo: () => { const fresh = repo.reset(); setDb(fresh); setDeviceDrafts([]); toast('Demonstrationsdatan är återställd.'); },
    };
  }, [db, meId, deviceDrafts, toasts, history, repo, commit, mutateNeed, toast, dismissToast]);

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore måste användas inom StoreProvider');
  return s;
}
