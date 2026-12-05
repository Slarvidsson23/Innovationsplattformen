// Medaljer kopplade till lärande i arbetet. Varje medalj har tre nivåer: brons, silver och guld.
// De räknas på det personen faktiskt har gjort, syns bara för personen själv och jämförs aldrig med andra.
// Inga poäng och inga topplistor. Spelinslagen går att stänga av i Min profil.

import type { Database, Preferences } from './types';
import type { IconName } from '../components/ui';
import type { Tier } from '../components/kit';
import { tests } from './stage2';
import { mastered } from './learning';

export interface MedalDef {
  id: string; name: string; icon: IconName; what: string; why: string;
  steps: [number, number, number]; unit: string; how: { text: string; to: string };
  count: (db: Database, me: string, prefs: Preferences) => number;
}

const commitmentsDone = (db: Database, me: string, re?: RegExp) => db.needs.flatMap((n) => n.commitments).filter((c) => c.ownerId === me && c.status === 'klart' && (!re || re.test(c.what))).length;

export const MEDALS: MedalDef[] = [
  { id: 'utforskare', name: 'Utforskare', icon: 'compass', what: 'Prata med dem som berörs innan ni väljer lösning.', why: 'Den som förstår problemet först väljer bättre test.',
    steps: [1, 3, 6], unit: 'samtal eller intervjuer', how: { text: 'Intervjua dem som berörs', to: '/metod/intervju' },
    count: (db, me) => commitmentsDone(db, me, /intervju|samtal|prata|observ/i) },
  { id: 'testpilot', name: 'Testpilot', icon: 'spark', what: 'Starta små tester med en förutsägelse.', why: 'Ett litet test visar mer än en stor plan.',
    steps: [1, 3, 5], unit: 'tester startade', how: { text: 'Planera ett test', to: '/metod/test' },
    count: (db, me) => db.needs.flatMap((n) => tests(n)).filter((t) => t.ownerId === me && t.startedAt).length },
  { id: 'eftertanke', name: 'Eftertanke', icon: 'book', what: 'Gör en återblick: vad trodde ni, vad såg ni, vad ändrar ni?', why: 'Återblicken gör ett resultat till en lärdom.',
    steps: [1, 3, 6], unit: 'återblickar', how: { text: 'Gör en återblick', to: '/metod/beslutsanteckning' },
    count: (db, me) => db.needs.flatMap((n) => n.decisions).filter((d) => d.by === me).length },
  { id: 'modig', name: 'Modigt beslut', icon: 'flag', what: 'Besluta att avsluta eller justera ett test, med motivering.', why: 'Att avsluta det som inte fungerar är en framgång.',
    steps: [1, 2, 4], unit: 'beslut att avsluta eller justera', how: { text: 'Besluta om ett test', to: '/behov' },
    count: (db, me) => db.needs.flatMap((n) => tests(n)).filter((t) => t.decidedBy === me && (t.decision === 'avsluta' || t.decision === 'justera') && !!t.decisionText).length },
  { id: 'lofte', name: 'Hållna löften', icon: 'check', what: 'Gör klart det du har lovat.', why: 'Tillit byggs av små löften som hålls.',
    steps: [2, 5, 10], unit: 'åtaganden klara', how: { text: 'Dina åtaganden i Idag', to: '/idag' },
    count: (db, me) => commitmentsDone(db, me) },
  { id: 'brobyggare', name: 'Brobyggare', icon: 'link', what: 'Svara på överlämningar inom fristen, eller lämna över tydliga frågor.', why: 'Väntan mellan funktioner är det vanligaste stoppet.',
    steps: [1, 3, 6], unit: 'överlämningar', how: { text: 'Frågor till dig', to: '/behov' },
    count: (db, me) => db.needs.flatMap((n) => n.handovers).filter((h) => (h.toId === me && h.history.some((e) => e.by === me && e.action !== 'skickad' && e.at.slice(0, 10) <= h.due)) || h.fromId === me).length },
  { id: 'kollega', name: 'Kollega', icon: 'users', what: 'Svara på kollegors frågor och tacka för hjälp.', why: 'Lärande sprids mellan människor, inte genom dokument.',
    steps: [1, 3, 6], unit: 'svar och tack', how: { text: 'Hitta en kollega', to: '/kollegor' },
    count: (db, me) => (db.colleagueQuestions ?? []).filter((q) => q.toId === me && q.answer).length + db.needs.flatMap((n) => n.thanks ?? []).filter((t) => t.fromId === me).length },
  { id: 'metodkunnig', name: 'Metodkunnig', icon: 'target', what: 'Öva på metoderna tills de sitter.', why: 'Repetition med uppehåll ger kunskap som håller.',
    steps: [1, 3, 6], unit: 'metoder som sitter', how: { text: 'Öva i Mitt lärande', to: '/larande' },
    count: (_db, _me, prefs) => mastered(prefs).length },
  { id: 'spridare', name: 'Spridare', icon: 'map', what: 'Var med i ett arbete som blir ett fall, eller använd ett fall som mall.', why: 'Det som fungerat ska kunna användas igen.',
    steps: [1, 2, 3], unit: 'fall', how: { text: 'Fall från regionen', to: '/fall' },
    count: (db, me) => db.needs.filter((n) => n.status === 'avslutad' && !!n.assignment?.nextTimeAnswer && n.participants.some((p) => p.personId === me)).length
      + db.needs.flatMap((n) => tests(n)).filter((t) => t.createdBy === me && t.template).length },
  { id: 'kursare', name: 'Kunskapstörst', icon: 'star', what: 'Gå de korta kurserna på plattformen.', why: 'En gemensam grund gör det lättare att arbeta tillsammans.',
    steps: [1, 3, 6], unit: 'kurser klara', how: { text: 'Korta kurser', to: '/kurser' },
    count: (_db, _me, prefs) => Object.values(prefs.courses ?? {}).filter((c) => c.completedAt).length },
  { id: 'verktygslada', name: 'Verktygslåda', icon: 'grid', what: 'Använd verktygen och spara resultatet i ett behov.', why: 'En bild på väggen hjälper teamet att tänka tillsammans.',
    steps: [1, 3, 6], unit: 'verktygsresultat', how: { text: 'Verktyg', to: '/verktyg' },
    count: (db, me) => db.needs.flatMap((n) => n.toolResults ?? []).filter((r) => r.by === me).length },
  { id: 'eftertanksam', name: 'Ifrågasättare', icon: 'search', what: 'Svara på de fem frågorna före test och bidra med motexempel.', why: 'Den som prövar sin bild innan testet väljer rätt test.',
    steps: [1, 3, 6], unit: 'svar och motexempel', how: { text: 'De fem frågorna', to: '/behov' },
    count: (db, me) => db.needs.flatMap((n) => [...(n.testPrep ?? []), ...(n.counterExamples ?? [])]).filter((x) => x.by === me).length },
  { id: 'overlamnare', name: 'Tydlig överlämning', icon: 'arrow', what: 'Fyll i de fyra fälten när ett behov lämnas över, och revidera när ni vet mer.', why: 'Nästa del behöver veta vad ni vet och inte vet.',
    steps: [1, 2, 4], unit: 'sammanfattningar', how: { text: 'Utforska och testa', to: '/behov' },
    count: (db, me) => db.needs.flatMap((n) => n.summaries ?? []).filter((x) => x.by === me).length },
  { id: 'spanare', name: 'Spanare', icon: 'compass', what: 'Dela signaler, scenarier och tolkningar under Idékraft och framsyn.', why: 'Tidiga signaler ger tid att pröva.',
    steps: [1, 3, 6], unit: 'signaler, scenarier och tolkningar', how: { text: 'Idékraft och framsyn', to: '/framsyn' },
    count: (db, me) => (db.externalSignals ?? []).filter((x) => x.by === me || x.supporters.includes(me)).length + (db.scenarios ?? []).filter((x) => x.by === me).length + (db.scenarios ?? []).flatMap((x) => x.comments).filter((c) => c.by === me).length },
  { id: 'nyfiken', name: 'Nyfiken', icon: 'bulb', what: 'Beskriv behov med egna ord och svara ärligt Det vet vi inte ännu.', why: 'Ett ärligt behov är en bättre början än en färdig lösning.',
    steps: [1, 3, 6], unit: 'inskickade behov', how: { text: 'Beskriv ett behov', to: '/guide?ny=1' },
    count: (db, me) => db.needs.filter((n) => n.authorId === me && n.status !== 'utkast').length },
  { id: 'samordnare', name: 'Navet', icon: 'hub', what: 'Lämna besked i tid och håll ihop stödet.', why: 'Ett tydligt besked i tid är tjänstens viktigaste löfte.',
    steps: [1, 5, 15], unit: 'besked', how: { text: 'Står på tur', to: '/samordning/tur' },
    count: (db, me) => db.needs.filter((n) => n.besked?.givenBy === me).length },
  { id: 'paminnare', name: 'Vänlig påminnare', icon: 'bell', what: 'Påminn vänligt, och lyft frågor som står still.', why: 'Frågor som står still kostar mest för den som väntar.',
    steps: [1, 5, 15], unit: 'påminnelser', how: { text: 'Påminnelser', to: '/samordning/paminn' },
    count: (db, me) => db.needs.flatMap((n) => [...n.handovers.flatMap((h) => h.history.filter((e) => e.action === 'paminnelse' && e.by === me)), ...n.commitments.flatMap((c) => (c.reminders ?? []).filter((r) => r.by === me))]).length },
  { id: 'formagor', name: 'Gör det själva', icon: 'medal', what: 'Visa att verksamheten gör något själv som den tidigare behövde stöd för.', why: 'Målet med stödet är att det ska behövas mindre nästa gång.',
    steps: [1, 2, 4], unit: 'förmågor som sitter', how: { text: 'Förmågor i uppdraget', to: '/behov' },
    count: (db, me) => db.needs.flatMap((n) => Object.values(n.assignment?.capabilityStatus ?? {})).filter((c) => c.state === 'sjalva' && (c.ledBy === me || c.by === me)).length },
];

