// Anpassning (etapp 4). Tre sätt, i den här ordningen:
// 1. Roll och linser: verktyget väljer startvy och lins efter rollen i behovet.
// 2. Uttalade preferenser: personen väljer själv.
// 3. Inlärda förslag: bara om personen sagt ja. Verktyget föreslår, personen godkänner. Inget ändras i tysthet.
// Profiler syns aldrig för chefer och används aldrig för att jämföra eller bedöma personer.

import type { Database, Preferences, RoleLens } from './types';
import { mastered } from './learning';
import { methodById } from '../content/methods';

export const LENS_LABEL: Record<RoleLens, { title: string; focus: string }> = {
  samordnare: { title: 'Stödsamordnare', focus: 'Inflöde och frågor som behöver besked först' },
  specialist: { title: 'Specialist', focus: 'Frågor till dig och dina svarstider först' },
  chef: { title: 'Chef och helhetsägare', focus: 'Beslut och val först, sedan läget i dina behov' },
  ledare: { title: 'Lokal arbetsledare', focus: 'Dina åtaganden och nästa test först' },
  medarbetare: { title: 'Medarbetare', focus: 'Dina behov och nästa steg i lärresan först' },
};

/** Startvyn härleds från vad personen faktiskt gör i behoven, om hen inte valt själv. */
export function derivedLens(db: Database, personId: string): RoleLens {
  const p = db.people.find((x) => x.id === personId);
  if (p?.isCoordinator) return 'samordnare';
  const roles = db.needs.filter((n) => n.status !== 'avslutad').flatMap((n) => n.participants.filter((x) => x.personId === personId).map((x) => x.role));
  if (roles.includes('helhetsagare')) return 'chef';
  if (roles.includes('lokal')) return 'ledare';
  if (p?.supportActorId) return 'specialist';
  // Utan roll i något behov avgör nivån: chefer och ledning börjar med chefens vy.
  if (p?.level && p.level !== 'medarbetare') return 'chef';
  return 'medarbetare';
}

export function lensFor(db: Database, personId: string, prefs: Preferences): RoleLens {
  return prefs.lens || derivedLens(db, personId);
}

export interface Inference {
  id: string;
  /** Förslaget som en fråga, som personen svarar ja eller nej på. */
  question: string;
  text: string;
  because: string;
  /** Inlärt ur användningsmönster: kräver samtycke. Annars bygger det på något personen uttryckligen gjort. */
  learned: boolean;
}

const majority = (xs: string[] | undefined, min = 3) => {
  if (!xs || xs.length < min) return undefined;
  const recent = xs.slice(-5);
  const counts = recent.reduce<Record<string, number>>((a, x) => ({ ...a, [x]: (a[x] ?? 0) + 1 }), {});
  const [top, n] = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  return n > recent.length / 2 ? top : undefined;
};

/** Alla förslag verktyget kan ge just nu, oavsett om de är godkända. */
export function inferences(prefs: Preferences): Inference[] {
  const out: Inference[] = [];
  if (prefs.learningConsent === 'ja') {
    const v = majority(prefs.viewChoices['atagande']);
    if (v === 'tid') out.push({ id: 'vy-tidslinje', learned: true, question: 'Du använder oftast tidslinjen. Vill du ha den som startvy för åtaganden?', text: 'Åtaganden visas som tidslinje först', because: 'Du har oftast valt tidslinjen de senaste gångerna.' });
    if (v === 'lista') out.push({ id: 'vy-lista', learned: true, question: 'Du använder oftast listan. Vill du ha den som startvy för åtaganden?', text: 'Åtaganden visas som lista först', because: 'Du har oftast valt listan de senaste gångerna.' });
    const r = majority(prefs.viewChoices['representation']);
    if (r === 'text' && prefs.representation === 'auto') out.push({ id: 'rep-text', learned: true, question: 'Du byter oftast till text. Vill du se översikter som text och tabeller från början?', text: 'Översikter visas som text och tabeller', because: 'Du har oftast bytt till textvisning.' });
  }
  const downs = Object.values(prefs.tipFeedback).filter((x) => x === 'ned').length;
  if (downs >= 2 && prefs.tips === 'manga') out.push({ id: 'farre-tips', learned: false, question: 'Flera tips hjälpte inte. Vill du se färre tips?', text: 'Färre tips visas', because: `Du har markerat ${downs} tips som inte hjälpte.` });
  for (const id of mastered(prefs)) {
    const name = methodById(id)?.action.toLowerCase() ?? id;
    out.push({ id: `kan-${id}`, learned: false, question: `Du har svarat rätt om ”${name}” flera gånger. Ska grundtipset sluta visas?`, text: `Grundtipset ”${name}” visas inte längre`, because: 'Du har svarat rätt på övningen flera gånger med tid emellan.' });
  }
  return out;
}

