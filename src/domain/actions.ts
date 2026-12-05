// Nästa handling. En enda regel avgör vad en person behöver göra i ett behov,
// så att Idag, behovets överblick och platsen där handlingen utförs alltid visar samma sak.

import { portfolioItems } from './portfolio';
import type { Database, Need, RoleLens } from './types';
import { accessTo, coordinatorId, ownerId, roleOf } from './access';
import { isUnanswered } from './handover';
import { needsBeskedAction, tests } from './stage2';
import { addDays, formatDate, isPast, todayISO } from './util';
import { canClose, feedbackDue } from './followup';

/** Var på behovets sida handlingen görs. */
export type Anchor = 'besked' | 'val' | 'atagande' | 'overlamningar' | 'tester' | 'aterblick' | 'uppdrag' | 'mottagare' | 'inforande' | 'efter';

export interface Action {
  key: string;
  needId: string;
  needTitle: string;
  kind: string;
  title: string;
  meta: string;
  tone: 'action' | 'progress' | 'wait';
  group: 'svar' | 'atagande';
  anchor: Anchor;
  /** Vilket arbetsmoment handlingen gäller, för att välja tips och övning. */
  topic?: 'test' | 'aterblick' | 'intervju' | 'beslut' | 'overlamning' | 'infor';
  /** Ett datum eller en frist har passerat. */
  urgent?: boolean;
  /** Länk när handlingen inte görs i ett behov. */
  href?: string;
  /** Datum som handlingen gäller, för sortering i Idag. */
  due?: string;
  /** Elementet på behovssidan där just den här uppgiften görs, så att länken öppnar rätt sak. */
  target?: string;
  /** Uppgiften låser upp annat arbete och ska göras före. Texten säger varför. */
  unlocks?: string;
  /** Uppgiften väntar på en annan uppgift. Texten säger vilken. */
  waitsFor?: string;
  /** Vad som ingår och vilket beslut uppgiften ger underlag till. */
  detail?: string;
}

/** Länken till platsen där uppgiften görs. */
export function actionHref(a: Action): string {
  return a.href ?? `/behov/${a.needId}?till=${a.anchor}${a.target ? `&mal=${a.target}` : ''}`;
}

/** Mottagningens svarstid: besked inom en vecka från inskick (spec 5, Var saker sparas). */
export const BESKED_DAYS = 7;
export function beskedDue(n: Need): string | undefined {
  const from = (n.submittedAt ?? n.createdAt)?.slice(0, 10);
  return from ? addDays(from, BESKED_DAYS) : undefined;
}

