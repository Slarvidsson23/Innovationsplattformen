// Redaktörsrollen: metodkort, tips och stödkatalog kan ändras utan att koden ändras.
// Ändringarna sparas som egna poster ovanpå grundinnehållet och kan alltid återställas.

import type { ContentEdit, Database, Person, SupportActor } from './types';
import { BASE_METHOD_LIST, BASE_METHOD_PHASE, type Method } from '../content/methods';
import { DomainError } from './util';

export type FieldType = 'text' | 'long' | 'lines' | 'number' | 'phase';
export interface FieldDef { id: string; label: string; type: FieldType; help?: string; required?: boolean }

export const METHOD_FIELDS: FieldDef[] = [
  { id: 'action', label: 'Rubrik: vad ni gör', type: 'text', required: true },
  { id: 'answers', label: 'Vad metoden svarar på', type: 'long', required: true },
  { id: 'tip', label: 'Tips', type: 'long', help: 'Visas i arbetet, högst ett fullständigt tips per vy. Håll det till en eller två meningar.', required: true },
  { id: 'why', label: 'Varför det fungerar', type: 'long' },
  { id: 'exercise', label: 'Så gör ni', type: 'lines', help: 'Ett steg per rad.' },
  { id: 'template', label: 'Mall: rubriker', type: 'lines', help: 'En rubrik per rad.' },
  { id: 'follows', label: 'Vad ni följer upp', type: 'long' },
  { id: 'phase', label: 'Fas', type: 'phase' },
  { id: 'moment', label: 'När i arbetet', type: 'text' },
];

export const SUPPORT_FIELDS: FieldDef[] = [
  { id: 'name', label: 'Namn', type: 'text', required: true },
  { id: 'placement', label: 'Var funktionen finns', type: 'text' },
  { id: 'helpsWith', label: 'Hjälper med', type: 'long', required: true },
  { id: 'duration', label: 'Hur lång tid det tar', type: 'text' },
  { id: 'requires', label: 'Det här behöver ni ha med er', type: 'long' },
  { id: 'cap', label: 'Tak för samtidiga uppdrag', type: 'number', help: 'Lämna tomt om det inte finns något tak.' },
];

export const canEditContent = (p: Person | null | undefined): boolean => !!p && (!!p.isEditor || !!p.isAdmin);

export function baseMethod(id: string): (Method & { phase?: string; moment?: string }) | undefined {
  const m = BASE_METHOD_LIST.find((x) => x.id === id);
  return m ? { ...m, phase: BASE_METHOD_PHASE[id]?.phase, moment: BASE_METHOD_PHASE[id]?.moment } : undefined;
}

/** Stödkatalogen som visas: grundkatalogen med redaktörens ändringar och nya funktioner. */
export function supportCatalog(db: Pick<Database, 'supportActors' | 'contentEdits'>, includeHidden = false): SupportActor[] {
  const edits = (db.contentEdits ?? []).filter((e) => e.kind === 'support');
  const byId = new Map(edits.map((e) => [e.targetId, e]));
  const apply = (a: SupportActor): SupportActor => {
    const e = byId.get(a.id);
    if (!e) return a;
    const f = e.fields;
    return { ...a, ...Object.fromEntries(Object.entries(f).filter(([k]) => SUPPORT_FIELDS.some((d) => d.id === k)).map(([k, v]) => [k, k === 'cap' ? (v === '' || v === 0 ? undefined : Number(v)) : v])) };
  };
  const added = edits.filter((e) => e.isNew && !db.supportActors.some((a) => a.id === e.targetId)).map((e) => apply({ id: e.targetId, name: '', helpsWith: '', duration: '', requires: '', contactPersonIds: [] }));
  return [...db.supportActors, ...added].filter((a) => includeHidden || !byId.get(a.id)?.hidden).map(apply);
}

