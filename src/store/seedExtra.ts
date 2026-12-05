// Fler påhittade behov så att översikter, signaler och mätning har något att visa.
// Alla personer och behov är påhittade. Inga patient- eller personuppgifter.
import { convertEmail, emailReply } from '../domain/emailIntake';
import { formatDate } from '../domain/util';
import type { Need, Person, TestPoint } from '../domain/types';

export const extraPeople: Person[] = [];

type D = (n: number) => string;

/** Ett värde per vecka, där sista värdet ligger `endDaysAgo` dagar bakåt (negativt = i det förflutna). */
const weekly = (d: D, values: number[], endOffset: number): TestPoint[] =>
  values.map((value, i) => ({ at: d(endOffset - 7 * (values.length - 1 - i)), value }));

const base = (over: Partial<Need> & Pick<Need, 'id' | 'title' | 'status' | 'authorId' | 'unit' | 'theme'>): Need => ({
  createdAt: '', answers: {}, formulations: [], participants: [], sharedWith: [], commitments: [], handovers: [], decisions: [], milestones: [],
  ...over,
});

export function extraNeeds(d: D, iso: D): Need[] {
  return [
    base({
      id: 'behov-kallelser', title: 'Patienter missar återbesök efter kallelse', status: 'pagar', authorId: 'david',
      unit: 'Akademiska sjukhuset', theme: 'Tillgänglighet', createdAt: d(-70), submittedAt: d(-69),
      answers: {
        vem: { text: 'Patienter som kallas till återbesök på hjärtmottagningen.', unknown: false },
        idag: { text: 'Kallelsen kommer, men många vet inte hur de bokar om tiden och uteblir i stället.', unknown: false },
        sett: { text: 'Var femte återbesök uteblir under två mätveckor.', unknown: false },
        provat: { text: 'En påminnelse per sms. Den hjälpte lite.', unknown: false },
        battre: { text: 'Färre uteblivna besök och fler ombokade tider.', unknown: false },
        hjalp: { text: 'Hur vi testar en tydligare kallelse.', unknown: false },
      },
      formulations: [
        { text: 'Patienter glömmer sina tider.', at: iso(-70), by: 'david' },
        { text: 'Patienter vet att de har en tid men inte hur de bokar om den.', at: iso(-40), by: 'david', reason: 'Fem samtal med patienter som uteblivit.' },
      ],
      participants: [{ personId: 'helena', role: 'helhetsagare' }, { personId: 'david', role: 'lokal' }, { personId: 'erik', role: 'samordnare' }, { personId: 'karin', role: 'bidrag' }],
      besked: { type: 'coachning', reason: 'Tydligt problem med mätbar effekt och en avdelning som vill lära sig testa själv.', nextStep: 'Förstå varför patienter uteblir och testa en ny kallelse.', givenBy: 'erik', at: d(-64) },
      commitments: [
        { id: 'k-1', what: 'Samtal med fem patienter som uteblivit', ownerId: 'david', status: 'klart', due: d(-45) },
        { id: 'k-2', what: 'Testa ny kallelse med tydlig ombokning under fyra veckor', ownerId: 'david', status: 'pagar', due: d(10) },
        { id: 'k-3', what: 'Följa uteblivna besök vecka för vecka', ownerId: 'karin', status: 'pagar', due: d(24) },
      ],
      handovers: [{
        id: 'ov-kval', fromId: 'erik', toId: 'karin', status: 'klar', due: d(-50), confirmedDue: d(-52),
        question: 'Hur följer vi uteblivna besök över tid utan extra registrering?', wantedAnswer: 'Ett enkelt sätt att mäta varje vecka.',
        answer: 'Ta ut uteblivna besök per vecka ur tidboken och visa dem i ett styrdiagram.',
        supplements: [], history: [{ at: iso(-58), by: 'erik', action: 'skickad' }, { at: iso(-57), by: 'karin', action: 'bekrafta' }, { at: iso(-53), by: 'karin', action: 'besvara' }],
      }],
      decisions: [{
        id: 'kd-1', at: iso(-40), by: 'david', decision: 'Vi testar kallelsen, inte fler påminnelser.',
        believed: 'Att patienter glömde tiden.', saw: 'De mindes tiden men visste inte hur de bokar om den.',
        changed: 'Problemet gäller ombokning, inte minne.', next: 'Testa en kallelse där ombokningen står först.',
      }],
      assignment: {
        goal: 'Minska uteblivna återbesök och lära avdelningen att testa själv.', localLeadId: 'david',
        capabilities: ['Avdelningen planerar och tolkar ett test', 'Avdelningen följer data över tid'], alreadyCan: 'Avdelningen följer upp väntetider.',
        endDate: d(40), timeFromBusiness: 'David 3 timmar i veckan', timeFromSupport: 'Erik 2 timmar i veckan', closure: 'pagar', observations: [],
        proofWork: 'Avdelningen planerar och tolkar test 2 utan stöd.',
        backupId: 'nora',
        capabilityStatus: {
          'Avdelningen planerar och tolkar ett test': { state: 'med_stod', evidence: 'David skrev förutsägelsen själv. Erik hjälpte till med måttet.', at: iso(-28), by: 'david' },
        },
      },
      tests: [{
        id: 'test-kallelse', change: 'Ny kallelse där ombokningen står först, med direktnummer',
        prediction: 'Vi tror att uteblivna återbesök minskar från ungefär 20 till 12 per vecka inom fyra veckor.',
        measure: 'Uteblivna återbesök per vecka', confidenceBefore: 55, ownerId: 'david', createdBy: 'david', createdAt: iso(-30),
        plannedEnd: d(-1), startedAt: iso(-28), status: 'pagar',
        baseline: weekly(d, [21, 18, 22, 19, 20, 23, 19, 21], -35),
        points: weekly(d, [17, 15, 14, 13], -7),
      }],
      milestones: [{ at: iso(-45), text: 'Första intervjun gjord' }, { at: iso(-30), text: 'Verksamheten tar över nästa moment' }],
    }),
    base({
      id: 'behov-kundservice', title: 'Kundservice får samma frågor vid inställda avgångar', status: 'besked', authorId: 'lars',
      unit: 'Trafik och samhälle', theme: 'Frigöra tid', createdAt: d(-20), submittedAt: d(-19),
      answers: {
        vem: { text: 'Resenärer som ringer kundservice när en avgång ställs in.', unknown: false },
        idag: { text: 'Samtalen ökar kraftigt vid varje störning, och resenärer frågar vilket byte som fungerar.', unknown: false },
        sett: { text: 'Tre gånger fler samtal under störningar.', unknown: false },
        provat: { text: '', unknown: true },
        battre: { text: 'Färre samtal om byten vid störning.', unknown: false },
        hjalp: { text: 'Vet inte vem vi ska prata med.', unknown: false },
      },
      formulations: [{ text: 'Kundservice får samma frågor vid inställda avgångar', at: iso(-20), by: 'lars' }],
      participants: [{ personId: 'lars', role: 'helhetsagare' }, { personId: 'erik', role: 'samordnare' }],
      besked: { type: 'vagvisning', reason: 'Samma problem som arbetet med byten vid störning. Bäst att ni pratar med varandra först.', nextStep: 'Erik bokar ett samtal med Sara Lind och Jonas Ahl.', givenBy: 'erik', at: d(-15), nextStepOwnerId: 'erik' },
      commitments: [{ id: 'ks-1', what: 'Boka ett samtal mellan kundservice och arbetet om byten vid störning', ownerId: 'erik', status: 'bekraftat', due: d(5) }],
    }),
    // Ett behov som kom in med e-post i morse. Mottagningen har inte granskat tolkningen ännu.
    (() => {
      const subject = 'Anhöriga vet inte när patienten kan hämtas';
      const body = 'Hej!\n\nPå hjärtavdelningen ringer anhöriga flera gånger om dagen och frågar när patienten skrivs ut. Vi får ungefär 20 sådana samtal per dag. Sjuksköterskorna avbryts mitt i arbetet. Vi har provat att säga en ungefärlig tid vid morgonens samtal men den ändras ofta. Vi skulle vilja att anhöriga vet när de kan komma utan att behöva ringa. Vi behöver hjälp att komma fram till vad vi kan testa.\n\nMed vänlig hälsning\nHelena';
      const c = convertEmail(subject, body);
      return base({
        id: 'behov-epost', title: c.title, status: 'inskickat', authorId: 'helena', unit: 'Akademiska sjukhuset', theme: 'Frigöra tid', createdAt: iso(0), submittedAt: iso(0),
        answers: c.answers, formulations: [{ text: c.title, at: iso(0), by: 'helena' }], participants: [{ personId: 'helena', role: 'helhetsagare' }],
        viaEmail: { from: 'helena.vik@regionuppsala.se', receivedAt: iso(0), subject, body, convertedBy: 'regler', reply: emailReply({ title: c.title, due: formatDate(d(7), true), answers: c.answers, siteUrl: 'https://slarvidsson23.github.io/Innovationsplattformen/', hasAccount: true }) },
      });
    })(),
    // Linas tidigare behov: ett kort besked för tre veckor sedan. Nu kan hon avsluta, följa upp eller väcka det igen.
    base({
      id: 'behov-ingang', title: 'Besökare hittar inte ingången vid kvällsevenemang', status: 'besked', authorId: 'lina',
      unit: 'Kultur och bildning', theme: 'Tillgänglighet', createdAt: d(-30), submittedAt: d(-29),
      answers: {
        vem: { text: 'Besökare som kommer till kvällsevenemang på Wiks slott för första gången.', unknown: false },
        idag: { text: 'De går till huvudentrén, som är stängd på kvällen, och kommer för sent.', unknown: false },
        sett: { text: 'Fem besökare förra veckan, och flera samtal till receptionen.', unknown: false },
        provat: { text: 'En lapp på huvudentrén.', unknown: false },
        battre: { text: 'Att alla hittar rätt ingång utan att ringa.', unknown: false },
        hjalp: { text: '', unknown: true },
      },
      formulations: [{ text: 'Besökare hittar inte ingången vid kvällsevenemang', at: iso(-30), by: 'lina' }],
      participants: [{ personId: 'erik', role: 'samordnare' }],
      besked: { type: 'vagledning', reason: 'Ett avgränsat problem som ni kan pröva själva. Vi ger vägledning om hur ni testar en enkel skyltning och mäter.', nextStep: 'Pröva skyltning vid två evenemang och räkna hur många som ringer.', givenBy: 'erik', at: d(-21) },
    }),
    base({
      id: 'behov-ombokning', title: 'Invånare kan inte boka om sin tid digitalt', status: 'inskickat', authorId: 'fatima',
      unit: 'Nära vård och hälsa', theme: 'Tillgänglighet', createdAt: d(-4), submittedAt: d(-3),
      answers: {
        vem: { text: 'Invånare som vill boka om en tid på vårdcentralen.', unknown: false },
        idag: { text: 'Den som fått en kallelse och inte kan komma måste ringa för att boka om. Telefonen är upptagen på morgonen, så många uteblir.', unknown: false },
        sett: { text: '', unknown: true },
        provat: { text: '', unknown: true },
        battre: { text: 'Fler bokar om i stället för att utebli.', unknown: false },
        hjalp: { text: 'Om det går att boka om digitalt i befintliga system.', unknown: false },
      },
      formulations: [{ text: 'Invånare kan inte boka om sin tid digitalt', at: iso(-4), by: 'fatima' }],
      participants: [{ personId: 'fatima', role: 'helhetsagare' }],
      assessments: [{
        id: 'bed-1', by: 'nora', at: iso(-2), proposal: 'vagvisning',
        criteria: {
          strategi: { verdict: 'starkt', note: 'Tillgänglighet är ett av förvaltningens mål.' },
          nytta: { verdict: 'starkt', note: 'De som har svårast att komma fram på telefon gynnas mest.' },
          osakerhet: { verdict: 'svagt', note: 'Vi vet redan att tidboken saknar funktionen. Det är ett systemhinder, inte en okänd fråga.' },
          agarskap: { verdict: 'klarlaggas', note: 'Fatima äger frågan men har ingen arbetsledare utsedd.' },
          larande: { verdict: 'starkt', note: 'Liknar hjärtmottagningens behov och ett avslutat fall om telefonköer.' },
          insats: { verdict: 'klarlaggas', note: 'Coachning hjälper lite om hindret ligger i systemet.' },
        },
        known: 'Invånare måste ringa för att boka om. Telefonen är upptagen på morgonen.', uncertain: 'Hur många uteblir för att de inte kom fram.',
        nextDecision: 'Vägvisning till IT-centrum och koppling till hindret om tidboken, eller kort utforskning först?', capability: 'Att räkna samtal per ärende, som i fallet om telefonköer.',
      }],
    }),
    base({
      id: 'behov-unga', title: 'Unga hittar inte Wiks slotts aktiviteter', status: 'pagar', authorId: 'lina',
      unit: 'Kultur och bildning', theme: 'Delaktighet', createdAt: d(-35), submittedAt: d(-34),
      answers: {
        vem: { text: 'Unga mellan 15 och 20 år.', unknown: false },
        idag: { text: 'Aktiviteterna finns i en kalender på webben som unga sällan besöker.', unknown: false },
        sett: { text: 'Få unga deltagare trots fria aktiviteter.', unknown: false },
        provat: { text: 'Affischer på skolor.', unknown: false },
        battre: { text: '', unknown: true },
        hjalp: { text: 'Hur vi tar reda på var unga faktiskt hittar aktiviteter.', unknown: false },
      },
      formulations: [{ text: 'Unga hittar inte Wiks slotts aktiviteter', at: iso(-35), by: 'lina' }],
      participants: [{ personId: 'omar', role: 'helhetsagare' }, { personId: 'lina', role: 'lokal' }, { personId: 'erik', role: 'samordnare' }],
      besked: { type: 'utforskning', reason: 'Vi vet för lite om var unga hittar aktiviteter.', nextStep: 'Prata med tio unga och se vad webbplatsen kan visa.', givenBy: 'erik', at: d(-30) },
      commitments: [
        { id: 'u-1', what: 'Prata med tio unga om hur de hittar aktiviteter', ownerId: 'lina', status: 'pagar', due: d(-2) },
        { id: 'u-2', what: 'Sammanställa samtalen till Omar', status: 'foreslaget', due: d(12) },
      ],
      handovers: [{
        id: 'ov-webb', fromId: 'erik', toId: 'per', status: 'skickad', due: d(-3),
        question: 'Kan evenemangskalendern visa aktiviteter för unga separat?', wantedAnswer: 'Om det går med befintliga inställningar.',
        supplements: [], history: [{ at: iso(-17), by: 'erik', action: 'skickad' }],
      }],
    }),
    base({
      id: 'behov-anslag', title: 'Personalen missar information på anslagstavlan', status: 'pausad', authorId: 'omar',
      unit: 'Kultur och bildning', theme: 'Arbetsmiljö', createdAt: d(-90), submittedAt: d(-89),
      answers: { vem: { text: 'Personal på Wiks slott.', unknown: false }, idag: { text: 'Viktig information sätts upp på papper och missas.', unknown: false } },
      formulations: [{ text: 'Personalen missar information på anslagstavlan', at: iso(-90), by: 'omar' }],
      participants: [{ personId: 'omar', role: 'helhetsagare' }, { personId: 'erik', role: 'samordnare' }],
      besked: { type: 'paus', reason: 'Regionens nya intranät införs i vår. Det kan lösa frågan.', nextStep: 'Pröva igen när intranätet är infört.', givenBy: 'erik', at: d(-85) },
      pause: { condition: 'När det nya intranätet är infört', ownerId: 'omar', until: d(60) },
    }),
    base({
      id: 'behov-telefon', title: 'Långa telefonköer på morgonen', status: 'avslutad', authorId: 'fatima',
      unit: 'Nära vård och hälsa', theme: 'Tillgänglighet', createdAt: d(-200), submittedAt: d(-199),
      answers: { vem: { text: 'Invånare som ringer vårdcentralen.', unknown: false }, idag: { text: 'Alla ringer klockan åtta och kön blir lång.', unknown: false } },
      formulations: [
        { text: 'Vi behöver fler som svarar i telefon.', at: iso(-200), by: 'fatima' },
        { text: 'Många samtal gäller ombokning och provsvar som kan lösas på annat sätt.', at: iso(-160), by: 'fatima', reason: 'Två veckors samtalsräkning.' },
      ],
      participants: [{ personId: 'fatima', role: 'helhetsagare' }, { personId: 'erik', role: 'samordnare' }],
      besked: { type: 'coachning', reason: 'Stort problem och en enhet som ville lära sig testa.', nextStep: 'Räkna samtalen per ärende.', givenBy: 'erik', at: d(-190) },
      commitments: [{ id: 't-1', what: 'Räkna samtal per ärende i två veckor', ownerId: 'fatima', status: 'klart', due: d(-170) }],
      decisions: [{
        id: 'td-1', at: iso(-160), by: 'fatima', decision: 'Vi testar återuppringning för provsvar.',
        believed: 'Att vi hade för få som svarade.', saw: 'En tredjedel av samtalen gällde provsvar.', changed: 'Vi kan flytta provsvaren i stället för att förstärka telefonen.', next: 'Fyra veckors test.',
      }],
      assignment: {
        goal: 'Kortare telefonkö på morgonen.', localLeadId: 'fatima', capabilities: ['Enheten räknar och tolkar själv'], alreadyCan: '',
        endDate: d(-100), timeFromBusiness: '', timeFromSupport: '', closure: 'avslutat', closureProposedBy: 'erik', closureConfirmedBy: 'fatima',
        nextTimeAnswer: 'Räkna vad samtalen faktiskt gäller innan ni förstärker bemanningen. Det tog två veckor och ändrade hela frågan.',
        closureAnswers: { selfLead: 'Vi räknar samtal per ärende varje kvartal och testar själva.', nextStepBy: 'fatima', returnWhen: 'Om provsvaren åter blir mer än en tredjedel av samtalen.' },
        observations: ['Enheten genomförde ett andra test med ombokning helt själv.'],
      },
      milestones: [{ at: iso(-165), text: 'Första intervjun gjord' }, { at: iso(-120), text: 'Verksamheten har lett ett eget test', observation: 'Enheten genomförde ett andra test med ombokning helt själv.' }],
      caseInfo: { origin: 'demo', evidence: { baseline: 'Cirka 40 samtal per förmiddag om provsvar, mätt i två veckor.', period: 'Fyra veckor i september', result: 'Samtalen om provsvar minskade till cirka 15 per förmiddag.', decision: 'Uppringning på eftermiddagen blir ordinarie arbetssätt.', outcome: 'infort', followUpBy: 'fatima', followUpAt: d(60) }, behaviourChange: 'Personalen ringer upp om provsvar på eftermiddagen i stället för att svara på morgonen.', followUp: 'Samtal per ärende räknas två veckor varje kvartal.', investigate: 'Vad era samtal faktiskt gäller. Fördelningen kan se helt annorlunda ut hos er.' },
    }),
    base({
      id: 'behov-skift', title: 'Information tappas vid skiftbyte', status: 'avslutad', authorId: 'helena',
      unit: 'Akademiska sjukhuset', theme: 'Patientsäkerhet', createdAt: d(-150), submittedAt: d(-149),
      answers: { vem: { text: 'Sjuksköterskor vid skiftbyte.', unknown: false }, idag: { text: 'Muntlig rapport gör att detaljer tappas.', unknown: false } },
      formulations: [
        { text: 'Rapporten tar för lång tid.', at: iso(-150), by: 'helena' },
        { text: 'Det som tappas är det som inte har en fast plats i rapporten.', at: iso(-120), by: 'david', reason: 'Observation av tio rapporter.' },
      ],
      participants: [{ personId: 'helena', role: 'helhetsagare' }, { personId: 'david', role: 'lokal' }, { personId: 'erik', role: 'samordnare' }],
      besked: { type: 'coachning', reason: 'Viktigt för patientsäkerheten och avdelningen hade tid.', nextStep: 'Observera rapporterna.', givenBy: 'erik', at: d(-145) },
      decisions: [{
        id: 'sd-1', at: iso(-120), by: 'david', decision: 'Vi testar en fast struktur för rapporten.',
        believed: 'Att rapporten var för lång.', saw: 'Längden var inte problemet. Det som saknade fast plats tappades.', changed: 'Struktur i stället för kortare rapport.', next: 'Test i två veckor.',
      }],
      assignment: {
        goal: 'Färre tappade uppgifter vid skiftbyte.', localLeadId: 'david', capabilities: ['Avdelningen observerar och testar själv'], alreadyCan: '',
        endDate: d(-60), timeFromBusiness: '', timeFromSupport: '', closure: 'avslutat', closureProposedBy: 'erik', closureConfirmedBy: 'helena',
        nextTimeAnswer: 'Observera innan ni bestämmer vad problemet är. Vår första formulering var fel.', observations: ['Avdelningen justerade strukturen själv efter testet.'],
        certificateAt: iso(-60),
        closureAnswers: { selfLead: 'Vi observerar rapporterna två gånger per termin och justerar strukturen själva.', nextStepBy: 'david', returnWhen: 'Om avvikelser efter skiftbyte ökar igen.' },
        capabilityStatus: { 'Avdelningen observerar och testar själv': { state: 'sjalva', evidence: 'Avdelningen gjorde en andra observation och justerade strukturen utan stöd.', at: iso(-62), by: 'david', ledBy: 'david', nextBy: 'david' } },
      },
      tests: [{
        id: 'test-skift', change: 'Fast struktur för rapporten vid skiftbyte', prediction: 'Vi tror att tappade uppgifter halveras, från ungefär åtta till fyra per vecka.',
        measure: 'Uppgifter som fick efterfrågas efter rapporten, per vecka', confidenceBefore: 40, ownerId: 'david', createdBy: 'david', createdAt: iso(-118),
        plannedEnd: iso(-90).slice(0, 10), startedAt: iso(-116), status: 'beslutat',
        baseline: weekly(d, [8, 9, 7, 8, 10, 8], -118), points: weekly(d, [5, 4, 4, 3, 4, 3, 4], -90),
        result: 'Färre uppgifter fick efterfrågas varje vecka. Rapporten blev inte kortare, men det som tappades fick en fast plats.',
        predictionHeld: 'ja', confidenceAfter: 80, decision: 'fortsatt', decisionText: 'Strukturen blir arbetssätt på avdelningen.', decidedBy: 'helena', decidedAt: iso(-88),
      }],
      milestones: [{ at: iso(-90), text: 'Verksamheten har lett ett eget test', observation: 'Avdelningen justerade strukturen själv efter testet.' }],
      caseInfo: { origin: 'demo', evidence: { baseline: 'Sju uppgifter per vecka behövde efterfrågas efter skiftbyte.', period: 'Sex veckor', result: 'Två uppgifter per vecka behövde efterfrågas.', decision: 'Strukturen används på hela avdelningen.', outcome: 'infort', followUpBy: 'helena', followUpAt: d(45) }, behaviourChange: 'Sjuksköterskorna följer en fast struktur vid varje skiftbyte, med en plats för det som brukade tappas.', followUp: 'Uppgifter som fick efterfrågas efter rapporten räknas en vecka per månad.', investigate: 'Vad som tappas hos er. Observera några rapporter innan ni väljer struktur.' },
    }),
    base({
      id: 'behov-introduktion', title: 'Nyanställda saknar behörigheter första veckan', status: 'avslutad', authorId: 'tove',
      unit: 'Ledningskontoret', theme: 'Frigöra tid', createdAt: d(-160), submittedAt: d(-159),
      answers: { vem: { text: 'Nyanställda och deras chefer.', unknown: false }, idag: { text: 'Det tar ungefär en vecka innan alla behörigheter fungerar. Chefer ringer IT flera gånger.', unknown: false } },
      formulations: [
        { text: 'IT är för långsamt med behörigheter.', at: iso(-160), by: 'tove' },
        { text: 'Beställningarna görs i fel ordning, så varje steg väntar på det förra.', at: iso(-135), by: 'tove', reason: 'Vi följde fem beställningar från anställningsbeslut till första inloggning.' },
      ],
      participants: [{ personId: 'ingrid', role: 'helhetsagare' }, { personId: 'tove', role: 'lokal' }, { personId: 'nora', role: 'samordnare' }],
      besked: { type: 'coachning', reason: 'Berör alla förvaltningar och HR ville kunna förbättra själva.', nextStep: 'Följ några beställningar hela vägen.', givenBy: 'nora', at: d(-152) },
      commitments: [{ id: 'in-1', what: 'Följ fem beställningar från anställningsbeslut till första inloggning', ownerId: 'tove', status: 'klart', due: d(-138) }],
      tests: [{
        id: 'test-intro', change: 'En checklista där chefen beställer allt samma dag, i rätt ordning',
        prediction: 'Vi tror att dagar till full behörighet går från ungefär sex till tre.', measure: 'Dagar från första arbetsdag till full behörighet, per nyanställd',
        confidenceBefore: 45, ownerId: 'tove', createdBy: 'tove', createdAt: iso(-130), plannedEnd: iso(-95).slice(0, 10), startedAt: iso(-128), status: 'beslutat',
        baseline: weekly(d, [6, 7, 5, 8, 6, 7], -130), points: weekly(d, [3, 2, 3, 2, 2, 3], -95),
        result: 'Full behörighet tog två till tre dagar under hela testet. Det som återstod var fysiska kort, som beställs av en annan funktion.',
        predictionHeld: 'ja', confidenceAfter: 85, decision: 'fortsatt', decisionText: 'Checklistan blir standard för alla chefer på ledningskontoret.', decidedBy: 'ingrid', decidedAt: iso(-93),
      }],
      decisions: [{
        id: 'ind-1', at: iso(-92), by: 'tove', kind: 'aterblick', testId: 'test-intro', decision: 'Checklistan blir standard',
        believed: 'Att IT var för långsamt.', saw: 'IT var snabbt när beställningen kom. Det som tog tid var att stegen beställdes i fel ordning.',
        otherExplanations: 'Färre anställningar under sommaren kan ha gjort det lättare. Vi jämförde med samma period året innan.', canChange: 'Om dagarna går över fyra i en månad.',
        whoNeedsToKnow: 'Alla chefer, och HR i de andra förvaltningarna.', changed: 'Beställningen görs i en följd av chefen, inte i flera omgångar.', next: 'Fråga de andra förvaltningarna om de vill pröva.',
        doubleLoop: 'ompröva', doubleLoopText: 'Antagandet att problemet låg hos IT. Det låg i hur beställningen var uppdelad.',
      }],
      assignment: {
        goal: 'Nyanställda har det de behöver första dagen, och HR kan förbättra själva.', localLeadId: 'tove',
        capabilities: ['HR följer ett flöde hela vägen innan man väljer lösning'], alreadyCan: 'HR mäter tid till anställning.',
        endDate: d(-88), timeFromBusiness: 'Tove 3 timmar i veckan', timeFromSupport: 'Nora 2 timmar i veckan',
        closure: 'avslutat', closureProposedBy: 'nora', closureConfirmedBy: 'ingrid', certificateAt: iso(-88),
        nextTimeAnswer: 'Följ en beställning hela vägen innan ni bestämmer vem som är långsam. Felet satt i ordningen, inte hos någon funktion.',
        observations: ['Tove följde flödet för fysiska kort själv efter testet.'],
        capabilityStatus: { 'HR följer ett flöde hela vägen innan man väljer lösning': { state: 'sjalva', evidence: 'Tove följde flödet för fysiska kort själv efter testet.', at: iso(-90), by: 'tove', ledBy: 'tove', nextBy: 'tove' } },
        closureAnswers: { selfLead: 'Vi följer ett flöde hela vägen själva innan vi ändrar något.', nextStepBy: 'tove', returnWhen: 'Om fler förvaltningar vill pröva checklistan.' },
      },
      milestones: [{ at: iso(-90), text: 'Verksamheten har lett ett eget test', observation: 'Tove följde flödet för fysiska kort själv efter testet.' }],
      caseInfo: { origin: 'demo', evidence: { baseline: 'I snitt nio dagar till full behörighet.', period: 'Tre månader, tolv nyanställda', result: 'I snitt två dagar till full behörighet.', decision: 'Checklistan blir standard för alla chefer på ledningskontoret.', outcome: 'infort', followUpBy: 'ingrid', followUpAt: d(30) }, behaviourChange: 'Chefen beställer allt samma dag med checklistan, i stället för att beställa när något saknas.', followUp: 'Dagar till full behörighet följs för varje nyanställd.', investigate: 'I vilken ordning era beställningar görs, och vem som väntar på vem.' },
    }),
    base({
      id: 'behov-bibliotek', title: 'Reserverade böcker hämtas inte ut', status: 'avslutad', authorId: 'sofia',
      unit: 'Kultur och bildning', theme: 'Tillgänglighet', createdAt: d(-180), submittedAt: d(-179),
      answers: {
        vem: { text: 'Låntagare som reserverat en bok på folkhögskolans bibliotek på Wik.', unknown: false },
        idag: { text: 'Var tredje reserverad bok hämtas aldrig ut och går tillbaka efter en vecka.', unknown: false },
        sett: { text: 'Andelen ej hämtade reservationer har legat runt 30 procent i ett år.', unknown: false },
      },
      formulations: [
        { text: 'Låntagare glömmer att hämta sina böcker.', at: iso(-180), by: 'sofia' },
        { text: 'Låntagare vet inte att boken har kommit, eftersom besked bara syns i appen.', at: iso(-150), by: 'sofia', reason: 'Samtal med tio låntagare vid disken.' },
      ],
      participants: [{ personId: 'omar', role: 'helhetsagare' }, { personId: 'sofia', role: 'lokal' }, { personId: 'erik', role: 'samordnare' }],
      besked: { type: 'coachning', reason: 'Tydligt mått och ett team som ville lära sig testa.', nextStep: 'Prata med låntagare och testa ett nytt besked.', givenBy: 'erik', at: d(-172) },
      commitments: [
        { id: 'bi-1', what: 'Prata med tio låntagare vid disken', ownerId: 'sofia', status: 'klart', due: d(-155) },
        { id: 'bi-i1', kind: 'infor', what: 'Vem äger nyttan, och vem bär kostnaden?', ownerId: 'omar', status: 'klart', due: d(-100), answer: 'Biblioteket får nyttan. Sms-kostnaden är liten och ryms i budgeten.' },
        { id: 'bi-i2', kind: 'infor', what: 'Vad vet vi om användning, effekt, kostnad och oönskade följder, och på vilken nivå gäller resultaten?', ownerId: 'omar', status: 'klart', due: d(-95), answer: 'Effekten syns på ett bibliotek under sju veckor. Inga klagomål. Resultatet gäller vårt bibliotek.' },
        { id: 'bi-i3', kind: 'infor', what: 'Vilken finansiering och förvaltning krävs efter införandet?', ownerId: 'omar', status: 'klart', due: d(-90), answer: 'Funktionen finns redan i bibliotekssystemet. Systemförvaltningen slår på den.' },
        { id: 'bi-i4', kind: 'infor', what: 'Vilka specialistbesked behövs, till exempel juridik, dataskydd, informationssäkerhet eller upphandling?', ownerId: 'erik', status: 'klart', due: d(-88), answer: 'Dataskyddsombudet: telefonnummer finns redan i låntagarregistret för det här ändamålet. Inget nytt behövs.' },
        { id: 'bi-i5', kind: 'infor', what: 'Vem fattar beslutet, och på vilken nivå?', ownerId: 'omar', status: 'klart', due: d(-85), answer: 'Enhetschefen, inom eget mandat.' },
      ],
      handovers: [{
        id: 'ov-bib', fromId: 'erik', toId: 'maria', status: 'klar', due: d(-92), confirmedDue: d(-94),
        question: 'Får biblioteket skicka sms om reservationer till låntagarens telefonnummer?', wantedAnswer: 'Råd om ändamålet täcks. Beslutet fattas av verksamheten.',
        answer: 'Ja, numret är insamlat för meddelanden om lån och reservationer.',
        supplements: [], history: [{ at: iso(-98), by: 'erik', action: 'skickad' }, { at: iso(-97), by: 'maria', action: 'bekrafta' }, { at: iso(-93), by: 'maria', action: 'besvara' }],
      }],
      tests: [{
        id: 'test-bib', change: 'Sms med hyllnummer när boken kommit, utöver beskedet i appen',
        prediction: 'Vi tror att andelen ej hämtade reservationer går från 30 till 15 procent på fyra veckor.',
        measure: 'Andel ej hämtade reservationer per vecka, procent', confidenceBefore: 50, ownerId: 'sofia', createdBy: 'sofia', createdAt: iso(-150),
        plannedEnd: iso(-105).slice(0, 10), startedAt: iso(-148), status: 'beslutat',
        baseline: weekly(d, [31, 28, 33, 30, 29, 32, 30, 31], -150), points: weekly(d, [22, 20, 19, 21, 18, 20, 19], -105),
        result: 'Andelen sjönk till ungefär 20 procent och höll sig där i sju veckor. Inte så lågt som vi trodde, men sju veckor i rad under mittlinjen.',
        predictionHeld: 'delvis', confidenceAfter: 75, decision: 'infor', decisionText: 'Effekten är tydlig och kostnaden liten. Vi vill göra det till ordinarie arbetssätt.', decidedBy: 'omar', decidedAt: iso(-103),
      }],
      decisions: [
        {
          id: 'bid-1', at: iso(-102), by: 'sofia', kind: 'aterblick', testId: 'test-bib', decision: 'Gå vidare mot införande: sms med hyllnummer',
          believed: 'Att låntagarna glömde att hämta.', saw: 'De visste inte att boken hade kommit. Sms gav en tydlig minskning, men inte en halvering.',
          otherExplanations: 'Sommaren kan ha påverkat. Vi jämförde därför med samma veckor året innan, och skillnaden höll.',
          canChange: 'Om andelen går tillbaka över 25 procent i fyra veckor i rad.', whoNeedsToKnow: 'IT-centrum och folkhögskolans andra bibliotek.',
          changed: 'Beskedet går dit låntagaren redan tittar.', next: 'Vägvalet för införande.',
          doubleLoop: 'ompröva', doubleLoopText: 'Regeln att besked bara skickas i appen. Den byggde på antagandet att alla använder appen.',
        },
        { id: 'bid-2', at: iso(-84), by: 'omar', kind: 'infor', decision: 'Sms med hyllnummer blir ordinarie arbetssätt från och med nästa månad.', level: 'verksamheten', basis: 'Test i sju veckor, specialistbesked från dataskyddsombudet och svar på vägvalets fem frågor.', believed: '', saw: '', changed: '', next: '' },
      ],
      implementation: { startedAt: iso(-103), startedBy: 'omar', testId: 'test-bib', decisionId: 'bid-2' },
      assignment: {
        goal: 'Fler hämtar ut sina reservationer, och biblioteket kan testa själv nästa gång.', localLeadId: 'sofia',
        capabilities: ['Teamet skriver en förutsägelse och följer data över tid', 'Teamet förbereder ett införandebeslut'],
        alreadyCan: 'Biblioteket följer utlåning varje månad.', proofWork: 'Biblioteket testar själv nästa förändring av låneflödet.',
        endDate: d(-80), timeFromBusiness: 'Sofia 3 timmar i veckan', timeFromSupport: 'Erik 2 timmar i veckan',
        closure: 'avslutat', closureProposedBy: 'erik', closureConfirmedBy: 'omar', certificateAt: iso(-80),
        nextTimeAnswer: 'Fråga var låntagarna faktiskt tittar innan ni väljer kanal. Och skriv förutsägelsen med ett tal, då blir det tydligt när den bara delvis håller.',
        observations: ['Sofia planerade och genomförde ett andra test av påminnelser om lånetid utan stöd.'],
        capabilityStatus: {
          'Teamet skriver en förutsägelse och följer data över tid': { state: 'sjalva', evidence: 'Sofia planerade och tolkade test 2 om lånetid utan stöd.', at: iso(-82), by: 'sofia', ledBy: 'sofia', nextBy: 'sofia' },
          'Teamet förbereder ett införandebeslut': { state: 'med_stod', evidence: 'Omar besvarade vägvalets frågor. Erik hjälpte till med specialistfrågan.', at: iso(-82), by: 'omar', ledBy: 'omar', nextBy: 'omar' },
        },
        closureAnswers: { selfLead: 'Vi testar förändringar i låneflödet själva, med förutsägelse och mätning varje vecka.', nextStepBy: 'sofia', returnWhen: 'När vi vill införa något som berör fler bibliotek i regionen.' },
      },
      caseInfo: { origin: 'demo', evidence: { baseline: 'Fyra av tio reserverade böcker hämtades inte ut.', period: 'Åtta veckor', result: 'Två av tio hämtades inte ut. Sms hjälpte, appen ensam gjorde det inte.', decision: 'Sms med hyllnummer blir rutin.', outcome: 'justerat', followUpBy: 'sofia', followUpAt: d(30) }, behaviourChange: 'Personalen skickar sms med hyllnummer i stället för att bara lita på appen, och låntagarna går direkt till rätt hylla.', followUp: 'Andelen ej hämtade reservationer följs varje vecka i ett kördiagram.', investigate: 'Var era låntagare faktiskt tittar. Har de inte appen fungerar sms, men det kan finnas andra kanaler hos er.' },
      milestones: [
        { at: iso(-155), text: 'Första intervjun gjord' }, { at: iso(-103), text: 'Första testet genomfört och beslutat' },
        { at: iso(-82), text: 'Verksamheten har lett ett eget test', observation: 'Sofia planerade och genomförde ett andra test av påminnelser om lånetid utan stöd.' },
      ],
    }),
  ];
}
