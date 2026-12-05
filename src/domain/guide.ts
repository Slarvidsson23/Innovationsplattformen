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

  // Vad vill personen ta reda på? Det avgör om rådet blir observation, intervju eller mätning.
  const asked = ['hjalp', 'idag', 'battre'].map((k) => answers[k]?.text ?? '').join(' ').toLowerCase();
  const intent: 'observera' | 'intervju' | 'mata' | undefined =
    /(^|\s)var(\s|$)|var någonstans|hittar|tar fel|vägen|tvekar|vilse|ingång|skylt|letar/.test(asked) ? 'observera'
    : /varför|förstå|anledning|orsak|vad de tycker/.test(asked) ? 'intervju'
    : /hur ofta|hur många|antal|andel|mäta|räkna/.test(asked) ? 'mata' : undefined;

  if (intent === 'observera' && (firstUnknown?.id === 'sett' || firstUnknown?.id === 'battre' || firstUnknown?.id === 'hjalp' || firstUnknown?.id === 'idag')) {
    return {
      title: 'Föreslagen första observation',
      text: `Följ några ${subject} på plats, från det att de kommer, och se var de tvekar eller tar fel väg. Skriv ner platsen, vad de letade efter och vad de gjorde i stället.`,
      why: 'När frågan är var något går fel ger en observation på plats mer än en räkning. Ni ser det som ingen tänker på att berätta.',
    };
  }
  if (intent === 'intervju' && (firstUnknown?.id === 'sett' || firstUnknown?.id === 'battre')) {
    return {
      title: 'Föreslaget första samtal',
      text: `Prata med tre av ${subject} om den senaste gången det hände. Fråga vad de försökte göra, vad som var svårt och vad de gjorde i stället.`,
      why: 'När frågan är varför något händer ger den senaste konkreta händelsen säkrare svar än frågor om vad man tycker i allmänhet.',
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
