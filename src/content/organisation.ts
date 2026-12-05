// Region Uppsalas organisation, som profilerna i demonstrationen bygger på.
// Källor: regionens kunskapsunderlag om beslutsarkitekturen (2026) och introduktionsmaterial för förtroendevalda.
// Sedan 2024 är Regionkontoret och Resurscentrum sammanslagna till Region Uppsalas ledningskontor.
// Personerna i demonstrationen är påhittade. Förvaltningar, nämnder och yrkesroller är verkliga.
// Enhetsnamn inom ledningskontoret (till exempel IT-centrum och Regionarkivet) bör stämmas av mot aktuell organisation.

export interface Forvaltning {
  id: string;
  name: string;
  area: string;
  /** Styrelse eller nämnd som förvaltningen arbetar åt. */
  organ?: string;
  /** Exempel på verksamheter och avdelningar inom förvaltningen. */
  parts: string[];
}

export const FORVALTNINGAR: Forvaltning[] = [
  { id: 'ledningskontoret', name: 'Ledningskontoret', area: 'Regionstyrelsens förvaltning, leds av regiondirektören', organ: 'Regionstyrelsen', parts: [
    'Avdelningen för ekonomi och styrning', 'HR-avdelningen', 'Hälso- och sjukvårdsavdelningen', 'Digitaliseringsavdelningen',
    'Kommunikationsavdelningen', 'Avdelningen för regional utveckling', 'Forsknings- och innovationsavdelningen',
    'Juridiska enheten', 'Säkerhet och beredskap', 'Nämndkansli', 'IT-centrum', 'Regionarkivet',
  ] },
  { id: 'akademiska', name: 'Akademiska sjukhuset', area: 'Universitetssjukhus', organ: 'Sjukhusstyrelsen', parts: ['Områden och verksamheter', 'Vårdavdelningar och mottagningar', 'Kvalitet och patientsäkerhet'] },
  { id: 'lasarettet', name: 'Lasarettet i Enköping', area: 'Länssjukhus', organ: 'Sjukhusstyrelsen', parts: ['Akutmottagning', 'Operation', 'Vårdavdelningar och mottagningar', 'Kvalitet och patientsäkerhet'] },
  { id: 'nara', name: 'Nära vård och hälsa', area: 'Primärvård, habilitering, psykiatri och annan nära vård', organ: 'Vårdstyrelsen', parts: ['Vårdcentraler', 'Habilitering', 'Ungdomsmottagningar', 'Kvalitet och patientsäkerhet'] },
  { id: 'folktandvarden', name: 'Folktandvården', area: 'Allmän- och specialisttandvård', organ: 'Vårdstyrelsen', parts: ['Tandvårdskliniker', 'Specialisttandvård', 'Digital mottagning'] },
  { id: 'trafik', name: 'Trafik och samhälle', area: 'Kollektivtrafik (UL), sjukresor och samhällsplanering', organ: 'Trafik- och samhällsutvecklingsnämnden', parts: ['UL', 'Kundservice', 'Trafikplanering', 'Sjukresor'] },
  { id: 'fastighet', name: 'Fastighet och service', area: 'Fastigheter, teknik och service', organ: 'Fastighets- och servicenämnden', parts: ['Fastighetsförvaltning', 'Teknik', 'Service till vården'] },
  { id: 'kultur', name: 'Kultur och bildning', area: 'Kulturverksamhet, folkhögskola och konferens', organ: 'Kulturnämnden', parts: ['Kulturutveckling', 'Konstenheten', 'Region Uppsala folkhögskola', 'Wiks slott'] },
];

/** Förtroendevalda och politiska sekreterare hör till den politiska organisationen, inte till en förvaltning. */
export const POLITIK: Forvaltning = {
  id: 'politik', name: 'Politiska organisationen', area: 'Förtroendevalda och politiskt stöd',
  parts: ['Regionfullmäktige', 'Regionstyrelsen', 'Sjukhusstyrelsen', 'Vårdstyrelsen', 'Trafik- och samhällsutvecklingsnämnden', 'Fastighets- och servicenämnden', 'Kulturnämnden', 'Regionala utvecklingsnämnden', 'Patientnämnden'],
};

export const ALLA_ORGANISATIONER: Forvaltning[] = [...FORVALTNINGAR, POLITIK];

export function forvaltning(id?: string): Forvaltning | undefined {
  return ALLA_ORGANISATIONER.find((f) => f.id === id);
}

