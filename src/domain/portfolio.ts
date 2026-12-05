// Samordning över tid: koppla ihop liknande behov och pröva hela portföljen med jämna mellanrum.
// Varje beslut sparas i behovet, så att den som äger behovet ser vad som beslutades och varför.

import type { AppEvent, Database, Need, NeedGroup, PortfolioChoice, PortfolioDecision, PortfolioReview } from './types';
import { coordinatorId, ownerId } from './access';
import { signals } from './insights';
import { processStepOf, STEPS } from '../content/process';
import { DomainError, addDays, formatDate, todayISO, uid } from './util';

export const CHOICE_LABEL: Record<PortfolioChoice, string> = {
  driv: 'Driv vidare',
  vanta: 'Vänta',
  lamna: 'Lämna till verksamheten',
};

export const CHOICE_HELP: Record<PortfolioChoice, string> = {
  driv: 'Stödet fortsätter och har kapacitet för det.',
  vanta: 'Stödet pausar och prövar igen ett visst datum. Verksamheten får veta varför.',
  lamna: 'Stödet går inte vidare. Verksamheten kan arbeta vidare själv och väcka behovet igen.',
};

const isOpen = (n: Need) => n.status !== 'utkast' && n.status !== 'avslutad';
/** I portföljen finns behov som har fått besked. Nya behov tas om hand i inflödet först. */
const inPortfolio = (n: Need) => isOpen(n) && n.status !== 'inskickat';
const isCoord = (db: Database, by: string) => !!db.people.find((p) => p.id === by)?.isCoordinator;

/** Det senaste portföljbeslutet om ett behov. Ett beslut före en senare väckning räknas inte. */
export function latestDecision(n: Need): PortfolioDecision | undefined {
  const d = n.portfolio?.at(-1);
  if (!d) return undefined;
  const woke = n.reopenings?.at(-1)?.at;
  return woke && woke > d.at ? undefined : d;
}

export interface PortfolioItem {
  id: string;
  kind: 'need' | 'group';
  title: string;
  needs: Need[];
  units: string[];
  step: string;
  waitedDays: number;
  last?: PortfolioDecision;
  /** Väntar och omprövningsdatumet har passerat. */
  due: boolean;
  /** Har aldrig prövats i en genomgång. */
  undecided: boolean;
}

const STEP_N = (n: Need) => STEPS.findIndex((s) => s.id === processStepOf(n));

/** Det som prövas i genomgången: grupper som ett, övriga behov med besked ett och ett.
 *  En grupp är med när minst ett av dess behov har fått besked. Behov som lämnats till verksamheten är inte med. */
export function portfolioItems(db: Database, now = new Date()): PortfolioItem[] {
  const today = todayISO(now);
  const open = db.needs.filter(inPortfolio);
  const grouped = new Set<string>();
  const out: PortfolioItem[] = [];
  const make = (id: string, kind: PortfolioItem['kind'], title: string, needs: Need[]): PortfolioItem => {
    const last = needs.map(latestDecision).filter(Boolean).sort((a, b) => a!.at.localeCompare(b!.at)).at(-1);
    const first = needs.map((n) => n.submittedAt ?? n.createdAt).filter(Boolean).sort()[0] ?? now.toISOString();
    const furthest = needs.reduce((a, b) => (STEP_N(b) > STEP_N(a) ? b : a));
    return {
      id, kind, title, needs, units: [...new Set(needs.map((n) => n.unit))],
      step: STEPS.find((s) => s.id === processStepOf(furthest))?.label ?? '',
      waitedDays: Math.max(0, Math.round((now.getTime() - new Date(first).getTime()) / 86400000)),
      last, due: last?.choice === 'vanta' && !!last.reviewAt && last.reviewAt <= today, undecided: !last,
    };
  };
  for (const g of db.needGroups ?? []) {
    const needs = db.needs.filter((n) => g.needIds.includes(n.id) && isOpen(n));
    needs.forEach((n) => grouped.add(n.id));
    if (needs.some(inPortfolio)) out.push(make(g.id, 'group', g.title, needs));
  }
  for (const n of open) if (!grouped.has(n.id)) out.push(make(n.id, 'need', n.title || `Behov i ${n.unit}`, [n]));
  return out.filter((x) => x.last?.choice !== 'lamna');
}

