// Region Uppsalas organisation, som profilerna i demonstrationen bygger på.
// Källa: Region Uppsalas introduktionsmaterial för förtroendevalda 2023
// (förvaltningsorganisationen och regiondirektörens ledningsorganisation).
// Personerna i demonstrationen är påhittade. Förvaltningarna, avdelningarna och yrkesrollerna är verkliga.

export interface Forvaltning {
  id: string;
  name: string;
  area: string;
  /** Exempel på verksamheter och avdelningar inom förvaltningen. */
  parts: string[];
}

export const FORVALTNINGAR: Forvaltning[] = [
  { id: 'akademiska', name: 'Akademiska sjukhuset', area: 'Hälso- och sjukvård', parts: ['Verksamhetsområden och kliniker', 'Vårdavdelningar och mottagningar'] },
  { id: 'lasarettet', name: 'Lasarettet i Enköping', area: 'Hälso- och sjukvård', parts: ['Akutmottagning', 'Operation', 'Vårdavdelningar och mottagningar'] },
  { id: 'nara', name: 'Nära vård och hälsa', area: 'Hälso- och sjukvård', parts: ['Vårdcentraler', 'Habilitering', 'Ungdomsmottagningar'] },
  { id: 'folktandvarden', name: 'Folktandvården', area: 'Tandvård', parts: ['Tandvårdskliniker', 'Specialisttandvård', 'Digital mottagning'] },
  { id: 'trafik', name: 'Trafik och samhälle', area: 'Kollektivtrafik och regional utveckling', parts: ['UL', 'Kundservice', 'Trafikplanering'] },
  { id: 'kultur', name: 'Kultur och bildning', area: 'Kultur och bildning', parts: ['Kulturutveckling', 'Konstenheten', 'Region Uppsala folkhögskola', 'Wiks slott'] },
  { id: 'fastighet', name: 'Fastighet och service', area: 'Lokaler och service', parts: ['Fastighetsförvaltning', 'Service till vården'] },
  { id: 'resurscentrum', name: 'Resurscentrum', area: 'Gemensamma tjänster', parts: ['IT-centrum', 'Regionarkivet', 'Vård- och systemtjänster'] },
  { id: 'regionkontoret', name: 'Regionkontoret', area: 'Ledningskontor: styrande, stödjande och samordnande', parts: [
    'Avdelningen för ekonomi och styrning', 'Hälso- och sjukvårdsavdelningen', 'HR-avdelningen', 'Kommunikationsavdelningen',
    'Avdelningen för regional utveckling', 'Digitaliseringsavdelningen', 'Forsknings- och innovationsavdelningen',
    'Regiondirektörens stab: Juridiska enheten', 'Regiondirektörens stab: Säkerhet och beredskap', 'Regiondirektörens stab: Nämndkansli',
  ] },
];

/** Förtroendevalda och politiska sekreterare hör till den politiska organisationen, inte till en förvaltning. */
export const POLITIK: Forvaltning = {
  id: 'politik', name: 'Politiska organisationen', area: 'Förtroendevalda och politiskt stöd',
  parts: ['Regionfullmäktige', 'Regionstyrelsen', 'Sjukhusstyrelsen', 'Vårdstyrelsen', 'Fastighets- och servicenämnden', 'Regionala utvecklingsnämnden'],
};

export const ALLA_ORGANISATIONER: Forvaltning[] = [...FORVALTNINGAR, POLITIK];

export function forvaltning(id?: string): Forvaltning | undefined {
  return ALLA_ORGANISATIONER.find((f) => f.id === id);
}

export type Niva = 'medarbetare' | 'enhetschef' | 'avdelningschef' | 'verksamhetschef' | 'direktor' | 'politiker' | 'politiskt_stod';

export const NIVAER: { id: Niva; label: string; help: string }[] = [
  { id: 'medarbetare', label: 'Medarbetare', help: 'Du arbetar i verksamheten eller i en stödfunktion.' },
  { id: 'enhetschef', label: 'Enhetschef', help: 'Du leder en enhet, till exempel en mottagning eller en vårdcentral.' },
  { id: 'avdelningschef', label: 'Avdelningschef', help: 'Du leder en avdelning, i vården eller på regionkontoret.' },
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
