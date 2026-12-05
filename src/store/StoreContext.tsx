import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { AppEvent, BeskedType, Commitment, Database, DecisionNote, Gallring, Need, OwnerChoice, Person, Preferences } from '../domain/types';
import { applyHandoverAction, createHandover, type HandoverAction } from '../domain/handover';
import { confirmClosure, decideMoreSupport, proposeClosure, requestMoreSupport } from '../domain/closure';
import { beskedDef } from '../domain/besked';
import { coordinatorId, ownerId, roleOf } from '../domain/access';
import { DomainError, todayISO, uid } from '../domain/util';
import { LocalRepository, type Repository } from './repository';
import { chooseChallenge, completeChallenge, milestonesOf, thank } from '../domain/engagement';
import { ackBesked, addPoint, afterClosure, createTest, decideTest, finishTest, implementationBlockers, setCapability, startImplementation, startTest } from '../domain/stage2';
import type { Assessment, CapabilityState, Obstacle, TestDecision, TestPoint } from '../domain/types';
import { addAssessment, createObstacle } from '../domain/coordination';
import { DEFAULT_PREFS } from './seed';
import { withOrg, type OrgChoice } from '../domain/org';
import { suggestTheme } from '../domain/ai';
import { diaryHooks } from '../domain/diarium';
import { approveCase, requestReview, returnCase } from '../domain/verification';
import { dueReminders, toEvents } from '../domain/reminders';
import { deleteAccount, exportMyData, gallra, setRolesLocal, withAudit } from '../domain/audit';

interface Toast { id: number; text: string; kind: 'ok' | 'fel' }

interface Store {
  /** Lokal demonstration eller delad data på en server. */
  mode: 'lokal' | 'server';
  logout: () => void;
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
  sendHandover: (needId: string, toId: string, question: string, wantedAnswer: string, due: string) => void;
  handoverAction: (needId: string, handoverId: string, action: HandoverAction) => void;
  ownerChoose: (needId: string, handoverId: string, choice: Omit<OwnerChoice, 'at'>) => void;
  proposeCommitment: (needId: string, c: { what: string; proposedOwnerId?: string; due?: string; prepares?: string }) => void;
  commitmentAction: (needId: string, cid: string, action: 'bekrafta' | 'pagar' | 'klart' | 'avbrutet' | 'datum' | 'foresla', value?: string) => void;
  askColleague: (toId: string, about: string, text: string) => void;
  thank: (needId: string, toId: string, forWhat: string) => void;
  assess: (needId: string, a: Omit<Assessment, 'id' | 'by' | 'at'>) => void;
  setBackup: (needId: string, personId: string) => void;
  explore: (needId: string, a: { type: 'omprova'; seen: string; alternative: string; wouldChange: string } | { type: 'motexempel'; text: string } | { type: 'be_om_motexempel' }) => void;
  obstacle: (a: { type: 'skapa'; description: string; owningFunction: string; level: Obstacle['level']; needIds: string[] } | { type: 'koppla'; id: string; needId: string } | { type: 'status'; id: string; status: Obstacle['status']; ownerId?: string } | { type: 'besluta'; id: string; text: string }) => void;
  externalSignal: (a: { type: 'skapa'; seen: string; source: string; decision: string; trigger: string; linkedNeedId?: string; linkedQuestion?: string } | { type: 'stod'; id: string }) => void;
  watchTheme: (theme: string, on: boolean) => void;
  challenge: (needId: string, a: { type: 'valj'; text: string } | { type: 'klar'; id: string }) => void;
  answerColleague: (qid: string, answer: string) => void;
  addDecision: (needId: string, note: Omit<DecisionNote, 'id' | 'at' | 'by'>, newFormulation?: string) => void;
  registerOwnTest: (needId: string, observation: string) => void;
  closure: (needId: string, action: 'foresla' | 'bekrafta' | 'mer_stod' | 'bevilja' | 'avsla', text?: string, date?: string, answers?: { selfLead: string; nextStepBy: string; returnWhen: string }) => void;
  markRead: () => void;
  testAction: (needId: string, a: TestAct) => void;
  implementation: (needId: string, a: { type: 'starta'; scope?: 'enhet' | 'forvaltning' | 'region' } | { type: 'besluta'; text: string; level: 'verksamheten' | 'ledningen'; basis: string }) => void;
  capability: (needId: string, cap: string, state: CapabilityState, evidence: string, ledBy?: string, nextBy?: string) => void;
  ackBesked: (needId: string, asCommitment: boolean) => void;
  watchSignal: (signalId: string, w: { trigger: string; decision: string } | null) => void;
  setPrefs: (p: Partial<Preferences>) => void;
  setRoles: (personId: string, roles: { isCoordinator: boolean; isAdmin: boolean }) => void;
  setGallring: (g: Gallring) => void;
  runGallring: () => Promise<void>;
  exportMyData: () => Promise<unknown>;
  deleteMyAccount: () => Promise<void>;
  caseReview: (needId: string, a: { type: 'begar' } | { type: 'godkann'; facts: boolean; noPersonalData: boolean; openData: boolean; note?: string } | { type: 'atervisa'; note: string }) => void;
  /** Ändrar förvaltning, enhet, nivå och stödroll i den egna profilen. */
  setOrg: (c: OrgChoice) => void;
  resetDemo: () => void;
  toast: (text: string, kind?: 'ok' | 'fel') => void;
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