/** Ordningen i genomgången: först det som ska prövas igen, sedan det som aldrig prövats, sedan det som väntat längst. */
export function reviewOrder(items: PortfolioItem[]): PortfolioItem[] {
  const rank = (x: PortfolioItem) => (x.due ? 0 : x.undecided ? 1 : x.last?.choice === 'vanta' ? 3 : 2);
  return [...items].sort((a, b) => rank(a) - rank(b) || b.waitedDays - a.waitedDays);
}

export function portfolioSummary(db: Database, now = new Date()) {
  const items = portfolioItems(db, now);
  const lamnade = db.needs.filter((n) => isOpen(n) && latestDecision(n)?.choice === 'lamna').length;
  return {
    items: items.length,
    driv: items.filter((x) => x.last?.choice === 'driv').length,
    vanta: items.filter((x) => x.last?.choice === 'vanta').length,
    due: items.filter((x) => x.due).length,
    undecided: items.filter((x) => x.undecided).length,
    lamnade,
    lastReview: [...(db.portfolioReviews ?? [])].sort((a, b) => a.at.localeCompare(b.at)).at(-1),
  };
}

/** Förslag att koppla ihop: grupper av liknande behov från olika verksamheter som inte redan är kopplade. */
export function linkSuggestions(db: Database): { needIds: string[]; title: string; seen: string }[] {
  const taken = new Set((db.needGroups ?? []).flatMap((g) => g.needIds));
  return signals(db)
    .filter((s) => s.kind === 'liknande')
    .map((s) => ({ needIds: s.needIds.filter((id) => !taken.has(id) && isOpen(db.needs.find((n) => n.id === id)!)), title: s.title, seen: s.seen }))
    .filter((s) => s.needIds.length >= 2 && new Set(s.needIds.map((id) => db.needs.find((n) => n.id === id)!.unit)).size >= 2);
}

const peopleOf = (n: Need) => [...new Set([n.authorId, ownerId(n), coordinatorId(n)].filter(Boolean) as string[])];

function event(by: string, needId: string, text: string, notify: string[], at: string, href?: string): AppEvent {
  return { id: uid('h'), at, actorId: by, needId, href, text, notify: notify.filter((x) => x !== by), read: [] };
}

/** Koppla ihop liknande behov. Ett behov kan bara ingå i en grupp; det flyttas om det redan ingår i en annan. */
export function createGroup(db: Database, by: string, needIds: string[], title: string, reason: string, now = new Date()): Database {
  if (!isCoord(db, by)) throw new DomainError('Samordnare kopplar ihop behov.');
  const ids = [...new Set(needIds)].filter((id) => db.needs.some((n) => n.id === id && isOpen(n)));
  if (ids.length < 2) throw new DomainError('Välj minst två öppna behov att koppla ihop.');
  if (title.trim().length < 3) throw new DomainError('Ge gruppen ett namn, till exempel det gemensamma problemet.');
  const at = now.toISOString();
  const g: NeedGroup = { id: uid('grupp'), title: title.trim(), needIds: ids, reason: reason.trim(), createdBy: by, at };
  const groups = (db.needGroups ?? []).map((x) => ({ ...x, needIds: x.needIds.filter((id) => !ids.includes(id)) })).filter((x) => x.needIds.length >= 2);
  const events = db.needs.filter((n) => ids.includes(n.id)).map((n) => event(by, n.id,
    `Behovet är kopplat ihop med ${ids.length - 1} liknande ${ids.length - 1 === 1 ? 'behov' : 'behov'} i andra verksamheter (${g.title}). Samordnaren föreslår att ni pratar med varandra innan någon börjar för sig.`,
    peopleOf(n), at, `/behov/${n.id}`));
  return {
    ...db,
    needGroups: [...groups, g],
    needs: db.needs.map((n) => (ids.includes(n.id) ? { ...n, groupId: g.id } : n.groupId && !groups.some((x) => x.id === n.groupId) && n.groupId !== g.id ? { ...n, groupId: undefined } : n)),
    events: [...db.events, ...events],
  };
}

