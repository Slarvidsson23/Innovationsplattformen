// Behovsguiden: en fråga i taget, ”Det vet vi inte ännu” är alltid giltigt.
// Rådet efter ”Det vet vi inte ännu” utgår från vilken fråga personen inte kunde svara på
// och från de ord personen själv har skrivit.

import type { Answer } from './types';

export interface GuideQuestion {
  id: string;
  question: string;
  help: string;
  placeholder: string;
  short: string; // rubrik i utkastet
}

export const QUESTIONS: GuideQuestion[] = [
  { id: 'vem', question: 'Vem möter problemet, och i vilken situation?', help: 'Tänk på en konkret person och ett konkret tillfälle.', placeholder: 'Till exempel: besökare som kommer till kvällsarrangemang för första gången', short: 'Vem berörs' },
  { id: 'idag', question: 'Vad händer i dag, och vad får det för följd?', help: 'Beskriv det som det är, inte hur det borde vara.', placeholder: 'Vad gör de? Vad blir resultatet?', short: 'Vad händer i dag' },
  { id: 'sett', question: 'Vad har ni sett som tyder på det?', help: 'Observationer, återkoppling eller mätningar räknas.', placeholder: 'Vad har ni hört, sett eller mätt?', short: 'Vad vi har sett' },
  { id: 'provat', question: 'Vad har ni eller någon annan redan prövat?', help: 'Även det som inte fungerade är värt att nämna.', placeholder: 'Försök, idéer eller lösningar ni känner till', short: 'Det som prövats' },
  { id: 'battre', question: 'Vad skulle fungera bättre, och hur skulle ni märka det?', help: 'Beskriv skillnaden, inte lösningen.', placeholder: 'Vad skulle vara annorlunda?', short: 'Hur vi märker att det blivit bättre' },
  { id: 'hjalp', question: 'Vilket beslut eller nästa steg behöver ni hjälp med?', help: 'Har ni redan en lösning? Skriv vad ni behöver ta reda på innan ni går vidare.', placeholder: 'Det vi behöver hjälp med är …', short: 'Det vi behöver hjälp med' },
];

/** Lättläst svenska: kortare frågor och enklare ord. */
export const EASY: Record<string, { question: string; help: string }> = {
  vem: { question: 'Vem har problemet?', help: 'Tänk på en person. När händer det?' },
  idag: { question: 'Vad händer nu?', help: 'Skriv hur det är i dag.' },
  sett: { question: 'Hur vet ni det?', help: 'Vad har ni sett eller hört?' },
  provat: { question: 'Vad har ni gjort redan?', help: 'Skriv även det som inte hjälpte.' },
  battre: { question: 'Hur blir det bättre?', help: 'Vad blir annorlunda? Hur ser ni det?' },
  hjalp: { question: 'Vad behöver ni hjälp med?', help: 'Vad vill ni veta innan ni gör något?' },
};

function snippet(text: string | undefined, max = 70): string {
  const t = (text ?? '').trim().replace(/\s+/g, ' ');
  if (!t) return '';
  const first = t.split(/(?<=[.!?])\s/)[0];
  return first.length > max ? first.slice(0, max).replace(/\s+\S*$/, '') + ' …' : first.replace(/[.!?]$/, '');
}

