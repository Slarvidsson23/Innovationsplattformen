// Öppet API för fall och metoder (etapp 5). Publiceras som statiska JSON-filer vid varje bygge.
// Fallen innehåller inga personnamn, bara verksamhet, tema och vad som hände.

import type { Database } from './types';
import { METHODS, METHOD_PHASE } from '../content/methods';
import { tests } from './stage2';

export const API_VERSION = '1.0';

export function casesFeed(db: Database) {
  return db.needs
    .filter((n) => n.status === 'avslutad' && n.assignment?.nextTimeAnswer)
    .map((n) => {
      const t = tests(n).find((x) => x.status === 'beslutat');
      const retro = n.decisions.find((d) => d.kind === 'aterblick');
      return {
        id: n.id,
        titel: n.title,
        verksamhet: n.unit,
        tema: n.theme,
        ursprung: n.caseInfo?.origin === 'dokumenterat' ? 'dokumenterat' : 'demoexempel',
        forstaProblembild: n.formulations[0]?.text ?? '',
        nyProblembild: n.formulations.at(-1)?.text ?? '',
        detSomAndradeBilden: n.formulations.slice(1).map((f) => f.reason).filter(Boolean),
        test: t ? { forandring: t.change, forutsagelse: t.prediction, matt: t.measure, sakerhetForeProcent: t.confidenceBefore, sakerhetEfterProcent: t.confidenceAfter, forutsagelsenHoll: t.predictionHeld, resultat: t.result, beslut: t.decision } : null,
        omprovatAntagande: retro?.doubleLoop === 'ompröva' ? retro.doubleLoopText : null,
        vardagsforandring: n.caseInfo?.behaviourChange ?? null,
        uppfoljning: n.caseInfo?.followUp ?? null,
        lardom: n.assignment!.nextTimeAnswer,
        undersokHosEr: n.caseInfo?.investigate ?? null,
      };
    });
}

export function methodsFeed() {
  return METHODS.map((m) => ({
    id: m.id, handling: m.action, svararPa: m.answers, fas: METHOD_PHASE[m.id]?.phase ?? null, arbetsmoment: METHOD_PHASE[m.id]?.moment ?? null,
    tips: m.tip, varfor: m.why, ovning: m.exercise, mall: m.template, kunskapsgrund: m.evidence, foljsUppGenom: m.follows, forRoller: m.for,
  }));
}

export function apiIndex() {
  return {
    namn: 'Innovationsplattformen, öppna data',
    version: API_VERSION,
    beskrivning: 'Fall och metoder från Innovationsplattformen. Fallen innehåller inga personuppgifter. I demonstrationen är alla fall demoexempel.',
    licens: 'Välj licens innan publicering, till exempel CC BY 4.0 för innehåll',
    filer: { fall: 'api/fall.json', metoder: 'api/metoder.json' },
  };
}
