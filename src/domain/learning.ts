// Lärresan och övningar. Milstolpar visar vad man har gjort, aldrig poäng, nivåer eller topplistor.
// Övningarna bygger på hämtningsövning och utspridd repetition.

import type { Database, ISODate, Preferences, RoleLens } from './types';
import { addDays, todayISO } from './util';

export interface Step { id: string; text: string; done: boolean; how: string; link?: string }
export interface Path { id: string; title: string; why: string; steps: Step[] }

/** Lärresan härleds ur det personen faktiskt har gjort i behoven. */
export function learningPaths(db: Database, personId: string, prefs: Preferences): Path[] {
  const live = db.needs.filter((n) => n.status !== 'utkast');
  const me = db.people.find((p) => p.id === personId);
  const authored = live.filter((n) => n.authorId === personId);
  const anyDraft = db.needs.some((n) => n.authorId === personId);
  const unknownHonest = db.needs.some((n) => n.authorId === personId && Object.values(n.answers).some((a) => a.unknown));
  const reformulated = live.some((n) => n.formulations.slice(1).some((f) => f.by === personId));
  const doneCommitment = live.some((n) => n.commitments.some((c) => c.ownerId === personId && c.status === 'klart'));
  const ownTest = live.some((n) => n.assignment?.localLeadId === personId && n.milestones.some((m) => m.observation));
  const decision = live.some((n) => n.decisions.some((d) => d.by === personId));
  const practised = Object.values(prefs.practice).reduce((s, p) => s + p.answered, 0);
  const lessonShared = live.some((n) => n.assignment?.nextTimeAnswer && n.participants.some((p) => p.personId === personId && (p.role === 'helhetsagare' || p.role === 'lokal')));
  const gaveBesked = live.some((n) => n.besked?.givenBy === personId);
  const answeredInTime = live.some((n) => n.handovers.some((h) => h.toId === personId && h.history.some((e) => e.by === personId && e.action !== 'skickad' && e.at.slice(0, 10) <= h.due)));
  const firstMyNeed = live.find((n) => n.participants.some((p) => p.personId === personId));
  const predicted = live.some((n) => (n.tests ?? []).some((t) => t.createdBy === personId || t.ownerId === personId));
  const decidedTest = live.some((n) => (n.tests ?? []).some((t) => t.decidedBy === personId));
  const retro = live.some((n) => n.decisions.some((d) => d.by === personId && d.kind === 'aterblick'));
  const testNeed = live.find((n) => n.participants.some((p) => p.personId === personId && (p.role === 'lokal' || p.role === 'helhetsagare')) && n.status === 'pagar');

  const paths: Path[] = [
    {
      id: 'forsta', title: 'Förstå problemet', why: 'Den vanligaste orsaken till att nya lösningar inte används är att problemet var fel förstått.',
      steps: [
        { id: 'beskrivit', text: 'Beskrivit ett behov med egna ord', done: authored.length > 0 || anyDraft, how: 'Gå igenom behovsguiden.', link: '/guide' },
        { id: 'vetinte', text: 'Skrivit ”det vet vi inte ännu” i stället för att gissa', done: unknownHonest, how: 'Välj ”Det vet vi inte ännu” i guiden när ni inte vet.', link: '/guide' },
        { id: 'omformulerat', text: 'Ändrat bilden av problemet efter en observation', done: reformulated, how: 'Gör en beslutsanteckning med en ny formulering.', link: firstMyNeed ? `/behov/${firstMyNeed.id}` : undefined },
      ],
    },
    {
      id: 'prova', title: 'Pröva i liten skala', why: 'Små tester med en förutsägelse visar mer än stora planer, och det går att ångra sig.',
      steps: [
        { id: 'atagande', text: 'Slutfört ett åtagande som någon väntade på', done: doneCommitment, how: 'Markera ett åtagande som klart.', link: '/idag' },
        { id: 'forutsagelse', text: 'Skrivit en förutsägelse innan ett test', done: predicted, how: 'Planera ett test och skriv vad ni tror kommer att hända.', link: testNeed ? `/behov/${testNeed.id}?till=tester` : undefined },
        { id: 'testbeslut', text: 'Fattat ett beslut utifrån ett test', done: decidedTest, how: 'Besluta om testet: fortsätta, justera, avsluta eller gå mot införande.', link: testNeed ? `/behov/${testNeed.id}?till=tester` : undefined },
        { id: 'egettest', text: 'Lett ett eget test och skrivit vad ni såg', done: ownTest, how: 'Registrera testet i uppdragsöverenskommelsen.', link: firstMyNeed ? `/behov/${firstMyNeed.id}` : undefined },
      ],
    },
    {
      id: 'lara', title: 'Lära tillsammans', why: 'Strukturerad reflektion efter verkliga händelser förbättrar teams resultat.',
      steps: [
        { id: 'beslut', text: 'Gjort en beslutsanteckning', done: decision, how: 'Skriv vad ni trodde, såg, ändrade och gör härnäst.', link: firstMyNeed ? `/behov/${firstMyNeed.id}?till=aterblick` : undefined },
        { id: 'aterblick', text: 'Frågat om ni behöver ompröva antagandet, inte bara arbetssättet', done: retro, how: 'Gör en återblick efter ett test och svara på dubbelloopsfrågan.', link: firstMyNeed ? `/behov/${firstMyNeed.id}?till=aterblick` : undefined },
        { id: 'ovning', text: 'Gjort tre korta övningar', done: practised >= 3, how: 'Dagens övning tar en minut.', link: '/larande' },
        { id: 'lardom', text: 'Delat en lärdom vid avslut', done: lessonShared, how: 'Svara på ”vad gör ni annorlunda nästa gång?” när stödet avslutas.' },
      ],
    },
  ];
  if (me?.isCoordinator || me?.supportActorId) {
    paths.push({
      id: 'hallaihop', title: 'Hålla ihop arbetet', why: 'Ett tydligt besked, även ”inte nu”, är bättre än tystnad.',
      steps: [
        ...(me.isCoordinator ? [{ id: 'besked', text: 'Lämnat ett besked på ett inskickat behov', done: gaveBesked, how: 'Öppna inflödet under Samordning.', link: '/samordning' }] : []),
        { id: 'itid', text: 'Svarat på en överlämning före fristen', done: answeredInTime, how: 'Bekräfta med ett eget datum, eller svara ”inte nu”.', link: '/idag' },
      ],
    });
  }
  return paths;
}