/** Ett konkret, personligt förslag på första steg. */
export function adviseNextStep(answers: Record<string, Answer>): { title: string; text: string; why: string } {
  const who = snippet(answers.vem?.text);
  const today = snippet(answers.idag?.text);
  const firstUnknown = QUESTIONS.find((q) => answers[q.id]?.unknown);
  const subject = who ? `${who.charAt(0).toLowerCase()}${who.slice(1)}` : 'de som berörs';

  // Vad vill personen ta reda på inför nästa beslut? Den frågan väger tyngst när rådet väljs:
  // observation när frågan gäller var eller när något går fel, samtal när den gäller varför, räkning när den gäller hur ofta.
  const intentOf = (text: string): 'observera' | 'intervju' | 'mata' | undefined => {
    const t = text.toLowerCase();
    if (/hur många|hur ofta|hur vanligt|omfattning|antal|andel|mäta|räkna/.test(t)) return 'mata';
    if (/(^|\s)var(\s|$)|var någonstans|när de|först|osäker|tvekar|hittar|tar fel|vägen|vilse|ingång|skylt|letar/.test(t)) return 'observera';
    if (/varför|förstå|anledning|orsak|vad de tycker|hur de tänker/.test(t)) return 'intervju';
    return undefined;
  };
  const fromDecision = intentOf(answers.hjalp?.text ?? '');
  const fromStory = intentOf([answers.idag?.text, answers.battre?.text].join(' '));
  const intent = fromDecision ?? (firstUnknown && firstUnknown.id !== 'vem' && firstUnknown.id !== 'provat' ? fromStory : undefined);
  const basis = fromDecision ? ' Rådet utgår från frågan ni vill besvara inför nästa beslut.' : '';

  if (intent === 'observera') {
    return {
      title: 'Föreslagen första observation',
      text: `Följ några ${subject} på deras väg och markera var de först blir osäkra eller tvekar. Skriv ner platsen, vad de letade efter och vad de gjorde sedan.`,
      why: `När frågan är var eller när något går fel ger en observation på plats mer än en räkning. Ni ser det som ingen tänker på att berätta.${basis}`,
    };
  }
  if (intent === 'intervju') {
    return {
      title: 'Föreslaget första samtal',
      text: `Prata med tre av ${subject} om den senaste gången det hände. Fråga vad de försökte göra, vad som var svårt och vad de gjorde i stället.`,
      why: `När frågan är varför något händer ger den senaste konkreta händelsen säkrare svar än frågor om vad man tycker i allmänhet.${basis}`,
    };
  }
  if (intent === 'mata') {
    return {
      title: 'Föreslagen första räkning',
      text: today
        ? `Räkna under två veckor varje gång ”${today.charAt(0).toLowerCase()}${today.slice(1)}”, och notera var och när.`
        : `Räkna under två veckor varje gång problemet uppstår för ${subject}, och notera var och när.`,
      why: `När frågan är hur ofta eller hur många ger en enkel räkning ett svar ni kan jämföra med senare.${basis}`,
    };
  }

  if (firstUnknown?.id === 'vem') {
    return {
      title: 'Föreslagen första observation',
      text: today
        ? `Ni vet ännu inte vilka som berörs. Nästa gång ”${today}” händer: notera vem det gäller, när och var.`
        : 'Ni vet ännu inte vilka som berörs. Notera under en vecka vem som drabbas, när och var.',
      why: 'Det är svårt att förbättra något för en grupp man inte kan beskriva. En observation räcker för att börja.',
    };
  }
  if (firstUnknown?.id === 'idag') {
    return {
      title: 'Föreslagen första observation',
      text: `Följ ${subject} vid ett tillfälle och skriv ner vad som faktiskt händer, steg för steg.`,
      why: 'Det som faktiskt händer skiljer sig ofta från hur det är tänkt. En konkret händelse ger mer än en allmän beskrivning.',
    };
  }
  if (firstUnknown?.id === 'sett') {
    return {
      title: 'Föreslagen första observation',
      text: today
        ? `Ni vet ännu inte hur ofta ”${today.charAt(0).toLowerCase()}${today.slice(1)}”. Notera under två veckor varje gång det händer, och var.`
        : `Notera under två veckor varje gång problemet uppstår för ${subject}, och var.`,
      why: 'En enkel räkning visar om problemet är vanligt nog att lägga tid på, och var ni ska börja.',
    };
  }
  if (firstUnknown?.id === 'provat') {
    return {
      title: 'Föreslaget första steg',
      text: 'Fråga två kollegor och idékoordinatorn om någon redan har prövat något liknande. Sök också bland exemplen.',
      why: 'Någon i regionen kan redan ha gjort det. Att börja där sparar tid.',
    };
  }
  if (firstUnknown?.id === 'battre' || firstUnknown?.id === 'hjalp') {
    return {
      title: 'Föreslaget första steg',
      text: `Prata med tre av ${subject} om den senaste gången det hände. Fråga vad de försökte göra och vad som var svårt.`,
      why: 'Den senaste konkreta händelsen ger säkrare svar än frågor om vad man tycker i allmänhet.',
    };
  }
  return {
    title: 'Föreslaget nästa steg',
    text: `Ta med utkastet till ert nästa arbetsmöte och kontrollera beskrivningen med ${subject}.`,
    why: 'Ni har beskrivit mycket. Nästa steg är att pröva om de som berörs känner igen bilden.',
  };
}

/** Föreslagen titel ur personens egna ord. */
export function suggestTitle(answers: Record<string, Answer>): string {
  const t = snippet(answers.idag?.text, 60) || snippet(answers.vem?.text, 60);
  return t || 'Nytt behov';
}


/** Känner igen svenska personnummer och samordningsnummer, med eller utan sekel och bindestreck. */
export function looksLikePersonalId(text: string): boolean {
  return /(?<!\d)(19|20)?\d{2}(0[1-9]|1[0-2])([06][1-9]|[1278]\d|[39][01])[-+ ]?\d{4}(?!\d)/.test(text);
}
