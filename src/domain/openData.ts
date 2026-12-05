// Öppet API för fall och metoder (etapp 5). Publiceras som statiska JSON-filer vid varje bygge.
// Fallen innehåller inga personnamn, bara verksamhet, tema och vad som hände.

import type { Database } from './types';
import { METHODS, METHOD_PHASE } from '../content/methods';
import { tests } from './stage2';

export const API_VERSION = '1.1';
export const DATA_LICENSE = { namn: 'CC0 1.0 Universal', url: 'https://creativecommons.org/publicdomain/zero/1.0/' };

/** Med onlyVerified visas bara fall som verksamheten har granskat och godkänt för publicering. */
export function casesFeed(db: Database, opts: { onlyVerified?: boolean } = {}) {
  return db.needs
    .filter((n) => n.status === 'avslutad' && n.assignment?.nextTimeAnswer)
    .filter((n) => !opts.onlyVerified || n.caseInfo?.review?.status === 'verifierat')
    .map((n) => {
      const t = tests(n).find((x) => x.status === 'beslutat');
      const retro = n.decisions.find((d) => d.kind === 'aterblick');
      return {
        id: n.id,
        titel: n.title,
        verksamhet: n.unit,
        tema: n.theme,
        ursprung: n.caseInfo?.review?.status === 'verifierat' ? 'verifierat' : n.caseInfo?.origin === 'dokumenterat' ? 'dokumenterat' : 'demoexempel',
        verifierat: n.caseInfo?.review?.verifiedAt ?? null,
        diarienummer: n.registry?.dnr ?? null,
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
    licens: DATA_LICENSE,
    kodlicens: 'EUPL-1.2',
    api: { beskrivning: 'Med server finns samma data som ett API med bara verifierade fall', openapi: 'api/openapi.json' },
    filer: { fall: 'api/fall.json', metoder: 'api/metoder.json' },
  };
}


/** OpenAPI-beskrivning av de öppna filerna och serverns API för verifierade fall. */
export function openApiSpec() {
  const caseSchema = { type: 'object', properties: Object.fromEntries(['id', 'titel', 'verksamhet', 'tema', 'ursprung', 'verifierat', 'diarienummer', 'forstaProblembild', 'nyProblembild', 'lardom', 'vardagsforandring', 'uppfoljning', 'undersokHosEr'].map((k) => [k, { type: 'string', nullable: true }])) };
  return {
    openapi: '3.0.3',
    info: { title: 'Innovationsplattformen, öppna data', version: API_VERSION, description: 'Fall och metoder från Innovationsplattformen i Region Uppsala. Inga personuppgifter. Data är fria att använda enligt CC0 1.0.', license: { name: 'CC0 1.0 Universal', url: DATA_LICENSE.url } },
    servers: [{ url: '.', description: 'Statiska filer bredvid verktyget' }, { url: 'https://{projekt}.supabase.co', description: 'Serverns API (Supabase)', variables: { projekt: { default: 'projekt' } } }],
    paths: {
      '/api/fall.json': { get: { summary: 'Alla fall i demonstrationen, med ursprung', responses: { 200: { description: 'Fall', content: { 'application/json': { schema: { type: 'array', items: caseSchema } } } } } } },
      '/api/metoder.json': { get: { summary: 'Metodkort', responses: { 200: { description: 'Metoder' } } } },
      '/rest/v1/rpc/open_cases': { post: { summary: 'Verifierade fall från servern', description: 'Kräver bara den publika nyckeln i rubriken apikey. Lämnar bara ut fall som verksamheten har godkänt för publicering.', parameters: [{ name: 'apikey', in: 'header', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Licens och fall', content: { 'application/json': { schema: { type: 'object', properties: { licens: { type: 'object' }, genererad: { type: 'string' }, fall: { type: 'array', items: caseSchema } } } } } } } } },
    },
  };
}
