import { describe, expect, it } from 'vitest';
import { seed, DEFAULT_PREFS } from '../store/seed';
import { datedItems, ganttRows, inbox, toICS } from './planning';
import { rules } from './aiService';
import { benefit, toolText, toolById, TOOLS } from '../content/tools';
import { COURSES } from '../content/courses';
import { MEDALS, medalsFor } from './achievements';
import { METHODS } from '../content/methods';
import { SUPPORT_FORMS, TERMS } from '../content/glossary';

const today = '2026-12-05';
const db = seed(new Date(`${today}T10:00:00Z`), { scale: false });

describe('planering', () => {
  it('ger daterade poster sorterade på datum och markerar försenade', () => {
    const items = datedItems(db, 'erik', 'alla', today);
    expect(items.length).toBeGreaterThan(0);
    expect([...items].map((i) => i.date)).toEqual([...items].map((i) => i.date).sort());
    for (const i of items) if (i.late) expect(i.date < today).toBe(true);
    expect(items.some((i) => i.late)).toBe(true);
  });
  it('mina poster är en delmängd av hela portföljen', () => {
    const alla = new Set(datedItems(db, 'erik', 'alla', today).map((i) => i.id));
    for (const i of datedItems(db, 'erik', 'mina', today)) expect(alla.has(i.id)).toBe(true);
  });
  it('tidslinjens staplar slutar aldrig före start', () => {
    for (const r of ganttRows(db, 'erik', 'alla', today)) for (const b of r.bars) expect(b.end >= b.start).toBe(true);
  });
  it('kalenderfilen är giltig iCalendar med en händelse per post', () => {
    const items = datedItems(db, 'erik', 'alla', today);
    const ics = toICS(items, 'https://exempel.se/');
    expect(ics.startsWith('BEGIN:VCALENDAR')).toBe(true);
    expect(ics.trim().endsWith('END:VCALENDAR')).toBe(true);
    expect((ics.match(/BEGIN:VEVENT/g) ?? []).length).toBe(items.length);
    expect(ics).toContain('\r\n');
  });
  it('inkorgen visar nyast först', () => {
    const box = inbox(db, 'erik');
    expect(box.map((x) => x.at)).toEqual([...box.map((x) => x.at)].sort().reverse());
  });
});

describe('verktyg', () => {
  it('nyttokalkylen räknar timmar, kronor och återbetalning', () => {
    const r = benefit({ tillfallen: 10, minuter: 6, veckor: 50, timkostnad: 500, arlig: 5000, engang: 20000 });
    expect(r.hoursYear).toBe(50);
    expect(r.kronorYear).toBe(25000);
    expect(r.net).toBe(20000);
    expect(r.payback).toBe(1);
    expect(benefit({}).payback).toBe(Infinity);
  });
  it('varje verktyg ger text även tomt och har en metod som finns', () => {
    for (const t of TOOLS) {
      expect(typeof toolText(t, {})).toBe('string');
      if (t.method) expect(METHODS.some((m) => m.id === t.method), t.id).toBe(true);
    }
  });
  it('problemformuleringen bygger meningen av fälten', () => {
    expect(toolText(toolById('problem')!, { vem: 'Resenärer', behov: 'veta vilket byte som fungerar', situation: 'en avgång ställs in' }))
      .toContain('Resenärer behöver veta vilket byte som fungerar när en avgång ställs in.');
  });
});

describe('AI med reservregler', () => {
  it('känner igen lösningsspråk', () => {
    expect(rules('problemformulering', 'Vi behöver en app för bokning')).toMatch(/beskriver en lösning/);
  });
  it('ber om exempel när svaret är kort och flaggar antaganden', () => {
    const r = rules('guidesvar', 'Jag tror att alla väntar');
    expect(r).toMatch(/konkret exempel/);
    expect(r).toMatch(/alla, aldrig eller alltid/);
    expect(r).toMatch(/antaganden/);
  });
  it('föreslår kort utforskning när flera frågor är öppna', () => {
    expect(rules('utkast', 'A: Det vet vi inte ännu\nB: Det vet vi inte ännu')).toMatch(/Kort utforskning/);
  });
});

describe('innehåll', () => {
  it('kurserna har lektioner med giltiga frågor', () => {
    expect(COURSES.length).toBeGreaterThanOrEqual(7);
    for (const c of COURSES) for (const l of c.lessons) if (l.quiz) expect(l.quiz.correct).toBeLessThan(l.quiz.options.length);
  });
  it('metoderna är rika och har unika id', () => {
    expect(METHODS.length).toBeGreaterThanOrEqual(21);
    expect(new Set(METHODS.map((m) => m.id)).size).toBe(METHODS.length);
    for (const m of METHODS) expect(m.steps?.length ?? 0, m.id).toBeGreaterThanOrEqual(3);
  });
  it('stödformer och begrepp finns', () => {
    expect(SUPPORT_FORMS.length).toBe(8);
    expect(new Set(TERMS.map((t) => t.id)).size).toBe(TERMS.length);
  });
  it('arton medaljer med unika id och tillstånd för alla', () => {
    expect(MEDALS.length).toBe(18);
    expect(new Set(MEDALS.map((m) => m.id)).size).toBe(18);
    expect(medalsFor(db, 'lina', DEFAULT_PREFS)).toHaveLength(18);
  });
});
