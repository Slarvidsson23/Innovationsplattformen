// ”Frågor som behöver besked” – det som riskerar att hamna mellan stolarna.
// Härleds alltid från tillstånd, lagras aldrig.

import type { Need } from './types';
import { isUnanswered } from './handover';
import { addDays, isPast, todayISO } from './util';
import { coordinatorId, ownerId } from './access';

export type RiskKind = 'obesvarad' | 'svar_vidare' | 'utan_agare' | 'forsenad' | 'utan_nasta_steg' | 'mer_stod' | 'slutdatum' | 'val_vantar';

export interface Risk {
  kind: RiskKind;
  needId: string;
  needTitle: string;
  text: string;
  responsibleId?: string;
}

export const RISK_LABEL: Record<RiskKind, string> = {
  obesvarad: 'Obesvarad överlämning',
  svar_vidare: 'Svar som ska lämnas vidare',
  utan_agare: 'Utan bekräftad ägare',
  forsenad: 'Försenat åtagande',
  utan_nasta_steg: 'Inget nästa steg',
  mer_stod: 'Begäran om mer stöd',
  slutdatum: 'Nära slutdatum',
  val_vantar: 'Den ansvariga chefen behöver välja väg',
};

export function risksFor(need: Need, now: Date = new Date()): Risk[] {
  if (need.status === 'utkast' || need.status === 'avslutad') return [];
  const base = { needId: need.id, needTitle: need.title };
  const coord = coordinatorId(need);
  const owner = ownerId(need);
  const out: Risk[] = [];
  for (const h of need.handovers) {
    if (isUnanswered(h, now)) out.push({ ...base, kind: 'obesvarad', text: h.question, responsibleId: coord });
    if (h.status === 'inte_nu' || h.status === 'inte_vi') out.push({ ...base, kind: 'svar_vidare', text: h.question, responsibleId: coord });
    if (h.status === 'tillbakalamnad' && !h.ownerChoice) out.push({ ...base, kind: 'val_vantar', text: h.question, responsibleId: owner });
  }
  for (const c of need.commitments) {
    if (c.status === 'klart' || c.status === 'avbrutet') continue;
    if (!c.ownerId) out.push({ ...base, kind: 'utan_agare', text: c.what, responsibleId: owner });
    else if (isPast(c.due, now)) out.push({ ...base, kind: 'forsenad', text: c.what, responsibleId: c.ownerId });
  }
  const open = need.commitments.some((c) => c.status !== 'klart' && c.status !== 'avbrutet') ||
    need.handovers.some((h) => ['skickad', 'bekraftad', 'inte_nu', 'inte_vi'].includes(h.status));
  if (need.status === 'pagar' && !open && !need.nextDecision) out.push({ ...base, kind: 'utan_nasta_steg', text: need.title, responsibleId: owner });
  const a = need.assignment;
  if (a?.moreSupport?.status === 'vantar') out.push({ ...base, kind: 'mer_stod', text: a.moreSupport.text, responsibleId: coord });
  if (a && a.closure !== 'avslutat' && a.endDate <= addDays(todayISO(now), 14)) out.push({ ...base, kind: 'slutdatum', text: `Uppdraget slutar ${a.endDate}`, responsibleId: coord });
  return out;
}
