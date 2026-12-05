// Rollerna man kan prova i demonstrationen: en person per roll, enhet och kompetens.
// Övriga personer finns kvar i exemplen som kollegor, ägare och mottagare, men går inte att välja.
// Då blir det lätt att förstå att olika roller ser olika saker.

export interface DemoRole { personId: string; role: string; sees: string }

export const DEMO_ROLES: { group: string; roles: DemoRole[] }[] = [
  { group: 'Verksamheten', roles: [
    { personId: 'lina', role: 'Medarbetare', sees: 'Sina egna behov, besked och åtaganden.' },
    { personId: 'jonas', role: 'Lokal arbetsledare', sees: 'Behov hen leder lokalt, tester och åtaganden.' },
    { personId: 'sara', role: 'Verksamhetschef', sees: 'Beslut och vägval i behov hen äger, och läget i teamet.' },
  ] },
  { group: 'Innovationsenheten', roles: [
    { personId: 'erik', role: 'Innovationsrådgivare i mottagningen', sees: 'Inflödet, besked, överlämningar och kapacitet.' },
    { personId: 'nora', role: 'Innovationsledare och administratör', sees: 'Samma som mottagningen, och roller, logg och gallring.' },
  ] },
  { group: 'Stödfunktionerna', roles: [
    { personId: 'anna', role: 'IT-centrum', sees: 'Bara de frågor som lämnats över till hen.' },
    { personId: 'eva', role: 'Juridiska enheten', sees: 'Bara de frågor som lämnats över till hen.' },
    { personId: 'maria', role: 'Dataskyddsombud', sees: 'Bara de frågor som lämnats över till hen.' },
    { personId: 'goran', role: 'Informationssäkerhet', sees: 'Bara de frågor som lämnats över till hen.' },
    { personId: 'oskar', role: 'Inköp och upphandling', sees: 'Bara de frågor som lämnats över till hen.' },
    { personId: 'ali', role: 'Ekonomi och controlling', sees: 'Bara de frågor som lämnats över till hen.' },
    { personId: 'tove', role: 'HR', sees: 'Bara de frågor som lämnats över till hen.' },
    { personId: 'linnea', role: 'Kommunikation', sees: 'Bara de frågor som lämnats över till hen.' },
    { personId: 'mikael', role: 'Digitalisering och AI', sees: 'Bara de frågor som lämnats över till hen.' },
    { personId: 'hanna', role: 'Forskningsstöd', sees: 'Bara de frågor som lämnats över till hen.' },
    { personId: 'karin', role: 'Kvalitet och patientsäkerhet', sees: 'Bara de frågor som lämnats över till hen.' },
    { personId: 'peter', role: 'Verksamhetsutvecklare i förvaltningen', sees: 'Frågor till hen och signaler från omvärlden.' },
    { personId: 'elin', role: 'Registrator och arkiv', sees: 'Diariet och utlämnande av allmänna handlingar.' },
  ] },
  { group: 'Ledningen', roles: [
    { personId: 'malin', role: 'Förvaltningsdirektör', sees: 'Hinder hen beslutar om, mål och mått, och vad verksamheterna lärt sig.' },
    { personId: 'bengt', role: 'Politiker', sees: 'Sammanställningar utan personer, och hinder på regionnivå.' },
  ] },
];

export const DEMO_ROLE_IDS = DEMO_ROLES.flatMap((g) => g.roles.map((r) => r.personId));
export const demoRoleOf = (id?: string) => DEMO_ROLES.flatMap((g) => g.roles).find((r) => r.personId === id);
