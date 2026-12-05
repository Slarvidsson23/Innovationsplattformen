// Starthandledning: en guidad tur genom ett behov, från flera roller i tur och ordning.
// Varje steg visar vad som händer, vem som ser det och vad personen gör. Man kan göra steget själv,
// eller låta handledningen göra det och se resultatet. Turen sparas i webbläsaren och kan avbrytas.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useStore } from '../store/StoreContext';
import type { Database, Need } from '../domain/types';
import { Icon } from './ui';
import { serverConfigured, useDemo } from '../store/supabase';
import { useTour } from './TourMenu';

type Store = ReturnType<typeof useStore>;
interface Step {
  who?: string; whoLabel?: string; route: (n?: Need) => string; target?: string;
  title: string; body: ReactNode; task?: string;
  done?: (db: Database, n?: Need) => boolean;
  auto?: (s: Store, n: Need | undefined, nav: (to: string) => void) => void;
}

const TITLE = 'Föreningar vet inte om en lokal är ledig';
const findNeed = (db: Database, since: string) => db.needs.filter((n) => n.authorId === 'lina' && n.status !== 'utkast' && (n.submittedAt ?? '') >= since.slice(0, 10)).sort((a, b) => ((b.submittedAt ?? '') < (a.submittedAt ?? '') ? -1 : 1))[0];

