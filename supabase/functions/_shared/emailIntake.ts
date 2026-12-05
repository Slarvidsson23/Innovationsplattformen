// GENERERAD av scripts/sync-functions.mjs från src/domain. Ändra i originalet och kör npm run sync:functions.
// Behov som kommer in med e-post. Mejlet görs om till behovsguidens sex frågor, av plattformens AI-stöd
// eller av reglerna här. Mottagningen granskar tolkningen, och avsändaren får ett svar om vad som händer
// och en inbjudan att logga in och arbeta direkt i verktyget.
// Modulen har inga beroenden utöver typerna, så att servern kan använda samma regler (npm run sync:functions).

import type { Answer, Handover } from './types.ts';

export type QuestionId = 'vem' | 'idag' | 'sett' | 'provat' | 'battre' | 'hjalp';
export const EMAIL_QUESTIONS: { id: QuestionId; label: string }[] = [
  { id: 'vem', label: 'Vem' }, { id: 'idag', label: 'I dag' }, { id: 'sett', label: 'Sett' },
  { id: 'provat', label: 'Prövat' }, { id: 'battre', label: 'Bättre' }, { id: 'hjalp', label: 'Hjälp med' },
];

export interface ConvertedEmail { title: string; answers: Record<QuestionId, Answer> }

/** Tar bort hälsning, signatur och citerade svar, så att bara själva beskrivningen återstår. */
export function cleanBody(body: string): string {
  const lines = body.replace(/\r/g, '').split('\n');
  const out: string[] = [];
  for (const raw of lines) {
    const l = raw.trim();
    if (/^(med vänlig hälsning|vänliga hälsningar|hälsningar|mvh|\/\/|--\s*$|skickat från)/i.test(l)) break;
    if (/^(från|from|skickat|sent|till|to|ämne|subject):/i.test(l) || l.startsWith('>')) break;
    if (/^(hej|hejsan|hallå|god morgon|tjena)\b[^.]{0,40}[,!]?$/i.test(l)) continue;
    out.push(l);
  }
  return out.join(' ').replace(/\s+/g, ' ').trim();
}

const RULES: [QuestionId, RegExp][] = [
  ['provat', /\b(provat|prövat|testat|försökt|försök|har vi gjort|gjorde vi|vi har (satt|lagt|infört|börjat|skrivit|bytt)|har satt upp)\b/i],
  ['hjalp', /\b(hjälp|stöd|råd|vet inte vem|vem ska vi|vem kan|behöver någon|kontakta)\b/i],
  ['battre', /\b(skulle vilja|vill att|vill kunna|önskar|skulle vara bra|bättre|målet|om vi kunde|kunde vi)\b/i],
  ['sett', /(\b\d+\b|\b(sett|märkt|räknat|mätt|klagomål|avvikelse|per dag|per vecka|per kväll|per månad|i veckan|förra veckan|varje dag|varje kväll|flera gånger)\b)/i],
  ['vem', /\b(patienter|patienten|invånare|besökare|resenärer|medarbetare|personalen|kollegor|kunder|föreningar|unga|äldre|anhöriga|nyanställda|chefer|elever)\b/i],
];

/** Gör om ett mejl till behovets form med enkla regler. Det som inte går att placera hamnar under ”I dag”. */
export function convertEmail(subject: string, body: string): ConvertedEmail {
  const text = cleanBody(body);
  const sentences = text.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter((s) => s.length > 2);
  const bucket: Record<QuestionId, string[]> = { vem: [], idag: [], sett: [], provat: [], battre: [], hjalp: [] };
  for (const s of sentences) bucket[(RULES.find(([, re]) => re.test(s))?.[0]) ?? 'idag'].push(s);
  // Den första meningen som nämner vem som berörs beskriver ofta också vad som händer.
  if (!bucket.idag.length && bucket.vem.length > 1) bucket.idag.push(bucket.vem.splice(1).join(' '));
  const answers = Object.fromEntries(EMAIL_QUESTIONS.map((q) => [q.id, bucket[q.id].length ? { text: bucket[q.id].join(' '), unknown: false } : { text: '', unknown: true }])) as Record<QuestionId, Answer>;
  return { title: titleFrom(subject, sentences[0] ?? ''), answers };
}

