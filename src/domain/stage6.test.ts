import { describe, expect, test } from 'vitest';
import { seed } from '../store/seed';
import { processStepOf, STEPS } from '../content/process';
import { MEASURES, evaluate } from './measures';
import { medalsFor, medalState, MEDALS, unseen } from './achievements';
import { solutionLanguage, suggestTheme, beskedSummary } from './ai';
import { DEFAULT_PREFS } from '../store/seed';
import { FORVALTNINGAR } from '../content/organisation';
import { hueFor } from '../content/tags';

const db = seed(new Date('2026-12-05T09:00:00'), { scale: false });
const need = (id: string) => db.needs.find((n) => n.id === id)!;

describe('processen', () => {
  test('sju steg, och varje behov hamnar i ett av dem', () => {
    expect(STEPS).toHaveLength(7);
    for (const n of db.needs) expect(STEPS.map((s) => s.id)).toContain(processStepOf(n));
  });
  test('inskickat och pausat väntar på besked, avslutat är spritt', () => {
    expect(processStepOf(need('behov-lokaler'))).toBe('besked');
    expect(processStepOf(need('behov-anslag'))).toBe('besked');
    expect(processStepOf(need('behov-bibliotek'))).toBe('sprida');
  });
});

describe('mål och mått', () => {
  test('varje mått hör till ett mål och ger ett värde mellan 0 och 1 för andelar', () => {
    for (const m of MEASURES) {
      const v = evaluate(m, db, new Date('2026-12-05'));
      if (m.unit === 'andel') { expect(v.value).toBeGreaterThanOrEqual(0); expect(v.value).toBeLessThanOrEqual(1); }
      expect(v.series).toHaveLength(6);
    }
  });
  test('inget mått räknar antal inskickade idéer', () => {
    expect(MEASURES.some((m) => /inskickade idéer|antal behov/i.test(m.label))).toBe(false);
  });
});

describe('medaljer', () => {
  test('nivåerna följer trösklarna', () => {
    const def = MEDALS[0];
    const fake = { ...def, count: () => def.steps[1] };
    expect(medalState(fake, db, 'x', DEFAULT_PREFS).tier).toBe('silver');
    expect(medalState({ ...def, count: () => 0 }, db, 'x', DEFAULT_PREFS).tier).toBe('ingen');
  });
  test('sedda medaljer räknas inte som nya', () => {
    const states = medalsFor(db, 'jonas', DEFAULT_PREFS);
    const fresh = unseen(states, DEFAULT_PREFS);
    const seen = unseen(states, { ...DEFAULT_PREFS, medalsSeen: fresh.map((m) => `${m.def.id}:${m.tier}`) });
    expect(seen).toHaveLength(0);
  });
});

describe('AI-förslag utan AI-tjänst', () => {
  test('lösningsspråk känns igen', () => {
    expect(solutionLanguage('Vi behöver en app för trafikstörningar')).toBeTruthy();
    expect(solutionLanguage('Resenärer vet inte vilket byte som fungerar')).toBeUndefined();
  });
  test('tema föreslås med de ord som gav förslaget', () => {
    const g = suggestTheme({ title: 'Invånare kan inte boka om sin tid', answers: {} });
    expect(g[0].theme).toBe('Tillgänglighet');
    expect(g[0].why).toContain('boka');
  });
  test('sammanfattningen bygger på behovskortets egna ord', () => {
    expect(beskedSummary(need('behov-lokaler')).join(' ')).toMatch(/inte besvarade/);
  });
});

describe('organisation och färger', () => {
  test('ledningskontoret finns och Resurscentrum har gått upp i det', () => {
    expect(FORVALTNINGAR.map((f) => f.name)).toContain('Ledningskontoret');
    expect(FORVALTNINGAR.map((f) => f.name)).not.toContain('Resurscentrum');
  });
  test('samma värde får alltid samma färg', () => {
    expect(hueFor('Tillgänglighet')).toEqual(hueFor('Tillgänglighet'));
    expect(hueFor('Okänt tema X')).toEqual(hueFor('Okänt tema X'));
  });
});
