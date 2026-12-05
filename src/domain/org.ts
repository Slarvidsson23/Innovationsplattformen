// Personens plats i regionen: förvaltning, enhet, nivå och eventuell stödroll.
// Nivån styr vad personen ser av sammanställningar, enligt åtkomstmatrisen.

import type { Person } from './types';
import { CHEFSNIVAER, LEDNINGSNIVAER, SAMORDNARROLLER, forvaltning, nivaLabel, stodroll, type Niva } from '../content/organisation';

export interface OrgChoice {
  /** Namn sätts vid första inloggningen med server. */
  name?: string;
  forvaltningId: string;
  enhet: string;
  level: Niva;
  stodrollId?: string;
  jobTitle?: string;
}

/** Räknar fram visningstitel, förvaltningsnamn och stödfunktion från personens val. */
export function withOrg(p: Person, c: OrgChoice): Person {
  const f = forvaltning(c.forvaltningId);
  const role = stodroll(c.stodrollId);
  const political = c.level === 'politiker' || c.level === 'politiskt_stod';
  const isLeader = c.level !== 'medarbetare' && !political;
  const base = role?.title ?? (isLeader ? nivaLabel(c.level) : political ? nivaLabel(c.level) : (c.jobTitle?.trim() || p.jobTitle || 'Medarbetare'));
  const enhet = c.enhet.trim();
  const name = c.name?.trim() || p.name;
  return {
    ...p,
    name,
    initials: name.split(/\s+/).map((x) => x[0] ?? '').join('').slice(0, 2).toUpperCase() || p.initials,
    forvaltningId: c.forvaltningId,
    enhet,
    level: c.level,
    stodrollId: role?.id,
    jobTitle: c.jobTitle?.trim() || p.jobTitle,
    unit: f?.name ?? p.unit,
    title: enhet ? `${base}, ${enhet}` : base,
    supportActorId: role?.actorId,
    isCoordinator: !!role && SAMORDNARROLLER.includes(role.id),
  };
}

export function levelOf(p: Person | null | undefined): Niva {
  return p?.level ?? 'medarbetare';
}

/** Ledningen: verksamhetschef och uppåt, förtroendevalda och politiskt stöd. */
export function isLedning(p: Person | null | undefined): boolean {
  return !!p && LEDNINGSNIVAER.includes(levelOf(p));
}

export function isChef(p: Person | null | undefined): boolean {
  return !!p && CHEFSNIVAER.includes(levelOf(p));
}

/** Sammanställningar över många behov: bara stödsamordnare och ledning (spec 5, åtkomstmatrisen). */
export function canSeeOverview(p: Person | null | undefined): boolean {
  return !!p && (!!p.isCoordinator || isLedning(p));
}

/** Kort beskrivning för personväljare och listor: titel och förvaltning. */
export function personLine(p: Person): string {
  return `${p.title} · ${p.unit}`;
}