  const toast = useCallback((text: string, kind: 'ok' | 'fel' = 'ok') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, kind }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 5000);
  }, []);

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
          const res = { ...res0, need: reg.need };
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

  const store = useMemo<Store>(() => {
    const me = db.people.find((p) => p.id === meId) ?? null;
    const person = (id?: string) => db.people.find((p) => p.id === id);
    const name = (id?: string) => person(id)?.name ?? 'okänd';
    const require = () => { if (!me) throw new DomainError('Logga in för att göra det här.'); return me; };

    return {
      db, me, deviceDrafts, toasts, toast,
      prefs: { ...DEFAULT_PREFS, ...(meId ? db.preferences[meId] : {}) },
      person,
      need: (id) => db.needs.find((n) => n.id === id) ?? deviceDrafts.find((n) => n.id === id),

      mode: repo.kind,
      logout: () => { void import('./supabase').then(({ supabase }) => supabase?.auth.signOut()); },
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
          unit: draft.unit || m.unit, theme: draft.theme || suggestTheme(draft)[0]?.theme || 'Övrigt',
          formulations: draft.formulations.length ? draft.formulations : [{ text: draft.title, at: new Date().toISOString(), by: m.id }],
          participants: draft.participants.length ? draft.participants : [{ personId: m.id, role: 'helhetsagare' }],
        };
        const watchers = (db.themeWatches?.[draft.theme] ?? []).filter((x) => !coords.includes(x) && x !== m.id);
        const ev: AppEvent = { id: uid('h'), at: new Date().toISOString(), actorId: m.id, needId: draft.id, text: `Nytt behov i inflödet: ”${draft.title}”`, notify: coords, read: [] };
        // Den som bevakar ett tema får veta att något kommit in, men inte vad, eftersom hen inte deltar i behovet.
        const watchEv: AppEvent[] = watchers.length ? [{ id: uid('h'), at: ev.at, actorId: m.id, needId: '', href: '/oversikt/landskap', text: `Ett nytt behov inom ${draft.theme.toLowerCase()} har kommit in.`, notify: watchers, read: [] }] : [];
        const exists = db.needs.some((x) => x.id === draft.id);
        const reg = diaryHooks(db, db.needs.find((x) => x.id === draft.id), updated, m.id);
        commit({ ...reg.db, needs: exists ? db.needs.map((x) => (x.id === draft.id ? reg.need : x)) : [...db.needs, reg.need], events: [...db.events, ev, ...watchEv] });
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

      sendHandover: (needId, toId, question, wantedAnswer, due) =>
        mutateNeed(needId, (n) => {
          const m = require();
          if (coordinatorId(n) !== m.id) throw new DomainError('Bara stödsamordnaren kan lämna över en fråga.');
          const h = createHandover({ fromId: m.id, toId, question, wantedAnswer, due });
          return {
            need: { ...n, handovers: [...n.handovers, h] },
            event: { text: `${m.name} lämnar över en fråga till dig: ”${h.question}”. Svar önskas senast ${due}.`, notify: [toId] },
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
            lamna_tillbaka: { to: [owner, h.toId], text: `Besked om ”${h.question}”: ${next.returnText} Välj hur ni går vidare.`, ok: 'Frågan är tillbakalämnad med besked. Din del är klar när helhetsägaren valt väg.' },
            besvara: { to: [owner, h.fromId], text: `${m.name} har besvarat ”${h.question}”.`, ok: `Ditt besked är skickat till ${name(owner)}.` },
            komplettera: { to: [owner], text: `${m.name} har skickat en komplettering om ”${h.question}”.`, ok: `Kompletteringen är skickad till ${name(owner)}.` },
          };
          const info = notify[action.type];
          return { need: { ...n, handovers: n.handovers.map((x) => (x.id === h.id ? next : x)) }, event: { text: info.text, notify: info.to.filter((x) => x !== m.id) }, ok: info.ok };
        }),

      ownerChoose: (needId, handoverId, choice) =>
        mutateNeed(needId, (n) => {
          const m = require();
          if (roleOf(n, m.id) !== 'helhetsagare') throw new DomainError('Bara helhetsägaren väljer väg.');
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
          const item: Commitment = { id: uid('c'), what: c.what.trim(), due: c.due, prepares: c.prepares, status: selfOwned ? 'bekraftat' : 'foreslaget', ownerId: selfOwned ? m.id : undefined, proposedOwnerId: selfOwned ? undefined : c.proposedOwnerId };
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
            if (c.ownerId !== m.id && r !== 'helhetsagare') throw new DomainError('Bara ägaren eller helhetsägaren kan ändra datum.');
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
          if (roleOf(n, m.id) !== 'helhetsagare') throw new DomainError('Införandebeslutet fattas av helhetsägaren, eller av ledningen om det går utöver eget mandat.');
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
            if (a.type === 'besluta') {
              if (a.text.trim().length < 5) throw new DomainError('Skriv vad som beslutades.');
              next = list.map((x) => (x.id === a.id ? { ...x, decision: { text: a.text.trim(), at: new Date().toISOString(), by: m.id }, status: x.status === 'nytt' ? 'agt' : x.status } : x)); msg = 'Beslutet är sparat med hindret.';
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
          if (a.seen.trim().length < 10 || !a.source.trim() || !a.decision.trim() || !a.trigger.trim()) { toast('Svara på alla fyra frågorna: vad ni såg, varifrån, vilket beslut det kan påverka och vad som skulle få er att agera.', 'fel'); return; }
          commit({ ...db, externalSignals: [...list, { id: uid('sig'), by: m.id, at: new Date().toISOString(), seen: a.seen.trim(), source: a.source.trim(), decision: a.decision.trim(), trigger: a.trigger.trim(), linkedNeedId: a.linkedNeedId || undefined, linkedQuestion: a.linkedQuestion?.trim() || undefined, supporters: [] }] });
          toast('Signalen är delad. Kollegor kan nu se den och ansluta.');
          return;
        }
        commit({ ...db, externalSignals: list.map((x) => (x.id === a.id ? { ...x, supporters: x.supporters.includes(m.id) ? x.supporters.filter((y) => y !== m.id) : [...x.supporters, m.id] } : x)) });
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

      markRead: () => {
        if (!me) return;
        commit({ ...db, events: db.events.map((e) => (e.notify.includes(me.id) && !e.read.includes(me.id) ? { ...e, read: [...e.read, me.id] } : e)) });
      },

      setPrefs: (p) => {
        if (!me) return;
        const cur = { ...DEFAULT_PREFS, ...db.preferences[me.id] };
        commit({ ...db, preferences: { ...db.preferences, [me.id]: { ...cur, ...p } } });
      },

      caseReview: (needId, a) =>
        mutateNeed(needId, (n) => {
          const m = require();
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
          try { await repo.rpc!('delete_my_account'); const { supabase } = await import('./supabase'); await supabase?.auth.signOut(); } catch (e) { toast((e as Error).message, 'fel'); }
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
  }, [db, meId, deviceDrafts, toasts, repo, commit, mutateNeed, toast]);

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore måste användas inom StoreProvider');
  return s;
}
