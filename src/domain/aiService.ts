// AI-stöd som är inbyggt i plattformen. Ingen behöver ett eget konto hos någon AI-tjänst.
// 1. Med server: regionens AI-tjänst via plattformens egen funktion ai, om den är påslagen (SERVER.ai).
//    Regionen väljer modell och leverantör efter konsekvensbedömning enligt Policy för digitalisering och AI.
//    Funktionen fungerar för alla som använder webbplatsen, inloggade eller inte.
// 2. Annars, och alltid i demonstrationen: plattformens egna regler, som körs i webbläsaren och aldrig skickar text någonstans.
// Text som ser ut att innehålla personnummer skickas aldrig. Personen avgör alltid vad som används.

import { QUESTIONS, looksLikePersonalId } from './guide';
import { solutionLanguage } from './ai';
import { EMAIL_AI_PROMPT, EMAIL_QUESTIONS, convertEmail } from './emailIntake';

export type AiTask = 'epost' | 'problemformulering' | 'foljdfragor' | 'guidesvar' | 'utkast' | 'bedomning' | 'overlamningsfraga' | 'lattlast' | 'scenarier' | 'veckobrev';
export interface AiResult { text: string; source: 'server' | 'regler' }
export const SOURCE_LABEL: Record<AiResult['source'], string> = { server: 'Förslag från plattformens AI-stöd', regler: 'Förslag från plattformens inbyggda regler' };

const BASE = 'Du är ett stöd i Region Uppsalas innovationsplattform. Skriv på svensk klarspråk, kort och konkret. Hitta aldrig på fakta om personer eller regionen. Skriv inga personuppgifter. Föreslå, bestäm inte.';
const PROMPTS: Record<AiTask, string> = {
  epost: EMAIL_AI_PROMPT,
  problemformulering: 'Formulera om texten till en problemformulering utan lösningsord: vem behöver kunna göra vad, i vilken situation, och vad händer i dag. Högst tre meningar. Lägg till en rad som börjar med "Att ta reda på:" med den viktigaste öppna frågan.',
  foljdfragor: 'Föreslå fyra följdfrågor till en intervjuguide om en konkret händelse. En fråga per rad, utan numrering. Frågorna ska vara öppna och inte leda mot en lösning.',
  guidesvar: 'Du läser ett svar i en behovsguide. Ge högst tre korta råd, en per rad: 1) en följdfråga som gör svaret mer konkret, 2) om svaret beskriver en lösning i stället för ett problem, säg det, 3) om något verkar vara en gissning, föreslå hur man kan ta reda på det. Skriv "Svaret är tydligt." om det inte behövs något.',
  utkast: 'Läs utkastet till ett behov. Svara med exakt dessa rader: "Rubrik: …" (högst åtta ord, ett problem, inte en lösning), "Tema: …" (ett av Tillgänglighet, Frigöra tid, Patientsäkerhet, Arbetsmiljö, Delaktighet, Hållbarhet), "Stödform: …" (en av Vägledning, Vägvisning, Överlämning, Kort utforskning, Tidsatt coachning) med ett kort skäl, "Saknas: …" (det viktigaste som saknas), "Första steg: …" (en metod eller ett konkret nästa steg).',
  bedomning: 'Sammanfatta behovet inför ett besked i högst fem punkter: vem berörs, vad händer i dag, vad som är känt och okänt, vilken stödform som verkar passa och varför, och en fråga att ställa till verksamheten. En punkt per rad.',
  overlamningsfraga: 'Formulera en konkret fråga till en specialistfunktion utifrån behovet. Svara med två rader: "Fråga: …" och "Önskat besked: …". Frågan ska gå att besvara med ett besked inom några veckor.',
  lattlast: 'Skriv om texten på lättläst svenska: korta meningar, vanliga ord, en sak per mening.',
  scenarier: 'Utifrån signalen, skriv två olika möjliga framtider på två rader, i formen "Namn: beskrivning". Lägg till en rad "Berör: …" med grupper som kan förlora tillgång till något, och en rad "Följd: …" med en möjlig följd för en verksamhet.',
  veckobrev: 'Skriv ett kort veckobrev till ledningen om läget i stödet: vad som kommit in, vad som väntar, vad som behöver beslut. Högst sex meningar.',
};

/** Om AI-tjänsten finns här. Används för att visa vad källan blir. */
export async function aiAvailable(): Promise<AiResult['source']> {
  const { SERVER } = await import('../store/serverConfig');
  const { serverActive } = await import('../store/supabase');
  return SERVER.ai && serverActive ? 'server' : 'regler';
}