const PATH_ORDER: Record<RoleLens, string[]> = {
  ledare: ['prova', 'lara', 'forsta', 'hallaihop'], chef: ['prova', 'lara', 'forsta', 'hallaihop'],
  samordnare: ['hallaihop', 'lara', 'prova', 'forsta'], specialist: ['hallaihop', 'lara', 'prova', 'forsta'], medarbetare: ['forsta', 'prova', 'lara', 'hallaihop'],
};

/** Nästa steg i lärresan, i den ordning som passar personens arbete. */
export function nextStep(paths: Path[], lens: RoleLens = 'medarbetare'): { path: Path; step: Step } | undefined {
  const ordered = [...paths].sort((a, b) => PATH_ORDER[lens].indexOf(a.id) - PATH_ORDER[lens].indexOf(b.id));
  for (const path of ordered) {
    const step = path.steps.find((s) => !s.done);
    if (step) return { path, step };
  }
  return undefined;
}

// ---------- Övningar med utspridd repetition ----------

/** Dagar till nästa repetition per låda. Låda 0 = aldrig övad. */
export const INTERVALS = [0, 1, 3, 7, 14, 30];

export function isDue(p: Preferences['practice'][string] | undefined, today: ISODate): boolean {
  return !p || p.due <= today;
}

export function pickExercise(methodIds: string[], prefs: Preferences, now: Date = new Date()): string | undefined {
  const today = todayISO(now);
  const disliked = new Set(Object.entries(prefs.tipFeedback).filter(([, v]) => v === 'ned').map(([k]) => k.split(':')[0]));
  const liked = new Set(Object.entries(prefs.tipFeedback).filter(([, v]) => v === 'upp').map(([k]) => k.split(':')[0]));
  const due = methodIds.filter((id) => isDue(prefs.practice[id], today));
  if (!due.length) return undefined;
  const score = (id: string) => (liked.has(id) ? -2 : 0) + (disliked.has(id) ? 2 : 0) + (prefs.practice[id] ? 0 : -1) + (prefs.practice[id]?.box ?? 0) * 0.1;
  return [...due].sort((a, b) => score(a) - score(b))[0];
}

export function answerExercise(prefs: Preferences, methodId: string, correct: boolean, now: Date = new Date()): Preferences['practice'] {
  const cur = prefs.practice[methodId] ?? { box: 0, due: todayISO(now), answered: 0, correct: 0 };
  const box = correct ? Math.min(cur.box + 1, INTERVALS.length - 1) : 1;
  return {
    ...prefs.practice,
    [methodId]: { box, due: addDays(todayISO(now), INTERVALS[box]), answered: cur.answered + 1, correct: cur.correct + (correct ? 1 : 0) },
  };
}

/** Metoder personen har visat att hen kan. Grundtipset behöver inte visas igen. */
export function mastered(prefs: Preferences): string[] {
  return Object.entries(prefs.practice).filter(([, p]) => p.box >= 3).map(([id]) => id);
}