/** Det som gäller just nu för ett fält, med redaktörens ändring om det finns en. */
export function currentValue(db: Database, kind: ContentEdit['kind'], targetId: string, field: string): string | string[] | number | undefined {
  const e = (db.contentEdits ?? []).find((x) => x.id === `${kind}:${targetId}`);
  if (e && field in e.fields) return e.fields[field];
  if (kind === 'method') return (baseMethod(targetId) as unknown as Record<string, string | string[]> | undefined)?.[field];
  return (db.supportActors.find((a) => a.id === targetId) as unknown as Record<string, string | number> | undefined)?.[field];
}

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? '') === JSON.stringify(b ?? '');

/** Sparar en ändring. Bara fält som skiljer sig från grundinnehållet sparas, så att en återställning blir exakt. */
export function saveEdit(db: Database, by: Person, kind: ContentEdit['kind'], targetId: string, values: Record<string, string | string[] | number>, at: string, isNew = false): ContentEdit[] {
  if (!canEditContent(by)) throw new DomainError('Bara redaktörer och administratörer ändrar innehållet.');
  const defs = kind === 'method' ? METHOD_FIELDS : SUPPORT_FIELDS;
  for (const d of defs) {
    const v = values[d.id];
    if (d.required && (v === undefined || (Array.isArray(v) ? v.length === 0 : String(v).trim() === ''))) throw new DomainError(`Fyll i ${d.label.toLowerCase()}.`);
  }
  const id = `${kind}:${targetId}`;
  const list = db.contentEdits ?? [];
  const old = list.find((e) => e.id === id);
  const base = kind === 'method' ? (baseMethod(targetId) as unknown as Record<string, unknown> | undefined) : (db.supportActors.find((a) => a.id === targetId) as unknown as Record<string, unknown> | undefined);
  if (!base && !isNew && !old?.isNew) throw new DomainError('Innehållet finns inte.');
  const fields: ContentEdit['fields'] = {};
  for (const d of defs) {
    if (!(d.id in values)) continue;
    const v = typeof values[d.id] === 'string' ? (values[d.id] as string).trim() : values[d.id];
    if (!base || !same(v, base[d.id])) fields[d.id] = v;
  }
  const changed = defs.filter((d) => !same(fields[d.id], old?.fields[d.id])).map((d) => d.id);
  if (old && changed.length === 0) throw new DomainError('Inget har ändrats.');
  const next: ContentEdit = { id, kind, targetId, fields, hidden: old?.hidden, isNew: old?.isNew ?? (isNew || undefined), by: by.id, at, history: [...(old?.history ?? []), { by: by.id, at, falt: changed }] };
  return old ? list.map((e) => (e.id === id ? next : e)) : [...list, next];
}

export function setHidden(db: Database, by: Person, kind: ContentEdit['kind'], targetId: string, hidden: boolean, at: string): ContentEdit[] {
  if (!canEditContent(by)) throw new DomainError('Bara redaktörer och administratörer ändrar innehållet.');
  const id = `${kind}:${targetId}`;
  const list = db.contentEdits ?? [];
  const old = list.find((e) => e.id === id);
  const next: ContentEdit = { ...(old ?? { id, kind, targetId, fields: {}, history: [] }), hidden: hidden || undefined, by: by.id, at, history: [...(old?.history ?? []), { by: by.id, at, falt: [hidden ? 'dold' : 'visas'] }] };
  return old ? list.map((e) => (e.id === id ? next : e)) : [...list, next];
}

/** Tar bort redaktörens ändringar. Ett nytt kort tas bort helt. */
export function resetEdit(db: Database, by: Person, id: string): ContentEdit[] {
  if (!canEditContent(by)) throw new DomainError('Bara redaktörer och administratörer ändrar innehållet.');
  return (db.contentEdits ?? []).filter((e) => e.id !== id);
}

/** Ett id för nytt innehåll, utan å, ä och ö. */
export function slug(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'nytt';
}