export interface MedalState { def: MedalDef; count: number; tier: Tier; next?: number; progress: number }

export function medalState(def: MedalDef, db: Database, me: string, prefs: Preferences): MedalState {
  const count = def.count(db, me, prefs);
  const [b, s, g] = def.steps;
  const tier: Tier = count >= g ? 'guld' : count >= s ? 'silver' : count >= b ? 'brons' : 'ingen';
  const next = count >= g ? undefined : count >= s ? g : count >= b ? s : b;
  const prev = tier === 'guld' ? g : tier === 'silver' ? s : tier === 'brons' ? b : 0;
  return { def, count, tier, next, progress: next ? (count - prev) / (next - prev) : 1 };
}

export function medalsFor(db: Database, me: string, prefs: Preferences): MedalState[] {
  return MEDALS.map((d) => medalState(d, db, me, prefs));
}

export const TIER_LABEL: Record<Tier, string> = { ingen: 'Inte ännu', brons: 'Brons', silver: 'Silver', guld: 'Guld' };

/** Medaljnivåer personen inte har sett ännu. */
export function unseen(states: MedalState[], prefs: Preferences): MedalState[] {
  const seen = new Set(prefs.medalsSeen ?? []);
  return states.filter((m) => m.tier !== 'ingen' && !seen.has(`${m.def.id}:${m.tier}`));
}
