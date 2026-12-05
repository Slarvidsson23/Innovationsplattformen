import type { BeskedType } from './types';

export interface BeskedDef {
  type: BeskedType;
  label: string;
  when: string;
  gets: string;
  /** Kräver beskedet en stödsamordnare? (Specifikationen: roller tillsätts när de behövs.) */
  needsCoordinator: boolean;
  owner: string;
}

export const BESKED: BeskedDef[] = [
  { type: 'vagledning', label: 'Vägledning', when: 'Frågor som verksamheten kan driva själv', gets: 'Ett kort samtal, ett nästa steg och vid behov en mall eller ett exempel', needsCoordinator: false, owner: 'Verksamheten' },
  { type: 'vagvisning', label: 'Vägvisning', when: 'En annan funktion äger frågan och verksamheten kan ta kontakt själv', gets: 'En kontaktväg och en kort förklaring', needsCoordinator: false, owner: 'Verksamheten' },
  { type: 'overlamning', label: 'Överlämning', when: 'En annan funktion äger frågan och den behöver en introduktion', gets: 'En introduktion till en namngiven mottagare med en konkret fråga', needsCoordinator: true, owner: 'Stödsamordnaren äger överlämningen tills mottagaren bekräftat' },
  { type: 'utforskning', label: 'Kort utforskning', when: 'Ett viktigt men otydligt problem', gets: 'Ett eller två behovssamtal för att avgränsa frågan', needsCoordinator: true, owner: 'Stödsamordnaren' },
  { type: 'coachning', label: 'Tidsatt coachning', when: 'Ett avgränsat mål, till exempel att förstå ett behov och genomföra ett första test', gets: 'Coachning under en avtalad period, med en överenskommelse', needsCoordinator: true, owner: 'Verksamhetens lokala arbetsledare' },
  { type: 'strategiskt', label: 'Strategiskt uppdrag', when: 'Flera verksamheter delar ett viktigt problem', gets: 'Samordning av flera funktioner och verksamheter', needsCoordinator: true, owner: 'En helhetsägare med mandat från ledningen' },
  { type: 'paus', label: 'Paus med villkor', when: 'Behovet är relevant men förutsättningarna saknas just nu', gets: 'Ett villkor eller datum för när frågan kan tas upp igen', needsCoordinator: false, owner: 'En namngiven ägare som kan återaktivera frågan' },
  { type: 'inget_stod', label: 'Inget fortsatt stöd', when: 'Stödet kan inte bidra i frågan', gets: 'Ett skäl och ett realistiskt nästa steg om ett sådant finns', needsCoordinator: false, owner: 'Verksamheten' },
];

export const beskedDef = (t: BeskedType) => BESKED.find((b) => b.type === t)!;

/** Vem som kontaktar vem efter beskedet, med enkla ord. Visas i varje besked. */
export function whoContacts(type: string, coord: string): string {
  switch (type) {
    case 'vagledning': return `Ni tar nästa steg själva. ${coord} har gett vägledning och svarar om ni hör av er.`;
    case 'vagvisning': return `Ni kontaktar själva den som nämns i beskedet. ${coord} har berättat vem, men ingen överlämning görs.`;
    case 'overlamning': return `${coord} kontaktar mottagaren åt er och bevakar tills hen har bekräftat. Ni behöver inte göra något förrän ni får svar.`;
    case 'utforskning': return `${coord} hör av sig och bokar ett första samtal med er.`;
    case 'coachning': return `${coord} bokar första träffen. Ni leder arbetet, ${coord} stöttar under en bestämd tid.`;
    case 'strategiskt': return 'Innovationsenheten och ledningen hör av sig om upplägget.';
    case 'paus': return 'Ingen gör något förrän villkoret i beskedet är uppfyllt. Då prövas pausen igen.';
    case 'inget_stod': return 'Ingen kontaktar er. Ni kan väcka behovet igen om något ändras.';
    default: return '';
  }
}