export function actionsFor(db: Database, n: Need, me: string, now: Date = new Date()): Action[] {
  const name = (id?: string) => db.people.find((p) => p.id === id)?.name ?? 'någon';
  const role = roleOf(n, me);
  const base = { needId: n.id, needTitle: n.title };
  const out: Action[] = [];
  if (n.status === 'utkast') return out;

  // Efter stödet: avsluta när stödet är klart, och följ upp hur det gick.
  if (canClose(n, me)) out.push({ ...base, key: `${n.id}-avsluta`, kind: 'Är ni klara?', title: `Avsluta ”${n.title}” när ni har fått det ni behövde`, meta: 'Behovet hamnar bland dina avslutade. Du kan väcka det igen om något ändras.', tone: 'progress', group: 'svar', anchor: 'efter', target: 'efter-stodet' });
  if (feedbackDue(n, me, todayISO(now))) out.push({ ...base, key: `${n.id}-nojd`, kind: 'Hur gick det?', title: `Berätta hur stödet fungerade i ”${n.title}”`, meta: 'Tre frågor, en minut. Innovationsenheten använder svaren för att bli bättre.', tone: 'action', group: 'atagande', anchor: 'efter', target: 'efter-stodet' });

  // Inflödet: den i mottagningen som tagit eller fått behovet lämnar beskedet. Kollegorna ser vem som håller i det
  // i Samordning, och behov som ingen tagit samlas på ett kort i allActions.
  const meP = db.people.find((p) => p.id === me);
  if (n.status === 'inskickat' && meP?.isCoordinator && n.authorId !== me && coordinatorId(n) === me) {
    const due = beskedDue(n);
    const since = n.submittedAt ? Math.max(0, Math.round((now.getTime() - new Date(n.submittedAt).getTime()) / 86400000)) : 0;
    out.push({ ...base, key: `${n.id}-inflode`, kind: 'Lämna besked', title: n.title, meta: `Du håller i beskedet · ${name(n.authorId)}, ${n.unit} · har väntat ${since === 0 ? 'sedan idag' : since === 1 ? 'en dag' : `${since} dagar`}${due ? ` · besked senast ${formatDate(due, true)}` : ''}`, tone: 'wait', group: 'svar', anchor: 'besked', target: 'besked-form', urgent: !!due && isPast(due, now), due, unlocks: 'Verksamheten väntar på beskedet innan något annat kan hända.' });
  }

  // Besked som verksamheten själv ska agera på.
  if (needsBeskedAction(n) && (n.authorId === me || ownerId(n) === me)) {
    const doer = n.besked!.nextStepOwnerId;
    if (doer && doer !== me) {
      // Den som bara behöver läsa ser vem som gör nästa steg, inte steget som sin egen uppgift.
      out.push({ ...base, key: `${n.id}-besked`, kind: 'Läs beskedet', title: `Läs beskedet. ${name(doer).split(' ')[0]} äger nästa steg.`, meta: `${n.title} · ${name(doer)}: ${n.besked!.nextStep}`, tone: 'action', group: 'svar', anchor: 'besked' });
    } else {
      out.push({ ...base, key: `${n.id}-besked`, kind: 'Ditt nästa steg efter beskedet', title: n.besked!.nextStep, meta: `${n.title} · besked från ${name(n.besked!.givenBy)}`, tone: 'action', group: 'svar', anchor: 'besked' });
    }
  }

  for (const h of n.handovers) {
    if (h.toId === me && h.status === 'skickad') out.push({ ...base, key: h.id, kind: 'Fråga till dig', target: `ov-${h.id}`, title: h.question, meta: `Från ${name(h.fromId)} · svar önskas senast ${formatDate(h.due, true)}${isUnanswered(h, now) ? ' · fristen har passerat' : ''}`, tone: 'action', group: 'svar', anchor: 'mottagare', topic: 'overlamning', due: h.due });
    if (h.toId === me && h.status === 'bekraftad') out.push({ ...base, key: `${h.id}-b`, kind: 'Ditt besked', target: `ov-${h.id}`, title: h.question, meta: `Du har lovat att svara senast ${formatDate(h.confirmedDue, true)} · svaret går till ${name(ownerId(n))}`, tone: 'action', group: 'svar', anchor: 'mottagare', topic: 'overlamning', due: h.confirmedDue ?? h.due });
    if (coordinatorId(n) === me && (h.status === 'inte_nu' || h.status === 'inte_vi' || isUnanswered(h, now))) {
      out.push({ ...base, key: `${h.id}-r`, target: `ret-${h.id}`, kind: 'Lämna beskedet vidare', title: `Lämna beskedet om ”${h.question}” till ${name(ownerId(n))}`, meta: `${name(h.toId)}: ${h.status === 'inte_nu' ? `inte nu${h.notNowUntil ? `, tidigast ${formatDate(h.notNowUntil)}` : ''}` : h.status === 'inte_vi' ? 'inte vi' : 'inget svar, fristen har passerat'}`, tone: 'wait', group: 'svar', anchor: 'overlamningar', urgent: isUnanswered(h, now) });
    }
    if (h.status === 'tillbakalamnad' && !h.ownerChoice && ownerId(n) === me) out.push({ ...base, key: `${h.id}-v`, target: 'val-sek', unlocks: `${name(h.toId)} har lämnat sitt besked. Ert val avgör vad som händer härnäst${n.nextDecision ? ', också med beslutet som väntar' : ''}.`, kind: 'Välj hur ni går vidare', title: h.question, meta: h.returnText ?? '', tone: 'progress', group: 'svar', anchor: 'val', topic: 'beslut' });
  }

  for (const c of n.commitments) {
    if (c.status === 'klart' || c.status === 'avbrutet') continue;
    const infor = c.kind === 'infor';
    if (c.proposedOwnerId === me && !c.ownerId) out.push({ ...base, key: c.id, target: `at-${c.id}`, detail: commitmentDetail(c), kind: infor ? 'Steg i införandebeslutet, föreslaget till dig' : 'Föreslaget till dig', title: c.what, meta: `${n.title}${c.due ? ` · senast ${formatDate(c.due, true)}` : ''} · bekräfta eller tacka nej`, tone: 'action', group: 'svar', due: c.due, anchor: infor ? 'inforande' : 'atagande', topic: infor ? 'infor' : undefined });
    if (c.ownerId === me) out.push({ ...base, key: c.id, target: `at-${c.id}`, detail: commitmentDetail(c), kind: infor ? 'Steg i införandebeslutet' : c.kind === 'uppfoljning' ? 'Uppföljning' : 'Ditt åtagande', title: c.what, meta: `${n.title}${c.due ? ` · senast ${formatDate(c.due, true)}${isPast(c.due, now) ? ', datumet har passerat' : ''}` : ''}`, tone: isPast(c.due, now) ? 'wait' : 'action', urgent: isPast(c.due, now), due: c.due, group: 'atagande', anchor: infor ? 'inforande' : 'atagande', topic: infor ? 'infor' : /intervju|samtal|prata/i.test(c.what) ? 'intervju' : /test/i.test(c.what) ? 'test' : undefined });
  }

  const choiceFirst = n.handovers.find((h) => h.status === 'tillbakalamnad' && !h.ownerChoice && ownerId(n) === me);
  if (n.nextDecision?.byId === me) out.push({ ...base, key: `${n.id}-d`, waitsFor: choiceFirst ? `Välj först hur ni går vidare efter beskedet om ”${choiceFirst.question}”. Det valet påverkar beslutet.` : undefined, kind: 'Beslut att fatta', title: n.nextDecision.what, meta: `${n.title} · senast ${formatDate(n.nextDecision.due, true)}`, tone: 'progress', group: 'svar', anchor: 'tester', topic: 'beslut', due: n.nextDecision.due });

  // Tester
  const iWork = role === 'lokal' || role === 'helhetsagare';
  for (const t of tests(n)) {
    const mine = t.ownerId === me || (iWork && role === 'helhetsagare');
    if (t.status === 'planerat' && t.ownerId === me) out.push({ ...base, key: `${t.id}-s`, target: `test-${t.id}`, kind: 'Starta testet', title: t.change, meta: `${n.title} · förutsägelsen låses när ni startar`, tone: 'action', group: 'atagande', anchor: 'tester', topic: 'test' });
    if (t.status === 'pagar' && t.ownerId === me) {
      const late = isPast(t.plannedEnd, now);
      out.push({ ...base, key: `${t.id}-p`, target: `test-${t.id}`, kind: late ? 'Dokumentera vad ni såg i testet' : 'Mata in en mätpunkt', title: t.change, meta: `${n.title} · ${t.points.length} mätpunkter · testperioden ${late ? 'planerades sluta' : 'planeras sluta'} ${formatDate(t.plannedEnd)}`, tone: late ? 'progress' : 'action', urgent: late, group: 'atagande', anchor: 'tester', topic: 'test', due: t.plannedEnd });
    }
    if (t.status === 'klart' && iWork && mine) out.push({ ...base, key: `${t.id}-d`, target: `test-${t.id}`, kind: 'Besluta om testet', title: `Fortsätta, justera, avsluta eller gå mot införande: ${t.change}`, meta: `${n.title} · resultatet är dokumenterat`, tone: 'progress', group: 'svar', anchor: 'tester', topic: 'beslut' });
    if (t.status === 'beslutat' && t.ownerId === me && !n.decisions.some((d) => d.testId === t.id)) out.push({ ...base, key: `${t.id}-a`, target: `test-${t.id}`, kind: 'Gör en återblick', title: `Vad trodde ni, vad såg ni och vad ändrar ni? ${t.change}`, meta: `${n.title} · tar några minuter`, tone: 'progress', group: 'atagande', anchor: 'aterblick', topic: 'aterblick' });
  }

  // Införandebeslut
  if (n.implementation && !n.implementation.decisionId && ownerId(n) === me && n.commitments.filter((c) => c.kind === 'infor').every((c) => c.status === 'klart' || c.status === 'avbrutet')) {
    out.push({ ...base, key: `${n.id}-inf`, kind: 'Fatta införandebeslutet', title: 'Alla frågor i vägvalet är besvarade', meta: n.title, tone: 'progress', group: 'svar', anchor: 'inforande', topic: 'infor' });
  }

  const a = n.assignment;
  if (a?.closure === 'foreslaget' && (role === 'lokal' || role === 'helhetsagare') && a.moreSupport?.status !== 'vantar') out.push({ ...base, key: `${n.id}-a`, kind: 'Avslut föreslaget', title: 'Är ni redo att fortsätta själva?', meta: n.title, tone: 'progress', group: 'svar', anchor: 'uppdrag' });
  if (a?.moreSupport?.status === 'vantar' && coordinatorId(n) === me) out.push({ ...base, key: `${n.id}-m`, kind: 'Begäran om mer stöd', title: a.moreSupport.text, meta: n.title, tone: 'wait', group: 'svar', anchor: 'uppdrag' });
  return out;
}