export function titleFrom(subject: string, first: string): string {
  const s = subject.replace(/^((sv|re|vb|fw|fwd)\s*:\s*)+/i, '').trim();
  if (s.length >= 6 && !/^(behov|idé|ide|förslag|fråga|hej|problem)$/i.test(s)) return s.charAt(0).toUpperCase() + s.slice(1);
  const words = first.replace(/[.!?]$/, '').split(/\s+/).slice(0, 9).join(' ');
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : 'Behov som kom in med e-post';
}

/** Tolkar AI-stödets svar, som har en rad per fråga: ”Rubrik: …”, ”Vem: …” och så vidare. */
export function parseAiConversion(text: string, fallback: ConvertedEmail): ConvertedEmail {
  const get = (label: string) => text.match(new RegExp(`^\\s*${label}\\s*:\\s*(.+)$`, 'im'))?.[1]?.trim();
  const ans = (label: string, id: QuestionId): Answer => {
    const v = get(label);
    return v && !/^(okänt|vet inte|saknas|–|-)$/i.test(v) ? { text: v, unknown: false } : fallback.answers[id];
  };
  return {
    title: get('Rubrik') ?? fallback.title,
    answers: { vem: ans('Vem', 'vem'), idag: ans('I dag', 'idag'), sett: ans('Sett', 'sett'), provat: ans('Prövat', 'provat'), battre: ans('Bättre', 'battre'), hjalp: ans('Hjälp med', 'hjalp') },
  };
}

export const EMAIL_AI_PROMPT = 'Gör om mejlet till ett behov i Region Uppsalas innovationsplattform. Svara med exakt dessa rader, och skriv "Okänt" om mejlet inte säger något om frågan. Använd avsändarens egna ord. Hitta inte på. Skriv inga personuppgifter.\nRubrik: (högst åtta ord, ett problem, inte en lösning)\nVem: (vem som möter problemet, i vilken situation)\nI dag: (vad som händer i dag, och vad det får för följd)\nSett: (vad de har sett som tyder på det)\nPrövat: (vad som redan prövats)\nBättre: (vad som skulle fungera bättre, och hur de skulle märka det)\nHjälp med: (vilket beslut eller nästa steg de behöver hjälp med)';

/** Svaret till den som mejlade: vad som har hänt, vad som händer sedan, hur tolkningen ser ut och hur man kommer in i verktyget. */
export function emailReply(o: { title: string; dnr?: string; due: string; answers: Record<QuestionId, Answer>; siteUrl: string; hasAccount: boolean }): string {
  const lines = EMAIL_QUESTIONS.map((q) => `${q.label}: ${o.answers[q.id].unknown ? 'Det vet vi inte ännu' : o.answers[q.id].text}`);
  return [
    'Hej',
    '',
    `Tack för ditt mejl. Ditt behov ”${o.title}” har kommit in till Region Uppsala Innovation${o.dnr ? ` och har diarienummer ${o.dnr}` : ''}.`,
    '',
    'Det här händer nu',
    `- Mottagningen läser behovet och lämnar ett besked senast ${o.due}.`,
    '- Beskedet säger vilket stöd ni kan få och vem som äger nästa steg, med namn.',
    '- Tills dess äger du behovet. Inget har bestämts åt dig.',
    '',
    'Så här tolkade vi ditt mejl',
    ...lines,
    '',
    'Stämmer något inte? Svara på det här mejlet, så rättar vi.',
    '',
    'Vill du lägga till något? Svara på det här mejlet, så hamnar ditt svar i behovet.',
    '',
    o.hasAccount
      ? `Du kan följa behovet, svara på frågor och se beskedet direkt i verktyget: ${o.siteUrl}`
      : `Vill du följa behovet, ändra det eller arbeta direkt i verktyget? Logga in med den här e-postadressen på ${o.siteUrl}. Du får en inloggningslänk, inget lösenord behövs. Ditt behov finns redan där.`,
    '',
    'Skriv inte patient- eller personuppgifter i mejl till oss. Ett inskickat behov kan bli en allmän handling.',
    '',
    'Hälsningar',
    'Region Uppsala Innovation',
  ].join('\n');
}