export type Niva = 'medarbetare' | 'enhetschef' | 'avdelningschef' | 'verksamhetschef' | 'direktor' | 'politiker' | 'politiskt_stod';

export const NIVAER: { id: Niva; label: string; help: string }[] = [
  { id: 'medarbetare', label: 'Medarbetare', help: 'Du arbetar i verksamheten eller i en stödfunktion.' },
  { id: 'enhetschef', label: 'Enhetschef', help: 'Du leder en enhet, till exempel en mottagning eller en vårdcentral.' },
  { id: 'avdelningschef', label: 'Avdelningschef', help: 'Du leder en avdelning, i vården eller på ledningskontoret.' },
  { id: 'verksamhetschef', label: 'Verksamhetschef', help: 'Du leder ett verksamhetsområde och prioriterar mellan enheter.' },
  { id: 'direktor', label: 'Direktör', help: 'Du leder en förvaltning eller hela regionens tjänsteorganisation.' },
  { id: 'politiker', label: 'Politiker', help: 'Du är förtroendevald i en styrelse eller nämnd.' },
  { id: 'politiskt_stod', label: 'Politiskt stöd', help: 'Du är politisk sekreterare eller stöd till förtroendevalda.' },
];

export function nivaLabel(n?: Niva): string {
  return NIVAER.find((x) => x.id === n)?.label ?? 'Medarbetare';
}

/** Ledningen ser sammanställningar över många behov enligt åtkomstmatrisen. */
export const LEDNINGSNIVAER: Niva[] = ['verksamhetschef', 'direktor', 'politiker', 'politiskt_stod'];
export const CHEFSNIVAER: Niva[] = ['enhetschef', 'avdelningschef', 'verksamhetschef', 'direktor'];

export interface Stodroll {
  id: string;
  /** Yrkestitel som den används i regionen. */
  title: string;
  /** Stödfunktionen i katalogen som rollen tar emot frågor för. */
  actorId: string;
}

/** Yrkesroller i stödfunktionerna. En person kan välja en av dem i sin profil. */
export const STODROLLER: Stodroll[] = [
  { id: 'innovationsradgivare', title: 'Innovationsrådgivare', actorId: 'innovation' },
  { id: 'innovationsledare', title: 'Innovationsledare', actorId: 'innovation' },
  { id: 'forskningsradgivare', title: 'Forskningsrådgivare', actorId: 'forskning' },
  { id: 'jurist', title: 'Jurist', actorId: 'juridik' },
  { id: 'dataskyddsombud', title: 'Dataskyddsombud', actorId: 'dataskydd' },
  { id: 'inkopare', title: 'Inköpare', actorId: 'inkop' },
  { id: 'upphandlare', title: 'Upphandlare', actorId: 'inkop' },
  { id: 'ekonom', title: 'Ekonom', actorId: 'ekonomi' },
  { id: 'controller', title: 'Controller', actorId: 'ekonomi' },
  { id: 'hr', title: 'HR-konsult', actorId: 'hr' },
  { id: 'kommunikator', title: 'Kommunikatör', actorId: 'kommunikation' },
  { id: 'kvalitetsutvecklare', title: 'Kvalitetsutvecklare', actorId: 'kvalitet' },
  { id: 'patientsakerhet', title: 'Patientsäkerhetssamordnare', actorId: 'kvalitet' },
  { id: 'verksamhetsutvecklare', title: 'Verksamhetsutvecklare', actorId: 'verksamhetsutveckling' },
  { id: 'systemforvaltare', title: 'Systemförvaltare', actorId: 'system' },
  { id: 'it', title: 'IT-tekniker', actorId: 'system' },
  { id: 'ai', title: 'AI-strateg', actorId: 'ai' },
  { id: 'digitalisering', title: 'Digitaliseringsstrateg', actorId: 'ai' },
  { id: 'informationssakerhet', title: 'Informationssäkerhetsspecialist', actorId: 'sakerhet' },
  { id: 'sakerhetssamordnare', title: 'Säkerhets- och beredskapssamordnare', actorId: 'sakerhet' },
  { id: 'arkivarie', title: 'Arkivarie', actorId: 'arkiv' },
];

export function stodroll(id?: string): Stodroll | undefined {
  return STODROLLER.find((r) => r.id === id);
}

/** Roller som gör personen till stödsamordnare och mottagning för nya behov. */
export const SAMORDNARROLLER = ['innovationsradgivare', 'innovationsledare'];

export const ALL_ORGS_FOR_FORM = ALLA_ORGANISATIONER;