export function allActions(db: Database, me: string, now: Date = new Date()): Action[] {
  const name = (id?: string) => db.people.find((p) => p.id === id)?.name ?? 'någon';
  const meP = db.people.find((p) => p.id === me);
  const questions: Action[] = (db.colleagueQuestions ?? []).filter((q) => q.toId === me && !q.answer).map((q) => ({
    key: q.id, needId: '', needTitle: q.about, kind: 'Fråga från en kollega', title: q.text, meta: `${name(q.fromId)} undrar om ${q.about}`, tone: 'action', group: 'svar', anchor: 'atagande', href: `/kollegor?fraga=${q.id}`,
  }));
  // Bara uppgifter i behov personen får öppna, och bara där personen ser den del där uppgiften görs.
  const ok = (a: Action) => {
    if (!a.needId) return true;
    const n = db.needs.find((x) => x.id === a.needId);
    if (!n || (n._access && n._access !== 'full' && a.anchor !== 'mottagare')) return false;
    const acc = accessTo(n, me, { isReception: meP?.isCoordinator });
    return acc.kind !== 'ingen' && (a.anchor === 'mottagare' || acc.kind !== 'mottagare');
  };
  const out = [...questions, ...db.needs.flatMap((n) => actionsFor(db, n, me, now))].filter(ok);
  // Reserv vid frånvaro: det kollegan håller i som samordnare visas för reserven under perioden.
  const today = todayISO(now);
  for (const [pid, pr] of Object.entries(db.preferences ?? {})) {
    if (pid === me || pr?.away?.backupId !== me || pr.away.from > today || pr.away.to < today) continue;
    const first = name(pid).split(' ')[0];
    for (const n of db.needs.filter((x) => coordinatorId(x) === pid && x.status !== 'avslutad')) {
      for (const a of actionsFor(db, n, pid, now).filter((x) => ['Lämna besked', 'Lämna beskedet vidare', 'Begäran om mer stöd'].includes(x.kind))) {
        const r = { ...a, key: `reserv-${a.key}`, kind: `Som reserv för ${first}: ${a.kind.toLowerCase()}`, meta: `${first} är borta till ${formatDate(pr.away.to)} · ${a.meta}` };
        if (ok(r)) out.push(r);
      }
    }
  }
  // Nya behov som ingen i mottagningen tagit: ett gemensamt kort, inte samma uppgift hos alla.
  if (meP?.isCoordinator) {
    const open = db.needs.filter((n) => n.status === 'inskickat' && !coordinatorId(n) && n.authorId !== me);
    if (open.length) {
      const dues = open.map((n) => beskedDue(n) ?? '9999').sort();
      out.push({ key: 'inflode-otagna', needId: '', needTitle: '', kind: 'Inflödet', title: open.length === 1 ? 'Ett nytt behov har ingen som håller i beskedet' : `${open.length} nya behov har ingen som håller i beskedet`, meta: `Ta ett själv eller fördela i Samordning · första besked senast ${formatDate(dues[0], true)}`, tone: 'wait', group: 'svar', anchor: 'besked', href: '/samordning/tur', due: dues[0], urgent: isPast(dues[0], now) });
    }
    // Portföljbeslut som ska prövas igen: ett gemensamt kort för stödteamet.
    const due = portfolioItems(db, now).filter((x) => x.due);
    if (due.length) {
      const first = due.map((x) => x.last!.reviewAt!).sort()[0];
      out.push({ key: 'portfolj-omprova', needId: '', needTitle: '', kind: 'Portföljen', title: due.length === 1 ? `Dags att pröva ”${due[0].title}” igen` : `${due.length} väntande behov ska prövas igen`,
        meta: 'Ta det i portföljgenomgången under Samordning', tone: 'wait', group: 'svar', anchor: 'besked', href: '/samordning/portfolj', due: first, urgent: true });
    }
  }
  return out;
}

