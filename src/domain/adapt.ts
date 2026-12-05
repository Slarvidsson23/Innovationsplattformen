// Anpassning. Verktyget visar varje slutsats det drar om personen, med orsak,
// och personen kan stänga av den. Inga slutsatser om känslor eller prestation.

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
  return 'medarbetare';
}

export function lensFor(db: Database, personId: string, prefs: Preferences): RoleLens {
  return prefs.lens || derivedLens(db, personId);
}

export interface Inference { id: string; text: string; because: string }

const majority = (xs: string[] | undefined, min = 3) => {
  if (!xs || xs.length < min) return undefined;
  const recent = xs.slice(-5);
  const counts = recent.reduce<Record<string, number>>((a, x) => ({ ...a, [x]: (a[x] ?? 0) + 1 }), {});
  const [top, n] = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  return n > recent.length / 2 ? top : undefined;
};

/** Alla slutsatser verktyget har dragit, även de som är avstängda. */
export function inferences(prefs: Preferences): Inference[] {
  const out: Inference[] = [];
  const v = majority(prefs.viewChoices['atagande']);
  if (v === 'tid') out.push({ id: 'vy-tidslinje', text: 'Åtaganden visas som tidslinje först', because: 'Du har oftast valt tidslinjen de senaste gångerna.' });
  if (v === 'lista') out.push({ id: 'vy-lista', text: 'Åtaganden visas som lista först', because: 'Du har oftast valt listan de senaste gångerna.' });
  const r = majority(prefs.viewChoices['representation']);
  if (r === 'text') out.push({ id: 'rep-text', text: 'Översikter visas som text och tabeller', because: 'Du har oftast bytt till textvisning.' });
  if (r === 'visuell') out.push({ id: 'rep-bild', text: 'Översikter visas som bilder och diagram', because: 'Du har oftast valt bildvisning.' });
  const downs = Object.values(prefs.tipFeedback).filter((x) => x === 'ned').length;
  if (downs >= 2 && prefs.tips === 'manga') out.push({ id: 'farre-tips', text: 'Färre tips visas', because: `Du har markerat ${downs} tips som inte hjälpte.` });
  for (const id of mastered(prefs)) out.push({ id: `kan-${id}`, text: `Grundtipset ”${methodById(id)?.action.toLowerCase() ?? id}” visas inte längre`, because: 'Du har svarat rätt på övningen flera gånger med tid emellan.' });
  return out;
}

export function active(prefs: Preferences, id: string): boolean {
  return !prefs.inferenceOff.includes(id) && inferences(prefs).some((i) => i.id === id);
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

export function rememberChoice(prefs: Preferences, key: string, value: string): Partial<Preferences> {
  return { viewChoices: { ...prefs.viewChoices, [key]: [...(prefs.viewChoices[key] ?? []), value].slice(-10) } };
}