/** Ta bort ett behov ur en grupp. En grupp med färre än två behov upphör. */
export function removeFromGroup(db: Database, by: string, groupId: string, needId: string): Database {
  if (!isCoord(db, by)) throw new DomainError('Samordnare ändrar grupperna.');
  const g = (db.needGroups ?? []).find((x) => x.id === groupId);
  if (!g) throw new DomainError('Gruppen finns inte.');
  const left = g.needIds.filter((id) => id !== needId);
  const keep = left.length >= 2;
  return {
    ...db,
    needGroups: keep ? db.needGroups!.map((x) => (x.id === groupId ? { ...x, needIds: left } : x)) : db.needGroups!.filter((x) => x.id !== groupId),
    needs: db.needs.map((n) => (n.id === needId || (!keep && n.groupId === groupId) ? { ...n, groupId: undefined } : n)),
  };
}

export interface DecisionInput { targetId: string; choice: PortfolioChoice; reason: string; reviewAt?: string }

/** Kontroll före sparande. Ger en text per beslut som inte går att spara. */
export function decisionProblem(d: DecisionInput, today: string): string | undefined {
  if (d.choice === 'vanta') {
    if (!d.reviewAt) return 'Välj när beslutet ska prövas igen.';
    if (d.reviewAt <= today) return 'Datumet för omprövning måste ligga framåt i tiden.';
    if (d.reviewAt > addDays(today, 366)) return 'Pröva igen inom ett år.';
  }
  if (d.choice !== 'driv' && d.reason.trim().length < 10) return 'Skriv varför, så att verksamheten förstår beslutet.';
  return undefined;
}

const DECISION_TEXT = (choice: PortfolioChoice, reason: string, reviewAt?: string) =>
  choice === 'driv' ? `Portföljgenomgången: stödet driver behovet vidare.${reason ? ` ${reason}` : ''}`
    : choice === 'vanta' ? `Portföljgenomgången: behovet väntar och prövas igen ${formatDate(reviewAt)}. Skäl: ${reason}`
      : `Portföljgenomgången: stödet går inte vidare med behovet. Skäl: ${reason} Ni kan arbeta vidare själva och väcka behovet igen om något ändras.`;

/** Spara en portföljgenomgång. Beslut om en grupp gäller alla öppna behov i den. Den som äger varje behov får besked. */
export function saveReview(db: Database, by: string, decisions: DecisionInput[], note: string, now = new Date()): Database {
  if (!isCoord(db, by)) throw new DomainError('Samordnare fattar portföljbesluten.');
  if (!decisions.length) throw new DomainError('Fatta minst ett beslut innan du sparar genomgången.');
  const today = todayISO(now);
  for (const d of decisions) { const p = decisionProblem(d, today); if (p) throw new DomainError(p); }
  const at = now.toISOString();
  const reviewId = uid('genomgang');
  const items = portfolioItems(db, now);
  const touched = new Map<string, PortfolioDecision>();
  const review: PortfolioReview = { id: reviewId, at, by, note: note.trim(), items: [] };
  for (const d of decisions) {
    const item = items.find((x) => x.id === d.targetId);
    if (!item) throw new DomainError('Ett av besluten gäller ett behov som inte längre är öppet.');
    const dec: PortfolioDecision = { at, by, choice: d.choice, reason: d.reason.trim(), reviewAt: d.choice === 'vanta' ? d.reviewAt : undefined, reviewId, groupId: item.kind === 'group' ? item.id : undefined };
    for (const n of item.needs) touched.set(n.id, dec);
    review.items.push({ targetId: item.id, kind: item.kind, title: item.title, choice: d.choice, reason: dec.reason, reviewAt: dec.reviewAt, needIds: item.needs.map((n) => n.id) });
  }
  const events = db.needs.filter((n) => touched.has(n.id)).map((n) => { const d = touched.get(n.id)!; return event(by, n.id, DECISION_TEXT(d.choice, d.reason, d.reviewAt), peopleOf(n), at, `/behov/${n.id}`); });
  return {
    ...db,
    needs: db.needs.map((n) => (touched.has(n.id) ? { ...n, portfolio: [...(n.portfolio ?? []), touched.get(n.id)!] } : n)),
    portfolioReviews: [...(db.portfolioReviews ?? []), review],
    events: [...db.events, ...events],
  };
}

/** Förslag på omprövningsdatum: tre månader fram, avrundat till närmaste måndag. */
export function defaultReviewAt(now = new Date()): string {
  const d = new Date(addDays(todayISO(now), 91) + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + ((8 - d.getUTCDay()) % 7));
  return d.toISOString().slice(0, 10);
}
