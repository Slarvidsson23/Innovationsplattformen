// Verifierade fall. Ett fall märks som dokumenterat först när helhetsägaren och den lokala ledaren
// har bekräftat att fakta stämmer, att texten saknar person- och patientuppgifter och att fallet får publiceras som öppna data.

import type { CaseReview, Need } from './types';
import { DomainError } from './util';
import { looksLikePersonalId } from './guide';

export function reviewersOf(n: Need): string[] {
  const owner = n.participants.find((p) => p.role === 'helhetsagare')?.personId;
  const lead = n.assignment?.localLeadId;
  return [...new Set([owner, lead].filter(Boolean) as string[])];
}

export function caseTexts(n: Need): string[] {
  return [n.title, ...n.formulations.map((f) => f.text), n.assignment?.nextTimeAnswer ?? '', n.caseInfo?.behaviourChange ?? '', n.caseInfo?.followUp ?? '', n.caseInfo?.investigate ?? ''];
}

export function requestReview(n: Need, by: string, now = new Date()): Need {
  if (n.status !== 'avslutad' || !n.assignment?.nextTimeAnswer || !n.caseInfo) throw new DomainError('Bara avslutade behov med en lärdom kan bli fall.');
  if (n.caseInfo.review?.status === 'verifierat') throw new DomainError('Fallet är redan verifierat.');
  const review: CaseReview = { status: 'granskas', requestedBy: by, requestedAt: now.toISOString(), reviewers: reviewersOf(n), approvals: [] };
  return { ...n, caseInfo: { ...n.caseInfo, review } };
}

export function approveCase(n: Need, by: string, a: { facts: boolean; noPersonalData: boolean; openData: boolean; note?: string }, now = new Date()): Need {
  const r = n.caseInfo?.review;
  if (!r || r.status !== 'granskas') throw new DomainError('Fallet väntar inte på granskning.');
  if (!r.reviewers.includes(by)) throw new DomainError('Bara helhetsägaren och den lokala ledaren godkänner fallet.');
  if (!a.facts || !a.noPersonalData || !a.openData) throw new DomainError('Alla tre punkterna behöver vara bekräftade.');
  if (caseTexts(n).some(looksLikePersonalId)) throw new DomainError('Texten ser ut att innehålla ett personnummer. Ta bort det först.');
  const approvals = [...r.approvals.filter((x) => x.by !== by), { by, at: now.toISOString(), ...a }];
  const done = r.reviewers.every((id) => approvals.some((x) => x.by === id));
  return { ...n, caseInfo: { ...n.caseInfo!, origin: done ? 'dokumenterat' : n.caseInfo!.origin, review: { ...r, approvals, status: done ? 'verifierat' : 'granskas', verifiedAt: done ? now.toISOString() : undefined } } };
}

export function returnCase(n: Need, by: string, note: string, now = new Date()): Need {
  const r = n.caseInfo?.review;
  if (!r || r.status !== 'granskas') throw new DomainError('Fallet väntar inte på granskning.');
  if (!r.reviewers.includes(by)) throw new DomainError('Bara helhetsägaren och den lokala ledaren kan återvisa fallet.');
  if (note.trim().length < 5) throw new DomainError('Skriv vad som behöver ändras.');
  return { ...n, caseInfo: { ...n.caseInfo!, review: { ...r, status: 'atervisat', returned: { by, at: now.toISOString(), note } } } };
}

export const isVerified = (n: Need) => n.caseInfo?.review?.status === 'verifierat';
