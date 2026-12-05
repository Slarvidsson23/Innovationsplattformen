// Situationen i text – användaren ser aldrig ett nivånummer.
import type { Need } from './types';
import { beskedDef } from './besked';

export function situation(need: Need): string {
  if (need.status === 'utkast') return 'Utkast · inte skickat';
  if (need.status === 'inskickat') return 'Skickat · väntar på besked';
  if (need.status === 'pausad') return 'Pausat med villkor';
  if (need.status === 'avslutad') return 'Avslutat';
  const a = need.assignment;
  if (a?.closure === 'avslutat') return 'Verksamheten leder arbetet';
  if (a?.closure === 'foreslaget') return 'Avslut föreslaget';
  if (need.handovers.some((h) => h.status === 'tillbakalamnad' && !h.ownerChoice)) return 'Väntar på val av väg';
  // Väntande besked från specialister visas som egen rad i behovet, inte som behovets läge (korrigering 5).
  if (a) return (need.tests ?? []).some((t) => t.status === 'pagar') ? 'Verksamheten testar' : 'Coachning pågår';
  if (need.handovers.some((h) => h.status === 'skickad')) return 'Väntar på besked från en specialist';
  if (need.besked) return beskedDef(need.besked.type).label;
  return 'Pågår';
}