export async function askAI(task: AiTask, input: string): Promise<AiResult> {
  if (looksLikePersonalId(input)) return { text: 'Texten ser ut att innehålla ett personnummer och skickas inte. Ta bort det och försök igen.', source: 'regler' };
  const prompt = `${BASE}\n\nUppgift: ${PROMPTS[task]}\n\nText:\n"""\n${input.slice(0, 6000)}\n"""`;
  try {
    const { SERVER } = await import('../store/serverConfig');
    const { getSupabase } = await import('../store/supabase');
    const supabase = SERVER.ai ? await getSupabase() : null;
    if (supabase) {
      const { data, error } = await supabase.functions.invoke('ai', { body: { task, prompt } });
      if (!error && data?.text) return { text: String(data.text).trim(), source: 'server' };
    }
  } catch { /* reserv */ }
  return { text: rules(task, input), source: 'regler' };
}

/** Verktygets egna regler. Enklare, men fungerar alltid och lämnar aldrig enheten. */
export function rules(task: AiTask, input: string): string {
  const t = input.toLowerCase();
  const sol = solutionLanguage(input);
  switch (task) {
    case 'epost': {
      const [subject, ...rest] = input.split('\n');
      const c = convertEmail(subject.replace(/^Ämne:\s*/, ''), rest.join('\n'));
      return [`Rubrik: ${c.title}`, ...EMAIL_QUESTIONS.map((q) => `${q.label}: ${c.answers[q.id].unknown ? 'Okänt' : c.answers[q.id].text}`)].join('\n');
    }
    case 'problemformulering':
      return `${sol ? `Texten beskriver en lösning (”${sol}”). ` : ''}Skriv vem som behöver kunna göra vad, och i vilken situation. Till exempel: ”Resenärer som ska byta vid en störning behöver veta vilket byte som fungerar.”\nAtt ta reda på: hur ofta det händer, och för vilka.`;
    case 'foljdfragor':
      return ['Vad hände precis innan?', 'Vad gjorde du för att lösa det?', 'Vem mer var inblandad?', 'Hur ofta händer det, och senast när?'].join('\n');
    case 'guidesvar': {
      const out: string[] = [];
      if (input.trim().length < 40) out.push('Kan du ge ett konkret exempel? Berätta om senaste gången det hände.');
      if (sol) out.push(`Svaret beskriver en lösning (”${sol}”). Vad är problemet som lösningen ska lösa?`);
      if (/\b(alla|aldrig|alltid|ingen)\b/.test(t)) out.push('Svaret innehåller ord som alla, aldrig eller alltid. Hur vet ni det? Finns det undantag?');
      if (/\b(tror|antar|förmodligen|kanske)\b/.test(t)) out.push('En del bygger på antaganden. Hur kan ni ta reda på det, till exempel med tre korta samtal?');
      return out.length ? out.join('\n') : 'Svaret är tydligt.';
    }
    case 'utkast': {
      const unknown = (input.match(/Det vet vi inte ännu/g) ?? []).length;
      return [`Stödform: ${unknown >= 2 ? 'Kort utforskning, eftersom flera frågor är öppna' : sol ? 'Vägledning, för att hitta problemet bakom lösningen' : 'Vägledning eller tidsatt coachning, beroende på hur viktigt det är'}`, `Saknas: ${unknown ? 'svar på de öppna frågorna' : 'hur ofta det händer och för hur många'}`, 'Första steg: intervjua tre personer som nyligen mött problemet.'].join('\n');
    }
    case 'bedomning': return input.split('\n').filter(Boolean).slice(0, 4).join('\n');
    case 'overlamningsfraga': return 'Fråga: Vad krävs för att pröva det här i liten skala, och finns det något som hindrar det?\nÖnskat besked: Ja, nej eller vad som behövs, inom tre veckor.';
    case 'lattlast': return input.split(/(?<=[.!?])\s+/).map((s) => s.split(/,\s*(?:och|men|eftersom)\s+/).join('. ')).join(' ');
    case 'scenarier': return 'Långsam förändring: det sker gradvis och verksamheterna hinner anpassa sig.\nSnabb förändring: det sker på kort tid och slår hårdast mot dem med minst marginaler.\nBerör: äldre, personer på landsbygden och de som inte använder digitala kanaler.\nFöljd: ett behov av alternativa kontaktvägar.';
    case 'veckobrev': return input.split('\n').slice(0, 6).join(' ');
  }
}

/** Utkastet som text, för AI-granskningen i guiden. */
export function draftText(answers: Record<string, { text: string; unknown: boolean }>): string {
  return QUESTIONS.map((q) => `${q.short}: ${answers[q.id]?.unknown ? 'Det vet vi inte ännu' : answers[q.id]?.text || '–'}`).join('\n');
}
