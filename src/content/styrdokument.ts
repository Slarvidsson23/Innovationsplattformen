// Region Uppsalas styrdokument som tjänsten bygger på, och hur verktyget följer dem.
// Källor: regionens kunskapsunderlag om beslutsarkitekturen och dokumentregistret (2026),
// samt Innovationsstrategi för hälso- och sjukvården och tandvården (regionuppsala.se).
// Bara innovationsstrategin är genomläst här. För övriga dokument anges titel, beslut och diarienummer,
// och kopplingen till verktyget beskrivs som en tolkning som bör stämmas av med dokumentansvarig.

export type DocKind = 'Reglemente' | 'Plan' | 'Policy' | 'Strategi' | 'Program';

export interface Styrdokument {
  id: string;
  title: string;
  kind: DocKind;
  decidedBy: string;
  year: number;
  dnr?: string;
  url?: string;
  /** Teman för filtrering och färgtaggar. */
  areas: ('innovation' | 'process' | 'kvalitet' | 'digitalisering' | 'forskning' | 'styrning' | 'regional')[];
  /** Vad dokumentet säger som berör tjänsten. Bara för dokument som är genomlästa. */
  says?: string[];
  /** Hur verktyget stödjer det, med länk till platsen i verktyget. */
  inTool: { text: string; to: string }[];
  read: boolean;
}

export const STYRDOKUMENT: Styrdokument[] = [
  {
    id: 'innovationsstrategi', title: 'Innovationsstrategi för hälso- och sjukvården och tandvården', kind: 'Strategi', decidedBy: 'Regionstyrelsen', year: 2023, dnr: 'RS2023-00139',
    url: 'https://regionuppsala.se/contentassets/c81194f0f43441a7b8cb359dc3cca883/innovationsstrategi-for-halso--och-sjukvarden-och-tandvarden-inom-region-uppsala-tga.pdf',
    areas: ['innovation', 'process', 'kvalitet'], read: true,
    says: [
      'Innovation ska vara behovsdriven, och stödet anpassas efter verksamheternas behov.',
      'Hela kedjan från idé till genomförd förändring ska säkras, och förändringsledning ska komplettera projektledning.',
      'Korta förbättringscykler och trygga testmiljöer, utan avkall på patientsäkerhet och evidens.',
      'Insatser som inte ger resultat avvecklas, och lärdomarna tas med.',
      'Region Uppsala Innovation leder och samordnar och gör en årlig sammanställning med förvaltningarna.',
      'Viktiga behov som identifieras hanteras i regionplan- och budgetprocessen.',
    ],
    inTool: [
      { text: 'Behovsguiden börjar i behovet, inte i lösningen', to: '/guide' },
      { text: 'Processkartan visar hela kedjan och vem som äger varje steg', to: '/process' },
      { text: 'Små tester med förutsägelse och mätpunkter', to: '/metod/test' },
      { text: 'Beslutet avsluta är ett lika värdefullt utfall som att införa', to: '/process?steg=besluta' },
      { text: 'Hinder och ledningsunderlag till regionplan och budget', to: '/oversikt/paverkan' },
    ],
  },
  {
    id: 'reglemente', title: 'Reglemente för Region Uppsala', kind: 'Reglemente', decidedBy: 'Regionfullmäktige', year: 2025, dnr: 'RS2022-00303',
    areas: ['styrning'], read: false,
    inTool: [
      { text: 'Beslut om hinder hamnar på rätt nivå: förvaltning eller regionledning', to: '/oversikt/hinder' },
      { text: 'Förvaltningar och nämnder i profilerna följer regionens organisation', to: '/profil' },
    ],
  },
  {
    id: 'regionplan', title: 'Regionplan och budget 2027–2029', kind: 'Plan', decidedBy: 'Regionfullmäktige', year: 2026,
    areas: ['styrning'], read: false,
    inTool: [
      { text: 'Bedömningskriteriet Strategisk koppling pekar på regionens mål', to: '/process?steg=besked' },
      { text: 'Mål och mått visar hur tjänsten bidrar', to: '/matt' },
    ],
  },
  {
    id: 'digitalisering-ai', title: 'Policy för digitalisering och AI', kind: 'Policy', decidedBy: 'Regionfullmäktige', year: 2025, dnr: 'RS2025-00130',
    areas: ['digitalisering'], read: false,
    inTool: [
      { text: 'AI-förslag i guiden är tydligt märkta och personen avgör alltid', to: '/om#ai' },
      { text: 'Digitalisering och AI finns i stödkatalogen', to: '/stod' },
    ],
  },
  {
    id: 'digitaliseringsstrategi', title: 'Strategi för digitalisering', kind: 'Strategi', decidedBy: 'Regionfullmäktige', year: 2022, dnr: 'RS2022-00121',
    areas: ['digitalisering'], read: false,
    inTool: [{ text: 'Frågor om befintliga system går till IT-centrum innan nytt utvecklas', to: '/stod' }],
  },
  {
    id: 'alf', title: 'Strategi för klinisk forskning, utveckling och innovation samt utbildning 2025–2028 – ALF Region Uppsala', kind: 'Strategi', decidedBy: 'Regionfullmäktige', year: 2025, dnr: 'RS2025-00074',
    url: 'https://regionuppsala.se/contentassets/146132dcc7e24c9fa4e8b9806edbf4ff/gemensam-strategi-alf-region-uppsala-tga.pdf',
    areas: ['forskning', 'innovation'], read: false,
    inTool: [{ text: 'Forskningsstöd i katalogen avgör om arbetet är forskning eller utveckling', to: '/stod' }],
  },
  {
    id: 'kvalitetspolicy', title: 'Kvalitetspolicy och kvalitetsstrategi för en värdeskapande hälso- och sjukvård', kind: 'Policy', decidedBy: 'Regionfullmäktige och regionstyrelsen', year: 2020, dnr: 'LS2018-0658',
    areas: ['kvalitet', 'process'], read: false,
    inTool: [
      { text: 'Kvalitet och patientsäkerhet i vårdförvaltningarna finns i stödkatalogen', to: '/stod' },
      { text: 'Kördiagram och återblick i varje test', to: '/metod/styrdiagram' },
    ],
  },
  {
    id: 'intern-kontroll', title: 'Reglemente för intern kontroll inom Region Uppsala och dess helägda bolag', kind: 'Reglemente', decidedBy: 'Regionfullmäktige', year: 2023, dnr: 'RS2023-00144',
    areas: ['styrning', 'process'], read: false,
    inTool: [{ text: 'Alla åtgärder loggas, och varje steg har en namngiven ägare', to: '/process' }],
  },
  {
    id: 'rus', title: 'Regional utvecklingsstrategi och Agenda 2030-strategi för Uppsala län 2026–2029', kind: 'Strategi', decidedBy: 'Regionfullmäktige', year: 2026,
    areas: ['regional', 'innovation'], read: false,
    inTool: [{ text: 'Behov från Trafik och samhälle och Kultur och bildning hanteras på samma sätt som vårdens', to: '/behov' }],
  },
];

export const AREA_LABEL: Record<Styrdokument['areas'][number], string> = {
  innovation: 'Innovation', process: 'Process och förbättring', kvalitet: 'Kvalitet', digitalisering: 'Digitalisering och AI',
  forskning: 'Forskning', styrning: 'Styrning och kontroll', regional: 'Regional utveckling',
};