/** Ett förslag gäller bara när personen har godkänt det, och inlärda förslag bara med samtycke. */
export function active(prefs: Preferences, id: string): boolean {
  const inf = inferences(prefs).find((i) => i.id === id);
  if (!inf || prefs.inferenceOff.includes(id)) return false;
  return prefs.inferenceAccepted.includes(id);
}

/** Förslag som väntar på personens ja eller nej. */
export function pendingSuggestions(prefs: Preferences): Inference[] {
  return inferences(prefs).filter((i) => !prefs.inferenceAccepted.includes(i.id) && !prefs.inferenceOff.includes(i.id));
}

export function answerSuggestion(prefs: Preferences, id: string, yes: boolean): Partial<Preferences> {
  return yes
    ? { inferenceAccepted: [...new Set([...prefs.inferenceAccepted, id])], inferenceOff: prefs.inferenceOff.filter((x) => x !== id) }
    : { inferenceOff: [...new Set([...prefs.inferenceOff, id])], inferenceAccepted: prefs.inferenceAccepted.filter((x) => x !== id) };
}

/** Vilken vy som visas först. Personens eget val i stunden går alltid före. */
export function preferredView(prefs: Preferences, key: 'atagande', fallback: 'lista' | 'tid'): 'lista' | 'tid' {
  if (key === 'atagande') {
    if (active(prefs, 'vy-tidslinje')) return 'tid';
    if (active(prefs, 'vy-lista')) return 'lista';
  }
  return fallback;
}

export function representation(prefs: Preferences): 'visuell' | 'text' {
  if (prefs.representation !== 'auto') return prefs.representation;
  if (active(prefs, 'rep-text')) return 'text';
  return 'visuell';
}

export function effectiveTips(prefs: Preferences): Preferences['tips'] {
  if (prefs.tips === 'manga' && active(prefs, 'farre-tips')) return 'fa';
  return prefs.tips;
}

export function hidesTipFor(prefs: Preferences, methodId: string): boolean {
  return active(prefs, `kan-${methodId}`);
}

/** Användningsmönster sparas bara med samtycke. Utan samtycke sparas ingenting. */
export function rememberChoice(prefs: Preferences, key: string, value: string): Partial<Preferences> {
  if (prefs.learningConsent !== 'ja') return {};
  return { viewChoices: { ...prefs.viewChoices, [key]: [...(prefs.viewChoices[key] ?? []), value].slice(-10) } };
}

/**
 * Stöd som trappas ned: mer handledning första gången, mindre därefter.
 * Bygger på personens självskattning och på vad hen faktiskt har gjort.
 */
export function supportLevel(prefs: Preferences, methodId: string, hasDone: boolean): 'mycket' | 'lite' | 'minimalt' {
  const self = prefs.experience[methodId];
  if (self === 'van') return 'minimalt';
  if (self === 'nagon' || hasDone) return 'lite';
  return 'mycket';
}

/** Allt verktyget vet om personens preferenser, för export. */
export function exportProfile(personName: string, prefs: Preferences): string {
  return JSON.stringify({ person: personName, exporterat: new Date().toISOString(), preferenser: prefs, förslag: inferences(prefs).map((i) => ({ ...i, godkänt: prefs.inferenceAccepted.includes(i.id), avböjt: prefs.inferenceOff.includes(i.id) })) }, null, 2);
}
