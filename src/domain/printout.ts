// Utskrift och export av behovskortet och uppdragskortet.
// Samma innehåll används för utskriftsvyn och för PDF-filen, så att de alltid stämmer överens.

import type { Database, Need } from './types';
import { QUESTIONS } from './guide';
import { beskedDef } from './besked';
import { ownerId } from './access';
import { PREP_QUESTIONS, SUMMARY_FIELDS } from './exploration';
import { longDate as formatDate } from './util';

export interface DocRow { key: string; label: string; value: string }
export interface DocSection { heading: string; rows: DocRow[]; note?: string }
export interface PrintDoc { kind: 'behovskort' | 'uppdragskort' | 'allman'; title: string; subtitle: string; meta: DocRow[]; sections: DocSection[]; footer: string[]; fileName: string }

export const MASK_TEXT = '[Uppgiften är borttagen efter sekretessprövning]';
const STATUS: Record<Need['status'], string> = { utkast: 'Utkast', inskickat: 'Inskickat', besked: 'Besked lämnat', pagar: 'Pågår', pausad: 'Pausat', avslutad: 'Avslutat' };
const CAP: Record<string, string> = { ovar: 'Övar', med_stod: 'Gör med stöd', sjalva: 'Gör själva' };

const nameOf = (db: Database, id?: string) => db.people.find((p) => p.id === id)?.name ?? (id ? 'Borttagen användare' : '–');
const fileSafe = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9 _.-]+/g, '').trim().replace(/\s+/g, ' ').slice(0, 60) || 'behov';

function needSections(db: Database, n: Need): DocSection[] {
  const out: DocSection[] = [];
  out.push({ heading: 'Behovet med egna ord', rows: QUESTIONS.map((q) => ({ key: `svar:${q.id}`, label: q.short, value: n.answers[q.id]?.unknown ? 'Det vet vi inte ännu' : n.answers[q.id]?.text?.trim() || '–' })) });
  const first = n.formulations[0]; const last = n.formulations.at(-1);
  if (first) out.push({ heading: 'Problemformuleringen', rows: [
    { key: 'form:forsta', label: `Först, ${formatDate(first.at)}`, value: first.text },
    ...(last && last !== first ? [{ key: 'form:senaste', label: `Nu, ${formatDate(last.at)}`, value: last.text + (last.reason ? ` (${last.reason})` : '') }] : []),
  ] });
  if (n.besked) out.push({ heading: 'Besked', rows: [
    { key: 'besked:typ', label: 'Besked', value: beskedDef(n.besked.type).label },
    { key: 'besked:skal', label: 'Skäl', value: n.besked.reason },
    { key: 'besked:nasta', label: 'Nästa steg', value: n.besked.nextStep },
    { key: 'besked:av', label: 'Lämnat av', value: `${nameOf(db, n.besked.givenBy)}, ${formatDate(n.besked.at)}` },
  ] });
  return out;
}

function workSections(db: Database, n: Need): DocSection[] {
  const out: DocSection[] = [];
  const prep = n.testPrep?.at(-1);
  if (prep) out.push({ heading: 'Underlag inför test: de fem frågorna', note: `Besvarat av ${nameOf(db, prep.by)}, ${formatDate(prep.at)}. ${nameOf(db, prep.deciderId)} beslutar om testet.`, rows: PREP_QUESTIONS.map((q) => ({ key: `prep:${q.id}`, label: q.q, value: prep.answers[q.id] || 'Inte besvarat ännu' })) });
  const sum = n.summaries?.at(-1);
  if (sum) out.push({ heading: 'Överlämning av utforskningen', note: (n.summaries?.length ?? 0) > 1 ? `Version ${n.summaries!.length}. Den första versionen sparas.` : undefined, rows: SUMMARY_FIELDS.map((f) => ({ key: `sum:${f.id}`, label: f.label, value: sum[f.id] })) });
  const open = n.commitments.filter((c) => c.status !== 'klart' && c.status !== 'avbrutet');
  if (open.length) out.push({ heading: 'Öppna åtaganden', rows: open.map((c) => ({ key: `at:${c.id}`, label: nameOf(db, c.ownerId ?? c.proposedOwnerId), value: `${c.what}${c.due ? `, senast ${formatDate(c.due)}` : ''}${c.ownerId ? '' : ' (föreslaget)'}` })) });
  const tests = n.tests ?? [];
  if (tests.length) out.push({ heading: 'Tester', rows: tests.map((t) => ({ key: `test:${t.id}`, label: `${formatDate(t.createdAt)}, ${t.status}`, value: `${t.change}. Förutsägelse: ${t.prediction}.${t.result ? ` Resultat: ${t.result}.` : ''}` })) });
  return out;
}

export function needCard(db: Database, n: Need, now = new Date()): PrintDoc {
  return {
    kind: 'behovskort', title: n.title, subtitle: 'Behovskort',
    meta: [
      { key: 'meta:verksamhet', label: 'Verksamhet', value: n.unit || '–' },
      { key: 'meta:tema', label: 'Tema', value: n.theme || '–' },
      { key: 'meta:status', label: 'Status', value: STATUS[n.status] },
      { key: 'meta:agare', label: 'Helhetsägare', value: nameOf(db, ownerId(n)) },
      ...(n.registry ? [{ key: 'meta:dnr', label: 'Diarienummer', value: n.registry.dnr }] : []),
    ],
    sections: [...needSections(db, n), ...workSections(db, n)],
    footer: [`Utskrivet ${formatDate(now.toISOString())} från Innovationsplattformen, Region Uppsala.`, n.registry ? 'Behovet är diariefört. Den registrerade handlingen finns i diariet.' : 'Behovet är inte diariefört.'],
    fileName: `Behovskort ${fileSafe(n.registry?.dnr ?? '')} ${fileSafe(n.title)}.pdf`.replace(/\s+/g, ' '),
  };
}

