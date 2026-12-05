// Efter stödet: avsluta, följa upp hur nöjd behovsägaren var och varför, och väcka behovet igen
// om nya omständigheter dyker upp eller stödet inte räckte.

import type { Need, ReopenReason, SupportFeedback } from './types';
import { ownerId, roleOf } from './access';
import { DomainError, addDays, todayISO } from './util';

export const REOPEN_LABEL: Record<ReopenReason, string> = {
  nya_omstandigheter: 'Nya omständigheter',
  stodet_rackte_inte: 'Stödet räckte inte',
  problemet_kom_tillbaka: 'Problemet kom tillbaka',
};

/** Behovsägaren: den ansvariga chefen, eller den som skrev behovet om ingen ansvarig chef finns. */
export function isNeedOwner(n: Need, personId?: string | null): boolean {
  return !!personId && (ownerId(n) ?? n.authorId) === personId;
}

/** Besked som inte leder till ett uppdrag. Verksamheten tar det vidare själv efter beskedet. */
const LIGHT = ['vagledning', 'vagvisning', 'overlamning', 'inget_stod'];

/** Behovsägaren kan avsluta när stödet är klart: efter ett lätt besked, eller när uppdraget är avslutat. */
export function canClose(n: Need, personId?: string | null): boolean {
  if (!isNeedOwner(n, personId) || n.status === 'avslutad' || n.status === 'utkast' || n.status === 'inskickat') return false;
  return (lightDone(n)) || n.assignment?.closure === 'avslutat';
}

/** Ett kort besked där inget längre är öppet: inga åtaganden eller frågor som väntar. */
function lightDone(n: Need, today = todayISO()): boolean {
  // Först när beskedet är taget emot, eller två veckor har gått, så att nästa steg kommer före frågan om att avsluta.
  return !!n.besked && LIGHT.includes(n.besked.type) && !n.assignment && (!!n.beskedAck || addDays(n.besked.at.slice(0, 10), 14) <= today)
    && n.commitments.every((c) => c.status === 'klart' || c.status === 'avbrutet')
    && n.handovers.every((h) => !['skickad', 'bekraftad'].includes(h.status));
}

export function closeNeed(n: Need, personId: string, note: string, now = new Date()): Need {
  if (!canClose(n, personId) && !(n.assignment?.closure === 'avslutat' && roleOf(n, personId))) throw new DomainError('Behovsägaren avslutar behovet när stödet är klart.');
  return { ...n, status: 'avslutad', closedAt: now.toISOString(), closedBy: personId, closedNote: note.trim() || undefined };
}

/** Uppföljningen visas för behovsägaren när behovet är avslutat, eller två veckor efter ett lätt besked. */
export function feedbackDue(n: Need, personId?: string | null, today = todayISO()): boolean {
  if (!isNeedOwner(n, personId) && n.authorId !== personId) return false;
  if ((n.supportFeedback ?? []).some((f) => f.by === personId && (!n.reopenings?.length || f.at > n.reopenings.at(-1)!.at))) return false;
  if (n.status === 'avslutad') return true;
  return lightDone(n) && addDays(n.besked!.at.slice(0, 10), 14) <= today;
}

export function addFeedback(n: Need, personId: string, f: Omit<SupportFeedback, 'at' | 'by' | 'beskedType'>, now = new Date()): Need {
  if (!isNeedOwner(n, personId) && n.authorId !== personId) throw new DomainError('Uppföljningen görs av den som äger behovet.');
  if (!(f.rating >= 1 && f.rating <= 5)) throw new DomainError('Välj hur väl stödet hjälpte, från 1 till 5.');
  if (f.why.trim().length < 5) throw new DomainError('Skriv kort varför. Det är det som hjälper innovationsenheten att bli bättre.');
  const item: SupportFeedback = { ...f, why: f.why.trim(), better: f.better?.trim() || undefined, at: now.toISOString(), by: personId, beskedType: n.besked?.type };
  return { ...n, supportFeedback: [...(n.supportFeedback ?? []), item] };
}

/** Väck ett avslutat behov igen. Det går tillbaka till mottagningen med en ny frist för besked och samma samordnare, om det fanns en. */
export function reopenNeed(n: Need, personId: string, reason: ReopenReason, text: string, now = new Date()): Need {
  if (!isNeedOwner(n, personId) && n.authorId !== personId) throw new DomainError('Den som äger behovet kan väcka det igen.');
  if (n.status !== 'avslutad' && !(n.besked && LIGHT.includes(n.besked.type))) throw new DomainError('Bara avslutade behov, eller behov som fått ett kort besked, kan väckas igen.');
  if (text.trim().length < 10) throw new DomainError('Beskriv vad som har hänt, så att mottagningen förstår vad som är nytt.');
  const at = now.toISOString();
  return {
    ...n, status: 'inskickat', submittedAt: at,
    beskedHistory: n.besked ? [...(n.beskedHistory ?? []), n.besked] : n.beskedHistory, besked: undefined, beskedAck: undefined,
    reopenings: [...(n.reopenings ?? []), { at, by: personId, reason, text: text.trim() }],
  };
}

/** Sammanställning för innovationsenheten: hur nöjda behovsägarna är, per stödform, och varför. */
export function feedbackSummary(needs: Need[]) {
  const all = needs.flatMap((n) => (n.supportFeedback ?? []).map((f) => ({ n, f })));
  const avg = (xs: number[]) => (xs.length ? Math.round((xs.reduce((s, x) => s + x, 0) / xs.length) * 10) / 10 : 0);
  const byType = new Map<string, number[]>();
  for (const { f } of all) { const k = f.beskedType ?? 'okand'; byType.set(k, [...(byType.get(k) ?? []), f.rating]); }
  const closed = needs.filter((n) => n.status === 'avslutad' || n.reopenings?.length);
  return {
    count: all.length,
    average: avg(all.map((x) => x.f.rating)),
    got: { ja: all.filter((x) => x.f.got === 'ja').length, delvis: all.filter((x) => x.f.got === 'delvis').length, nej: all.filter((x) => x.f.got === 'nej').length },
    byType: [...byType.entries()].map(([type, rs]) => ({ type, average: avg(rs), count: rs.length })).sort((a, b) => b.count - a.count),
    responseRate: closed.length ? Math.round((closed.filter((n) => n.supportFeedback?.length).length / closed.length) * 100) : 0,
    reopened: needs.filter((n) => n.reopenings?.length).length,
    recent: all.sort((a, b) => b.f.at.localeCompare(a.f.at)).slice(0, 8),
    lowest: all.filter((x) => x.f.rating <= 2).sort((a, b) => b.f.at.localeCompare(a.f.at)).slice(0, 5),
  };
}