const STEPS: Step[] = [
  { route: () => '/', title: 'Välkommen till Innovationsplattformen',
    body: <>Den här handledningen tar ungefär fem minuter. Du följer <b>ett behov</b> från idé till första test, och ser det från <b>fem roller</b>: medarbetaren som ser problemet, mottagningen, en specialist, chefen och ledningen. Du kan göra varje steg själv, eller välja <i>Gör det åt mig</i>.</> },
  { who: 'lina', whoLabel: 'Lina Holm, evenemangsvärd på Wiks slott', route: () => '/guide?ny=1', target: '.page textarea',
    title: 'Lina beskriver ett behov',
    body: <>Lina märker att föreningar ringer flera gånger för att få veta om en lokal är ledig. Hon beskriver det i behovsguiden: <b>sex frågor</b> om vem som berörs, vad som händer i dag och vad de redan prövat. <i>Det vet vi inte ännu</i> är ett bra svar. Knappen <i>Hjälp mig göra svaret tydligare</i> ger AI-förslag.</>,
    task: 'Svara på frågorna, välj Be om besked från stödet och kontrollera det som skickas. Eller låt handledningen göra det.',
    done: (_db, n) => !!n,
    auto: (s, _n, nav) => {
      const draft: Need = { id: `behov-tur-${Date.now().toString(36)}`, title: TITLE, status: 'utkast', authorId: 'lina', unit: 'Kultur och bildning', theme: 'Tillgänglighet', createdAt: new Date().toISOString(),
        answers: { vem: { text: 'Föreningar som vill hyra en lokal på Wiks slott till ett möte eller en kurs.', unknown: false }, idag: { text: 'De ringer flera gånger innan de får veta om lokalen är ledig. Vi bokar för hand i en kalender.', unknown: false }, sett: { text: 'Omkring tio samtal i veckan handlar om samma lediga tider.', unknown: false }, provat: { text: 'En e-postadress för bokningar. Den blev snabbt full.', unknown: false }, battre: { text: '', unknown: true }, hjalp: { text: 'Vi vet inte om vi ska be om ett system eller börja med något enklare.', unknown: false } },
        formulations: [], participants: [], sharedWith: [], commitments: [], handovers: [], decisions: [], milestones: [] };
      const n = s.submitNeed(draft); if (n) nav(`/behov/${n.id}`);
    } },
  { who: 'lina', whoLabel: 'Lina Holm', route: (n) => (n ? `/behov/${n.id}` : '/behov'), target: '.page .h1',
    title: 'Behovet är inskickat och diariefört',
    body: <>Lina får en kvittens: behovet har ett <b>diarienummer</b>, och hon får ett <b>besked inom sju dagar</b>. Hon äger behovet tills dess. Ett inskickat behov kan bli en allmän handling, därför finns inga personuppgifter i det.</> },
  { who: 'erik', whoLabel: 'Erik Nord, innovationsrådgivare i mottagningen', route: () => '/samordning/tur', target: '.queue',
    title: 'Mottagningen ser behovet i kön',
    body: <>Erik ser alla nya behov under <b>Står på tur</b>, i den ordning beskeden ska lämnas. Han kan <b>ta</b> ett behov eller fördela det till en kollega. Han väljer en <b>stödform</b>, till exempel kort utforskning, och skriver ett skäl och ett nästa steg.</>,
    task: 'Öppna Linas behov och lämna besked, eller låt handledningen göra det.',
    done: (_db, n) => !!n?.besked,
    auto: (s, n, nav) => { if (!n) return; s.claimNeed(n.id, 'erik'); window.setTimeout(() => s.giveBesked(n.id, 'utforskning', 'Ett tydligt problem där det är oklart vad som är svårast för föreningarna.', 'Jag ringer två föreningar och Lina tittar på kalendern. Vi ses om två veckor.', true), 60); nav(`/behov/${n.id}`); } },
  { who: 'lina', whoLabel: 'Lina Holm', route: () => '/idag', target: '.first-action, .page section',
    title: 'Lina får beskedet',
    body: <>Under <b>Idag</b> ser Lina beskedet och vem som äger nästa steg. Hon tar emot det. Allt som väntar på henne samlas också i <b>Inkorgen</b>, och datumen syns i <b>Kalendern</b>.</>,
    task: 'Öppna behovet och välj Jag har läst beskedet, eller låt handledningen göra det.',
    done: (_db, n) => !!n?.beskedAck,
    auto: (s, n) => { if (n) s.ackBesked(n.id, false); } },
  { who: 'erik', whoLabel: 'Erik Nord', route: (n) => (n ? `/behov/${n.id}` : '/samordning'), target: '#overlamningar',
    title: 'Erik lämnar över en fråga till IT',
    body: <>Frågan om bokningssystemet ägs av IT-centrum. Erik gör en <b>överlämning</b>: en konkret fråga till en namngiven person, med önskat besked och datum. Han skickar med <b>de fyra fälten</b>: vad vi har sett, hur vi tolkar det, vad vi inte vet och vad vi föreslår.</>,
    task: 'Låt handledningen fylla i de fyra fälten och lämna över frågan.',
    done: (_db, n) => !!n?.handovers.length,
    auto: (s, n) => { if (!n) return; s.summarize(n.id, { seen: 'Omkring tio samtal i veckan om samma lediga tider.', interpret: 'Föreningarna ser inte vad som är ledigt, därför ringer de.', unknown: 'Om befintliga system kan visa lediga tider.', propose: 'Fråga IT och pröva en delad kalender först.' }); window.setTimeout(() => s.sendHandover(n.id, 'anna', 'Kan någon av regionens befintliga system visa lediga lokaltider för föreningar?', 'Ja eller nej, och vad som krävs', new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10), true, { affects: 'Om vi prövar en delad kalender i befintliga system eller behöver något nytt', basis: 'Omkring tio samtal i veckan om samma lediga tider.' }), 80); } },
  { who: 'anna', whoLabel: 'Anna Berg, systemförvaltare på IT-centrum', route: (n) => (n ? `/behov/${n.id}` : '/inkorg'), target: '.page article, .page .card',
    title: 'Anna ser bara sin fråga',
    body: <>Anna ser <b>frågan och bakgrunden</b>, men inte resten av behovet. Hon kan bekräfta och svara, säga <i>inte nu</i> med ett datum, säga <i>inte vi</i> med ett förslag, eller lämna frågan till en kollega. Om hon inte svarar påminner verktyget, och efter två påminnelser kan mottagningen lyfta frågan.</>,
    task: 'Bekräfta och svara, eller låt handledningen göra det.',
    done: (_db, n) => !!n?.handovers.some((h) => h.status === 'klar' || h.status === 'inte_nu' || h.status === 'inte_vi'),
    auto: (s, n) => { const h = n?.handovers[0]; if (!n || !h) return; s.handoverAction(n.id, h.id, { type: 'bekrafta', answerBy: h.due }); window.setTimeout(() => s.handoverAction(n.id, h.id, { type: 'besvara', answer: 'Kalendern i regionens samarbetsverktyg kan delas med föreningar som läsbehörighet. Inget nytt system behövs för ett test.' }), 80); } },
  { who: 'lina', whoLabel: 'Lina Holm', route: (n) => (n ? `/behov/${n.id}` : '/behov'), target: '[role=tablist]',
    title: 'Lina förbereder ett första test',
    body: <>Beskedet från IT syns i behovet. Under fliken <b>Utforska och testa</b> svarar Lina på <b>de fem frågorna före första test</b>. De är stöd för omdömet, inget krav. Sedan planerar hon ett litet test med en förutsägelse.</>,
    task: 'Öppna fliken Utforska och testa, eller låt handledningen svara på frågorna.',
    done: (_db, n) => !!n?.testPrep?.length,
    auto: (s, n) => { if (n) s.prepareTest(n.id, { berors: 'Föreningar som bokar möten på kvällar.', sett: 'Tio samtal i veckan. Att de vill boka själva är ett antagande.', test: 'Dela kalendern med tre föreningar i fyra veckor och räkna samtalen.' }, 'lina'); } },
  { who: 'erik', whoLabel: 'Erik Nord', route: () => '/samordning/genomgang', target: '.review',
    title: 'Stödteamets veckogenomgång',
    body: <>Med många behov behöver stödteamet överblick. <b>Veckans genomgång</b> bygger en dagordning av läget: nya behov, frågor att lyfta, beslut och uppdrag som slutar. Under <b>Påminnelser</b> och <b>Tidslinje</b> ser Erik vem som står på tur.</> },
  { who: 'malin', whoLabel: 'Malin Ås, förvaltningsdirektör', route: () => '/framsyn', target: '.flow',
    title: 'Ledningen ställer frågor framåt',
    body: <>Malin ser sammanställningar under <b>Översikt</b>, men aldrig enskilda medarbetare. Under <b>Idékraft och framsyn</b> ställer hon <b>utmaningsfrågor</b>, och kollegor kopplar signaler och scenarier till dem.</> },
  { route: () => '/kurser', title: 'Nu kan du fortsätta själv',
    body: <>Välj en roll under Prova en roll uppe till höger för att se verktyget från en annan roll. Gå en <b>kort kurs</b>, prova ett <b>verktyg</b> eller läs om <b>stödformerna</b>. Knappen <b>?</b> i sidhuvudet startar handledningen igen.</> },
];