/** E-postadressen för en person i demonstrationen, till exempel lina.holm@regionuppsala.se. */
export function demoEmailOf(name: string): string {
  return `${name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z ]/g, '').trim().replace(/\s+/g, '.')}@regionuppsala.se`;
}

/* ---------------- Svar via e-post ---------------- */

/** Märkningen i ämnesraden som kopplar ett svar till rätt behov eller fråga. */
export const needToken = (needId: string) => `[behov:${needId}]`;
export const handoverToken = (needId: string, handoverId: string) => `[fråga:${needId}/${handoverId}]`;

export type ReplyTarget = { kind: 'behov'; needId: string } | { kind: 'fraga'; needId: string; handoverId: string };

export function replyTarget(subject: string): ReplyTarget | undefined {
  const h = subject.match(/\[fråga:([\w-]+)\/([\w-]+)\]/);
  if (h) return { kind: 'fraga', needId: h[1], handoverId: h[2] };
  const n = subject.match(/\[behov:([\w-]+)\]/);
  return n ? { kind: 'behov', needId: n[1] } : undefined;
}

/** Aviseringen till en specialist: frågan, vilket vägval den påverkar och tre sätt att svara direkt. */
export function handoverEmail(o: { question: string; wantedAnswer: string; affects?: string; due: string; fromName: string; link: string; needId: string; handoverId: string }): { subject: string; text: string } {
  return {
    subject: `Fråga till dig: ${o.question.slice(0, 60)} ${handoverToken(o.needId, o.handoverId)}`,
    text: [
      'Hej',
      '',
      `${o.fromName} på innovationsenheten har en fråga till dig.`,
      '',
      `Fråga: ${o.question}`,
      `Önskat besked: ${o.wantedAnswer}`,
      ...(o.affects ? [`Beskedet påverkar: ${o.affects}`] : []),
      `Svar önskas senast: ${o.due}`,
      '',
      'Du kan svara direkt på det här mejlet:',
      '- Skriv ditt besked, så registreras det som ditt svar.',
      '- Börja med ”Inte nu” om du inte hinner, gärna med när du kan.',
      '- Börja med ”Inte vi” och föreslå vem som äger frågan om det inte är du.',
      '',
      `Eller öppna frågan: ${o.link}`,
      '',
      'Hälsningar',
      'Innovationsplattformen',
    ].join('\n'),
  };
}

/** Ett svar på aviseringen blir en handling på frågan: besked, inte nu eller inte vi. */
export function applyEmailReply(h: Handover, by: string, body: string, now = new Date()): Handover {
  const text = cleanBody(body);
  const at = now.toISOString();
  if (!text) throw new Error('Svaret är tomt.');
  if (h.toId !== by) throw new Error('Bara mottagaren kan svara på frågan.');
  if (!['skickad', 'bekraftad'].includes(h.status)) throw new Error('Frågan är redan besvarad.');
  const history = [...h.history];
  if (/^inte nu\b/i.test(text)) {
    const until = new Date(now.getTime() + 60 * 86400000).toISOString().slice(0, 10);
    return { ...h, status: 'inte_nu', notNowUntil: until, history: [...history, { at, by, action: 'inte_nu', text: `Via e-post: ${text}` }] };
  }
  if (/^inte vi\b/i.test(text)) {
    const suggestion = text.replace(/^inte vi[\s.,:!-]*/i, '').trim() || 'Föreslår ingen annan väg.';
    return { ...h, status: 'inte_vi', suggestion, history: [...history, { at, by, action: 'inte_vi', text: suggestion }] };
  }
  if (h.status === 'skickad') history.push({ at, by, action: 'bekrafta', text: 'Bekräftad via e-post' });
  return { ...h, status: 'klar', answer: text, history: [...history, { at, by, action: 'besvara', text: `Via e-post: ${text}` }] };
}