export function assignmentCard(db: Database, n: Need, now = new Date()): PrintDoc | undefined {
  const a = n.assignment;
  if (!a) return undefined;
  const caps = a.capabilities.map((c) => { const s = a.capabilityStatus?.[c]; return { key: `cap:${c}`, label: c, value: s ? `${CAP[s.state]}${s.evidence ? `. Visas av: ${s.evidence}` : ''}${s.nextBy ? `. Nästa gång leder ${nameOf(db, s.nextBy)}` : ''}` : 'Inte följd upp ännu' }; });
  return {
    kind: 'uppdragskort', title: n.title, subtitle: 'Uppdragskort',
    meta: [
      { key: 'meta:verksamhet', label: 'Verksamhet', value: n.unit || '–' },
      { key: 'meta:lokal', label: 'Lokal ledare', value: nameOf(db, a.localLeadId) },
      { key: 'meta:stod', label: 'Stödsamordnare', value: nameOf(db, n.participants.find((p) => p.role === 'samordnare')?.personId) },
      { key: 'meta:slut', label: 'Stödet lämnas tillbaka', value: formatDate(a.endDate) },
      ...(n.registry ? [{ key: 'meta:dnr', label: 'Diarienummer', value: n.registry.dnr }] : []),
    ],
    sections: [
      { heading: 'Överenskommelsen', rows: [
        { key: 'mal', label: 'Mål', value: a.goal },
        { key: 'kan', label: 'Det verksamheten redan kan', value: a.alreadyCan || '–' },
        { key: 'bevis', label: 'Arbete som visar att ni kan göra mer själva', value: a.proofWork || '–' },
        { key: 'tid-v', label: 'Tid från verksamheten', value: a.timeFromBusiness },
        { key: 'tid-s', label: 'Tid från stödet', value: a.timeFromSupport },
      ] },
      { heading: 'Förmågor ni övar på', rows: caps.length ? caps : [{ key: 'cap:-', label: 'Förmågor', value: '–' }] },
      ...(a.closure === 'avslutat' && a.closureAnswers ? [{ heading: 'Avslut', rows: [
        { key: 'av:leder', label: 'Vad leder ni själva nu?', value: a.closureAnswers.selfLead },
        { key: 'av:vem', label: 'Vem tar nästa steg?', value: nameOf(db, a.closureAnswers.nextStepBy) },
        { key: 'av:nar', label: 'När behöver ni återkomma?', value: a.closureAnswers.returnWhen },
      ] }] : []),
    ],
    footer: [`Utskrivet ${formatDate(now.toISOString())} från Innovationsplattformen, Region Uppsala.`],
    fileName: `Uppdragskort ${fileSafe(n.title)}.pdf`,
  };
}

/**
 * Behovskortet som allmän handling. Utgångspunkten är de diarieförda delarna: inkommet behov och besked.
 * Den som lämnar ut prövar sekretessen och kan maskera enskilda uppgifter. Arbetsmaterial ingår inte.
 */
export function publicRecord(db: Database, n: Need, opts: { masked: Set<string>; reason: string; by: string; now?: Date }): PrintDoc {
  const now = opts.now ?? new Date();
  const mask = (r: DocRow): DocRow => (opts.masked.has(r.key) ? { ...r, value: MASK_TEXT } : r);
  const reg = n.registry;
  return {
    kind: 'allman', title: n.title, subtitle: 'Allmän handling: inkommet behov',
    meta: [
      { key: 'meta:dnr', label: 'Diarienummer', value: reg?.dnr ?? 'Inte diariefört' },
      { key: 'meta:inkom', label: 'Inkom', value: formatDate(n.submittedAt ?? reg?.registeredAt) },
      { key: 'meta:verksamhet', label: 'Verksamhet', value: n.unit || '–' },
      { key: 'meta:myndighet', label: 'Myndighet', value: 'Region Uppsala' },
    ].map(mask),
    sections: needSections(db, n).map((s) => ({ ...s, rows: s.rows.map(mask) })),
    footer: [
      `Utlämnad ${formatDate(now.toISOString())} av ${nameOf(db, opts.by)}.`,
      opts.masked.size ? `${opts.masked.size} uppgift${opts.masked.size === 1 ? '' : 'er'} har tagits bort efter sekretessprövning. Skäl: ${opts.reason || 'anges i beslutet'}.` : 'Sekretessprövning gjord. Inga uppgifter har tagits bort.',
      'Arbetsmaterial, som anteckningar och bedömningar, ingår inte. Om det begärs ut prövas det separat.',
    ],
    fileName: `Allman handling ${fileSafe(reg?.dnr ?? n.id)}.pdf`,
  };
}

/** Rader som kan behöva sekretessprövas: fritext från verksamheten. */
export function maskable(doc: PrintDoc): DocRow[] {
  return doc.sections.flatMap((s) => s.rows).filter((r) => r.key.startsWith('svar:') || r.key.startsWith('form:') || r.key.startsWith('besked:skal'));
}