/** Inbjudan första gången, och själva turen när den pågår. */
export default function Tour() {
  const store = useStore();
  const { db, me, login, mode } = store;
  const nav = useNavigate();
  const loc = useLocation();
  const { st, start, set } = useTour();
  const panel = useRef<HTMLDivElement>(null);
  // Inbjudan visas inte längre ovanpå startsidan. Startsidan har en egen knapp, och frågetecknet uppe till höger startar turen.
  const [invite, setInvite] = useState(false);
  const step = st && st.open && !st.done ? STEPS[st.step] : undefined;
  const need = st ? findNeed(db, st.startedAt) : undefined;

  // När ett steg börjar: byt person och sida.
  useEffect(() => {
    if (!step) return;
    if (step.who && me?.id !== step.who) login(step.who);
    const to = step.route(need);
    if (`${loc.pathname}${loc.search}` !== to) nav(to);
    window.setTimeout(() => panel.current?.querySelector<HTMLElement>('h2')?.focus(), 120);
  }, [st?.step, st?.open]); // eslint-disable-line react-hooks/exhaustive-deps

  // Markera det som steget handlar om.
  useEffect(() => {
    if (!step?.target) return;
    const t = window.setTimeout(() => {
      const el = document.querySelector<HTMLElement>(step.target!);
      if (el) { el.classList.add('tour-target'); el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    }, 350);
    return () => { window.clearTimeout(t); document.querySelectorAll('.tour-target').forEach((e) => e.classList.remove('tour-target')); };
  }, [st?.step, loc.pathname, step]); // eslint-disable-line react-hooks/exhaustive-deps

  if (mode !== 'lokal') return null;
  if (invite && !st) {
    return (
      <aside className="tour-invite" role="dialog" aria-labelledby="tur-inb">
        <h2 id="tur-inb" className="h3">Ny här? Prova starthandledningen</h2>
        <p className="small">Fem minuter. Du följer ett behov från idé till första test och ser det från fem roller.</p>
        <div className="row"><button className="btn btn-primary btn-small" onClick={() => { setInvite(false); start(); }}>Starta</button><button className="btn btn-small btn-ghost" onClick={() => { setInvite(false); sessionStorage.setItem('innov-tur-nej', '1'); }}>Inte nu</button></div>
        <p className="xs muted">Du kan starta den när som helst med knappen ? uppe till höger.</p>
      </aside>
    );
  }
  if (!step || !st) return null;
  const done = step.done ? step.done(db, need) : true;
  const isLast = st.step === STEPS.length - 1;
  const go = (i: number) => set({ ...st, step: i });
  return (
    <aside ref={panel} className="tour" role="dialog" aria-modal="false" aria-labelledby="tur-h">
      <div className="row between">
        <span className="xs muted">Starthandledning · steg {st.step + 1} av {STEPS.length}</span>
        <button className="btn btn-small btn-ghost" onClick={() => set({ ...st, open: false })} aria-label="Stäng handledningen">✕</button>
      </div>
      <div className="tour-bar" aria-hidden="true"><span style={{ width: `${((st.step + 1) / STEPS.length) * 100}%` }} /></div>
      {step.whoLabel && <p className="tour-who"><Icon name="user" size={14} /> Du är nu <b>{step.whoLabel}</b></p>}
      <h2 id="tur-h" className="h3" tabIndex={-1}>{step.title}</h2>
      <p className="small">{step.body}</p>
      {step.task && <p className={`small tour-task ${done && step.auto ? 'ok' : ''}`}>{done && step.auto ? <><Icon name="check" size={14} /> Klart. Gå vidare.</> : <><b>Gör:</b> {step.task}</>}</p>}
      <div className="row between">
        {st.step > 0 ? <button className="btn btn-small" onClick={() => go(st.step - 1)}>← Tillbaka</button> : <span />}
        <span className="row" style={{ gap: 6 }}>
          {step.auto && !done && <button className="btn btn-small" onClick={() => step.auto!(store, need, nav)}>Gör det åt mig</button>}
          {isLast
            ? <button className="btn btn-small btn-primary" onClick={() => set({ ...st, open: false, done: true })}>Klar</button>
            : <button className="btn btn-small btn-primary" disabled={!done} onClick={() => go(st.step + 1)}>Nästa →</button>}
        </span>
      </div>
      {isLast && <p className="xs">{serverConfigured ? <button className="btn btn-small" onClick={() => useDemo(false)}>Logga in på riktigt</button> : <Link to="/om">Om demonstrationen</Link>}</p>}
    </aside>
  );
}

