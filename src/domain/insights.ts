// Översikt, signaler och mätning. Allt härleds ur behoven och lagras aldrig.
// Måtten gäller flödet och lärandet, aldrig enskilda medarbetare.

import type { Database, ExternalSignal, Need, Person } from './types';
import { supportCatalog } from './content';
import { risksFor } from './risks';
import { isUnanswered } from './handover';
import { todayISO } from './util';

// ---------- Var i arbetet behovet befinner sig ----------

export type Stage = 'inkommet' | 'besked' | 'forsta' | 'testa' | 'sjalva' | 'pausat' | 'avslutat';

export const STAGES: { id: Stage; label: string; hint: string }[] = [
  { id: 'inkommet', label: 'Inkommet', hint: 'Väntar på besked' },
  { id: 'besked', label: 'Besked', hint: 'Vägvisning eller överlämning' },
  { id: 'forsta', label: 'Förstå', hint: 'Intervjuer och observationer' },
  { id: 'testa', label: 'Testa', hint: 'Ett litet test pågår' },
  { id: 'sjalva', label: 'Fortsätta själva', hint: 'Verksamheten leder' },
  { id: 'pausat', label: 'Pausat', hint: 'Med villkor för att återuppta' },
  { id: 'avslutat', label: 'Avslutat', hint: 'Med lärdom' },
];

export function stageOf(n: Need): Stage {
  if (n.status === 'inskickat' || n.status === 'utkast') return 'inkommet';
  if (n.status === 'besked') return 'besked';
  if (n.status === 'pausad') return 'pausat';
  if (n.status === 'avslutad') return 'avslutat';
  if (n.milestones.some((m) => m.observation) || n.assignment?.closure === 'foreslaget' ||
      n.milestones.some((m) => /tar över/i.test(m.text))) return 'sjalva';
  if ((n.tests ?? []).length || n.commitments.some((c) => /test/i.test(c.what) && c.status !== 'avbrutet' && c.ownerId)) return 'testa';
  return 'forsta';
}

// ---------- Var det väntar ----------

export interface WaitRow { id: string; label: string; open: number; overdue: number; oldestDays: number }

const daysBetween = (a: string, b: string) => Math.round((new Date(b.slice(0, 10) + 'T12:00:00').getTime() - new Date(a.slice(0, 10) + 'T12:00:00').getTime()) / 86400000);

/** Öppna överlämningar per stödfunktion, plus det som väntar på verksamhetens egna val. */
export function waitingBySupport(db: Database, now: Date = new Date()): WaitRow[] {
  const today = todayISO(now);
  const byPerson = (id: string) => db.people.find((p) => p.id === id);
  const rows = new Map<string, WaitRow>();
  const row = (id: string, label: string) => {
    if (!rows.has(id)) rows.set(id, { id, label, open: 0, overdue: 0, oldestDays: 0 });
    return rows.get(id)!;
  };
  for (const n of db.needs) {
    if (n.status === 'avslutad' || n.status === 'utkast') continue;
    for (const h of n.handovers) {
      if (!['skickad', 'bekraftad', 'inte_nu'].includes(h.status)) continue;
      const actorId = byPerson(h.toId)?.supportActorId ?? 'ovrigt';
      const r = row(actorId, supportCatalog(db, true).find((a) => a.id === actorId)?.name ?? 'Övriga');
      r.open += 1;
      if (isUnanswered(h, now)) r.overdue += 1;
      const sent = h.history.find((e) => e.action === 'skickad')?.at ?? h.due;
      r.oldestDays = Math.max(r.oldestDays, daysBetween(sent, today));
    }
    if (n.status === 'inskickat') {
      const r = row('mottagning', 'Mottagningen (besked)');
      r.open += 1;
      r.oldestDays = Math.max(r.oldestDays, daysBetween(n.submittedAt ?? n.createdAt, today));
    }
    for (const h of n.handovers) {
      if (h.status === 'tillbakalamnad' && !h.ownerChoice) {
        const r = row('val', 'De ansvariga chefernas val');
        r.open += 1;
      }
    }
  }
  return [...rows.values()].sort((a, b) => b.overdue - a.overdue || b.open - a.open);
}

// ---------- Liknande behov och signaler ----------

const STOP = new Set(('och att det som en ett i på för med av till är inte vi de den har kan om vad hur när var ska så men eller från vid efter ' +
  'sin sina sitt deras vår våra oss dem man mer många alla ännu just bara också där här detta dessa vet behöver får gör blir ' +
  'någon något några utan under över mellan tid ofta ställs inställd inställda hjälpte hjälpa hjälp test testa vill gånger gången färre annat vilket vilka fungerar frågor fråga system första flera finns stället kommer komma').split(' '));