const TONE_ORDER: Record<RoleLens, Action['tone'][]> = {
  chef: ['progress', 'action', 'wait'], samordnare: ['wait', 'action', 'progress'], specialist: ['action', 'wait', 'progress'],
  ledare: ['action', 'progress', 'wait'], medarbetare: ['action', 'progress', 'wait'],
};

/** Gör först väljs efter roll och brådska. Det som låser upp annat arbete går före, det som väntar på något annat går efter.
 *  Resten sorteras på datum, det som saknar datum sist (spec 7). */
export function orderActions(actions: Action[], lens: RoleLens) {
  const rank = (a: Action) => TONE_ORDER[lens].indexOf(a.tone) - (a.urgent ? 10 : 0) - (a.unlocks ? 3 : 0) + (a.waitsFor ? 6 : 0);
  const byDate = (a: Action, b: Action) => (a.due ?? '9999').localeCompare(b.due ?? '9999') || rank(a) - rank(b);
  const waiting = actions.filter((a) => a.group === 'svar').sort(byDate);
  const mine = actions.filter((a) => a.group === 'atagande').sort(byDate);
  const first = [...waiting, ...mine].sort((a, b) => rank(a) - rank(b) || byDate(a, b) || (a.group === 'svar' ? -1 : 1))[0] as Action | undefined;
  return { waiting, mine, first };
}

/** Vad åtagandet innebär och vilket beslut det hjälper. */
export function commitmentDetail(c: { detail?: string; prepares?: string }): string | undefined {
  return [c.detail, c.prepares && `Underlag till beslutet: ${c.prepares.charAt(0).toLowerCase()}${c.prepares.slice(1)}.`].filter(Boolean).join(' ') || undefined;
}