export function tokens(text: string): Set<string> {
  const out = new Set<string>();
  const norm = text.toLowerCase().replace(/\bbok(a|ar|ade)? om\b/g, 'ombokning');
  for (const raw of norm.split(/[^a-zåäöé]+/)) {
    if (raw.length < 4 || STOP.has(raw)) continue;
    // Enkel stamning: ta bort vanliga svenska ändelser.
    const stem = raw.replace(/(ningarna|ningar|ningen|arna|erna|orna|ande|ende|ning|aren|arnas|ade|are|ens|ets|het|en|et|ar|er|or|na|a|e|s)$/, '');
    if (stem.length >= 4 && !STOP.has(stem)) out.add(stem.slice(0, 6));
  }
  return out;
}

export function needText(n: Need): string {
  return [n.title, n.title, ...Object.values(n.answers).map((a) => a.text), n.formulations.at(-1)?.text ?? ''].join(' ');
}

export function similarity(a: Need, b: Need): { score: number; shared: string[] } {
  const ta = tokens(needText(a)), tb = tokens(needText(b));
  const shared = [...ta].filter((t) => tb.has(t));
  const union = new Set([...ta, ...tb]).size || 1;
  return { score: shared.length / union, shared };
}

/** Visar ett riktigt ord i stället för en ordstam. */
export function wordFor(stem: string, texts: string[]): string {
  for (const t of texts) {
    const m = t.toLowerCase().match(new RegExp(`(?:^|[^a-zåäöé])(${stem}[a-zåäöé]*)`));
    if (m) return m[1];
  }
  return stem;
}

export const SIMILAR_THRESHOLD = 0.1;

export function similarNeeds(need: Need, all: Need[], limit = 3) {
  return all
    .filter((n) => n.id !== need.id && n.status !== 'utkast')
    .map((n) => ({ need: n, ...similarity(need, n) }))
    .filter((x) => x.score >= SIMILAR_THRESHOLD && x.shared.length >= 2)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

export interface Signal {
  id: string;
  kind: 'liknande' | 'flaskhals' | 'tema' | 'larande';
  title: string;
  seen: string;
  why: string;
  suggestion: string;
  needIds: string[];
}

export function signals(db: Database, now: Date = new Date()): Signal[] {
  const live = db.needs.filter((n) => n.status !== 'utkast');
  const out: Signal[] = [];

  // 1. Liknande behov från olika enheter. Mindre grupper som ingår i större slås ihop.
  const groups = live.filter((a) => a.status !== 'avslutad').map((a) => {
    const sim = similarNeeds(a, live, 5);
    return { ids: [a.id, ...sim.map((x) => x.need.id)], shared: [...new Set(sim.flatMap((x) => x.shared))] };
  }).filter((g) => g.ids.length >= 2 && new Set(g.ids.map((id) => live.find((n) => n.id === id)!.unit)).size >= 2);
  // Grupper som delar minst två behov slås ihop, så att samma mönster inte visas många gånger när behoven är många.
  const kept: { ids: string[]; shared: string[] }[] = [];
  for (const g of [...groups].sort((a, b) => b.ids.length - a.ids.length)) {
    const host = kept.find((k) => g.ids.filter((id) => k.ids.includes(id)).length >= Math.min(2, g.ids.length));
    if (host) { host.ids = [...new Set([...host.ids, ...g.ids])].slice(0, 12); host.shared = host.shared.filter((w) => g.shared.includes(w)).length ? host.shared.filter((w) => g.shared.includes(w)) : host.shared; }
    else kept.push({ ids: [...g.ids], shared: [...g.shared] });
  }
  kept.sort((a, b) => b.ids.length - a.ids.length);
  for (const g of kept.slice(0, 8)) {
    const list = g.ids.map((id) => live.find((n) => n.id === id)!);
    const units = new Set(list.map((n) => n.unit));
    out.push({
      id: `lik-${g.ids[0]}`, kind: 'liknande',
      title: `${list.length} behov från ${units.size} verksamheter liknar varandra`,
      seen: `Gemensamma ord: ${g.shared.slice(0, 4).map((w) => wordFor(w, list.map(needText))).join(', ')}.${list.some((n) => n.status === 'avslutad') ? ' Minst ett av dem är redan avslutat med en lärdom.' : ''}`,
      why: 'Den som redan har prövat något kan spara veckor åt nästa. Två verksamheter som löser samma problem var för sig kostar dubbelt.',
      suggestion: 'Samordnaren föreslår ett gemensamt samtal och frågar de ansvariga cheferna om de vill kopplas ihop.',
      needIds: g.ids,
    });
  }

  // 2. Flaskhalsar hos en stödfunktion.
  for (const r of waitingBySupport(db, now)) {
    if (r.overdue >= 1 || r.open >= 3) {
      out.push({
        id: `flask-${r.id}`, kind: 'flaskhals',
        title: `Frågor väntar hos ${r.label}`,
        seen: `${r.open} öppna frågor${r.overdue ? `, varav ${r.overdue} där svarsfristen har passerat` : ''}. Den äldsta har väntat ${r.oldestDays} dagar.`,
        why: 'När en stödfunktion inte hinner svara hamnar arbetet mellan stolarna. Det handlar om kapacitet, inte om enskilda personer.',
        suggestion: 'Ta upp det i veckans genomgång. Fråga om ”inte nu” med ett datum är ett ärligare besked.',
        needIds: db.needs.filter((n) => n.handovers.some((h) => (db.people.find((p) => p.id === h.toId)?.supportActorId ?? 'ovrigt') === r.id && ['skickad', 'bekraftad', 'inte_nu'].includes(h.status))).map((n) => n.id),
      });
    }
  }

  // 3. Teman som återkommer.
  const byTheme = new Map<string, Need[]>();
  for (const n of live) byTheme.set(n.theme, [...(byTheme.get(n.theme) ?? []), n]);
  for (const [theme, list] of byTheme) {
    if (list.length >= 3) {
      out.push({
        id: `tema-${theme}`, kind: 'tema',
        title: `${theme} återkommer i ${list.length} behov`,
        seen: `Behoven kommer från ${new Set(list.map((n) => n.unit)).size} verksamheter.`,
        why: 'Ett återkommande tema kan vara ett tecken på ett gemensamt problem som ingen enskild verksamhet äger.',
        suggestion: 'Lyft temat till ledningen som ett möjligt strategiskt behov.',
        needIds: list.map((n) => n.id),
      });
    }
  }

  // 4. Lärdomar att återanvända.
  const lessons = live.filter((n) => n.assignment?.nextTimeAnswer);
  if (lessons.length) {
    out.push({
      id: 'lardomar', kind: 'larande',
      title: `${lessons.length} avslutade behov har en lärdom att dela`,
      seen: lessons.map((n) => `”${n.assignment!.nextTimeAnswer}”`).slice(0, 2).join(' '),
      why: 'Lärdomar som skrivs ner vid avslut kan användas av nästa verksamhet som möter samma sak.',
      suggestion: 'Visa lärdomen när någon beskriver ett liknande behov.',
      needIds: lessons.map((n) => n.id),
    });
  }
  return out;
}

// ---------- Mätning ----------

export interface Metric { id: string; label: string; value: string; detail: string; share?: number; group: 'flode' | 'larande' }

const median = (xs: number[]) => {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

export function metrics(db: Database, now: Date = new Date()): Metric[] {
  const live = db.needs.filter((n) => n.status !== 'utkast');
  const toBesked = live.filter((n) => n.besked && n.submittedAt).map((n) => daysBetween(n.submittedAt!, n.besked!.at));
  const handovers = live.flatMap((n) => n.handovers);
  const answered = handovers.filter((h) => h.history.some((e) => e.action !== 'skickad'));
  const inTime = answered.filter((h) => {
    const first = h.history.find((e) => e.action !== 'skickad');
    return first && first.at.slice(0, 10) <= h.due;
  });
  const openCommitments = live.flatMap((n) => n.commitments).filter((c) => c.status !== 'klart' && c.status !== 'avbrutet');
  const owned = openCommitments.filter((c) => c.ownerId);
  const risks = live.flatMap((n) => risksFor(n, now));
  const changed = live.filter((n) => n.formulations.length >= 2);
  const decisions = live.reduce((s, n) => s + n.decisions.length, 0);
  const ownTests = live.filter((n) => n.milestones.some((m) => m.observation));
  const coached = live.filter((n) => n.assignment);
  const closed = live.filter((n) => n.assignment?.closure === 'avslutat');
  const withLesson = closed.filter((n) => n.assignment?.nextTimeAnswer);
  return [
    { id: 'besked', group: 'flode', label: 'Dagar till besked', value: isNaN(median(toBesked)) ? '–' : `${median(toBesked)}`, detail: `Median för ${toBesked.length} behov, från inskickat till besked.`, share: Math.max(0, 1 - median(toBesked) / 14) },
    { id: 'itid', group: 'flode', label: 'Överlämningar besvarade i tid', value: `${pct(inTime.length, answered.length)} %`, detail: `${inTime.length} av ${answered.length} fick ett första svar före fristen. ${handovers.length - answered.length} väntar på svar.`, share: inTime.length / (answered.length || 1) },
    { id: 'agare', group: 'flode', label: 'Öppna åtaganden med bekräftad ägare', value: `${pct(owned.length, openCommitments.length)} %`, detail: `${owned.length} av ${openCommitments.length}. Ett åtagande utan ägare är det som oftast hamnar mellan stolarna.`, share: owned.length / (openCommitments.length || 1) },
    { id: 'risker', group: 'flode', label: 'Frågor som behöver besked', value: `${risks.length}`, detail: 'Obesvarade överlämningar, åtaganden utan ägare, försenat och val som väntar.' },
    { id: 'bild', group: 'larande', label: 'Behov där bilden av problemet ändrats', value: `${pct(changed.length, live.length)} %`, detail: `${changed.length} av ${live.length}. En ändrad formulering är ofta ett tecken på att man lärt sig något.`, share: changed.length / (live.length || 1) },
    { id: 'beslut', group: 'larande', label: 'Beslutsanteckningar', value: `${decisions}`, detail: 'Vad man trodde, såg, ändrade och gör härnäst.' },
    { id: 'eget', group: 'larande', label: 'Verksamheter som lett ett eget test', value: `${ownTests.length} av ${coached.length}`, detail: 'Räknas först när någon har skrivit vad man faktiskt såg.', share: ownTests.length / (coached.length || 1) },
    { id: 'lardom', group: 'larande', label: 'Avslut med lärdom', value: `${withLesson.length} av ${closed.length}`, detail: 'Svaret på ”vad gör ni annorlunda nästa gång?”.', share: withLesson.length / (closed.length || 1) },
  ];
}

/** Antal händelser per vecka de senaste veckorna, för små trenddiagram. */
export function weeklySeries(db: Database, weeks = 12, now: Date = new Date()) {
  const end = new Date(todayISO(now) + 'T12:00:00').getTime();
  const bucket = (iso?: string) => {
    if (!iso) return -1;
    const w = Math.floor((end - new Date(iso.slice(0, 10) + 'T12:00:00').getTime()) / (7 * 86400000));
    return w >= 0 && w < weeks ? weeks - 1 - w : -1;
  };
  const series = { inkomna: Array(weeks).fill(0), besked: Array(weeks).fill(0), larande: Array(weeks).fill(0) } as Record<'inkomna' | 'besked' | 'larande', number[]>;
  for (const n of db.needs) {
    const i = bucket(n.submittedAt); if (i >= 0) series.inkomna[i]++;
    const j = bucket(n.besked?.at); if (j >= 0) series.besked[j]++;
    for (const d of n.decisions) { const k = bucket(d.at); if (k >= 0) series.larande[k]++; }
    for (const f of n.formulations.slice(1)) { const k = bucket(f.at); if (k >= 0) series.larande[k]++; }
  }
  return series;
}

/** Om personen får se behovets innehåll i översikten. Andra behov visas utan titel. */
export function visibleInOverview(n: Need, me: Person | null): boolean {
  if (!me) return false;
  if (me.isCoordinator) return true;
  return n.authorId === me.id || n.participants.some((p) => p.personId === me.id) || n.handovers.some((h) => h.toId === me.id);
}

/** Vad en signal har lett till, så att den som delade den ser att bidraget gjorde skillnad. Bara sådant som faktiskt hänt. */
export function signalOutcomes(db: Database, sig: ExternalSignal): string[] {
  const out: string[] = [];
  if (sig.supporters.length) out.push(sig.supporters.length === 1 ? 'En kollega har sett samma mönster.' : `${sig.supporters.length} kollegor har sett samma mönster.`);
  const ch = (db.challenges ?? []).find((c) => c.id === sig.challengeId);
  if (ch) out.push(`Den belyser ledningens fråga: ${ch.question}`);
  const scen = (db.scenarios ?? []).filter((s) => s.signalIds.includes(sig.id));
  for (const s of scen) out.push(`Den blev underlag till scenariot ”${s.title}”.`);
  const fromScen = db.needs.filter((n) => n.status !== 'utkast' && (n.origin?.signalId === sig.id || scen.some((s) => s.id === n.origin?.scenarioId)));
  const linked = db.needs.find((n) => n.id === sig.linkedNeedId);
  const needs = [...new Set([...fromScen, ...(linked ? [linked] : [])])];
  const testing = needs.filter((n) => (n.tests ?? []).some((t) => t.status === 'pagar' || t.status === 'klart' || t.status === 'beslutat'));
  const units = [...new Set(testing.map((n) => n.unit))];
  if (testing.length) out.push(units.length > 1 ? `${units.length} verksamheter prövar nu något utifrån den.` : `${units[0]} prövar nu något utifrån den.`);
  else if (needs.length) out.push(needs.length === 1 ? 'Den är kopplad till ett behov som stödet arbetar med.' : `Den är kopplad till ${needs.length} behov.`);
  for (const f of sig.feedback ?? []) out.push(f.text);
  return out;
}
