import { NavLink, Route, Routes, Link, useLocation } from 'react-router-dom';
import { ScrollMemory, StickyOffsets } from './components/navigation';
import { lazy, Suspense, useEffect } from 'react';
import { useStore } from './store/StoreContext';
import { Icon } from './components/ui';
import { serverActive, serverConfigured, useDemo } from './store/supabase';
import { HelpMenu } from './components/TourMenu';
import { DEMO_ROLES, DEMO_ROLE_IDS, demoRoleOf } from './content/demoRoles';
const automated = typeof navigator !== 'undefined' && navigator.webdriver;
const Tour = lazy(() => import('./components/Tour'));
import { Coach } from './components/Coach';
import Start from './pages/Start';
const Guide = lazy(() => import('./pages/Guide'));
import Today from './pages/Today';
const NeedPage = lazy(() => import('./pages/NeedPage'));
const Coordination = lazy(() => import('./pages/Coordination'));
const Support = lazy(() => import('./pages/Support'));
const MethodPage = lazy(() => import('./pages/MethodPage'));
const Profile = lazy(() => import('./pages/Profile'));
const About = lazy(() => import('./pages/About'));
const Overview = lazy(() => import('./pages/Overview'));
const Learning = lazy(() => import('./pages/Learning'));
const Cases = lazy(() => import('./pages/Cases'));
const Colleagues = lazy(() => import('./pages/Colleagues'));
const OpenData = lazy(() => import('./pages/OpenData'));
const MyNeeds = lazy(() => import('./pages/MyNeeds'));
const ProcessPage = lazy(() => import('./pages/ProcessPage'));
const StyrdokumentPage = lazy(() => import('./pages/StyrdokumentPage'));
const MeasuresPage = lazy(() => import('./pages/MeasuresPage'));
const MedalsPage = lazy(() => import('./pages/MedalsPage'));
const DiariumPage = lazy(() => import('./pages/DiariumPage'));
const AdminPage = lazy(() => import('./pages/AdminPage'));
const ForesightPage = lazy(() => import('./pages/ForesightPage'));
const EmailIntakePage = lazy(() => import('./pages/EmailIntakePage'));
const MethodsPage = lazy(() => import('./pages/MethodsPage'));
const EditorPage = lazy(() => import('./pages/EditorPage'));
const PrintPage = lazy(() => import('./pages/PrintPage'));
const AccessibilityPage = lazy(() => import('./pages/AccessibilityPage'));
const SupportFormsPage = lazy(() => import('./pages/SupportFormsPage'));
const CoursesPage = lazy(() => import('./pages/CoursesPage'));
const ToolsPage = lazy(() => import('./pages/ToolsPage'));
const PlanPage = lazy(() => import('./pages/PlanPage'));
const InboxPage = lazy(() => import('./pages/InboxPage'));
import { canSeeOverview } from './domain/org';
import { OrgForm } from './components/OrgForm';
import { PageHeader } from './components/kit';

/** Sidor som hör till Lära i huvudmenyn. */
export const LEARN = ['/metoder', '/larande', '/fall', '/stod', '/metod', '/kollegor', '/medaljer', '/process', '/styrdokument', '/framsyn', '/redaktion', '/stodformer', '/kurser', '/verktyg'];

function Header() {
  const { db, me, mode, logout } = useStore();
  const { pathname } = useLocation();
  const unread = me ? db.events.filter((e) => e.notify.includes(me.id) && !e.read.includes(me.id)).length : 0;
  return (
    <header className="topbar">
      <div className="topbar-in">
        <Link to={me ? '/idag' : '/'} className="brand">
          <span className="brand-mark"><Icon name="hub" size={20} color="#fff" /></span>
          <span><b>Innovationsplattformen</b><small>Region Uppsala{serverActive ? '' : ' · demonstration'}</small></span>
        </Link>
        <nav className="nav" aria-label="Huvudmeny">
          {me ? (
            <>
              <NavLink to="/idag" className={() => (['/idag', '/inkorg', '/kalender', '/tidslinje'].some((x) => pathname.startsWith(x)) ? 'active' : '')}><Icon name="home" size={18} />Idag{unread > 0 && <span className="badge" aria-label={`${unread} nya`}>{unread}</span>}</NavLink>
              <NavLink to="/behov" end><Icon name="layers" size={18} />Behov</NavLink>
              {me.isCoordinator ? <NavLink to="/samordning" className={({ isActive }) => (isActive || pathname.startsWith('/oversikt') || pathname.startsWith('/matt') ? 'active' : '')}><Icon name="hub" size={18} />Samordning</NavLink>
                : canSeeOverview(me) ? <NavLink to="/oversikt" className={({ isActive }) => (isActive || pathname.startsWith('/matt') ? 'active' : '')}><Icon name="chart" size={18} />Översikt</NavLink>
                : me.stodrollId === 'arkivarie' ? <NavLink to="/diarium"><Icon name="save" size={18} />Diarium</NavLink> : null}
              <NavLink to="/stod" className={() => (LEARN.some((x) => pathname.startsWith(x)) ? 'active' : '')}><Icon name="book" size={18} /><span className="nav-long">Stöd och lärande</span><span className="nav-short">Stöd</span></NavLink>
              <NavLink to="/profil"><Icon name="user" size={18} />Min profil</NavLink>
            </>
          ) : (
            <>
              <NavLink to="/" end>Start</NavLink>
              <NavLink to="/process">Så fungerar det</NavLink>
              <NavLink to="/fall">Fall</NavLink>
              <NavLink to="/stod">Stöd</NavLink>
              <NavLink to="/metoder">Metodbanken</NavLink>
              <NavLink to="/om">Om</NavLink>
            </>
          )}
        </nav>
        <div className="userbox">
          {mode === 'server' && me && <Link to="/profil" className="userbox-name">{me.name || 'Min profil'}</Link>}
          <HelpMenu />
          {mode === 'server' && <button className="btn btn-small" onClick={logout}>Logga ut</button>}
        </div>
      </div>
    </header>
  );
}

/** Demonstrationens rad överst: att det är en demonstration, och rollväljaren. Allt som bara gäller demonstrationen samlas här,
 *  så att sidhuvudet under ser ut som i drift. */
function DemoBand() {
  const { db, me, login } = useStore();
  return (
    <div className="demo-band demo-band-row">
      <span className="demo-band-text"><strong>Demonstration.</strong> Allt sparas bara i den här webbläsaren. Skriv inga patient- eller personuppgifter. <Link to="/om" style={{ color: '#f3c6dc' }}>Läs mer</Link></span>
      <span className="demo-user">
        <label htmlFor="login" className="demo-user-label">Prova en roll</label>
        <select id="login" value={me?.id ?? ''} onChange={(e) => login(e.target.value || null)} title={demoRoleOf(me?.id)?.sees ?? 'Välj en roll för att se vad den ser och gör'}>
          <option value="">Ingen roll vald</option>
          {DEMO_ROLES.map((g) => <optgroup key={g.group} label={g.group}>{g.roles.map((r) => { const p = db.people.find((x) => x.id === r.personId); return p ? <option key={p.id} value={p.id}>{r.role} – {p.name}</option> : null; })}</optgroup>)}
          {/* Övriga personer i exemplen går att välja bara i automatiska tester, så att rollflödestestet kan gå igenom alla. */}
          {(automated || (me && !DEMO_ROLE_IDS.includes(me.id))) && <optgroup label="Övriga personer i exemplen">{db.people.filter((p) => !DEMO_ROLE_IDS.includes(p.id) && (automated || p.id === me?.id)).map((p) => <option key={p.id} value={p.id}>{p.name} – {p.title}</option>)}</optgroup>}
        </select>
      </span>
      {serverConfigured && <button className="demo-login" onClick={() => useDemo(false)}><Icon name="user" size={14} color="#fff" /> Logga in på riktigt</button>}
    </div>
  );
}

function Toasts() {
  const { toasts, dismissToast } = useStore();
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.slice(-3).map((t) => <div key={t.id} className={`toast ${t.kind}`}><span>{t.text}</span><button type="button" className="toast-x" onClick={() => dismissToast(t.id)} aria-label="Stäng meddelandet">✕</button></div>)}
    </div>
  );
}


/** Första inloggningen med server: namn och plats i regionen innan man börjar. */
function Onboarding() {
  return (
    <main className="page page-narrow stack-lg">
      <PageHeader eyebrow="Välkommen" icon="user" title="Berätta vem du är" lead="Namn, förvaltning och nivå syns för kollegor i regionen. Dina inställningar och din profil i övrigt syns bara för dig." />
      <OrgForm onboarding />
    </main>
  );
}

/** Kontot väntar på en administratör, eller har nekats. Inget annat i plattformen visas. */
function Pending({ denied }: { denied: boolean }) {
  const { logout, recheck } = useStore();
  // Realtid släpper in personen så fort kontot godkänns. Som reserv frågar sidan själv var 15:e sekund och när fliken blir synlig igen.
  useEffect(() => {
    if (denied) return;
    const tick = () => { if (document.visibilityState === 'visible') void recheck(); };
    const t = window.setInterval(tick, 15000);
    document.addEventListener('visibilitychange', tick);
    return () => { window.clearInterval(t); document.removeEventListener('visibilitychange', tick); };
  }, [denied, recheck]);
  return (
    <main className="page page-narrow stack-lg" id="vantar">
      <PageHeader eyebrow="Ditt konto" icon={denied ? 'shield' : 'clock'} title={denied ? 'Kontot har inte godkänts' : 'Kontot väntar på godkännande'}
        lead={denied
          ? 'En administratör har valt att inte öppna plattformen för din adress. Kontakta Innovationsenheten om du tror att det är fel.'
          : 'Plattformen är öppen för medarbetare i Region Uppsala. Din adress godkänns inte automatiskt, så en administratör tittar på registreringen. Den här sidan öppnas av sig själv när kontot är godkänt, och du får besked.'} />
      {!denied && <div className="card stack">
        <h2 className="h3">Medan du väntar</h2>
        <ul className="stack-sm">
          <li>Du kan redan nu <a href="mailto:innovation@regionuppsala.se">mejla in ett behov</a>. Det hamnar hos mottagningen på samma sätt.</li>
          <li>Är du anställd i regionen? Logga in med din adress som slutar på regionuppsala.se, så öppnas kontot direkt.</li>
        </ul>
      </div>}
      <p><button className="btn" onClick={logout}>Logga ut</button></p>
    </main>
  );
}

export default function App() {
  const { mode, me, db } = useStore();
  if (mode === 'server' && me && me.approval && me.approval !== 'godkand') {
    return <><Header /><Pending denied={me.approval === 'nekad'} /><Toasts /></>;
  }
  if (mode === 'server' && db.people.length > 0 && me && !me.name) {
    return <><Header /><Onboarding /><Toasts /></>;
  }
  return (
    <>
      {mode === 'server'
        ? <div className="demo-band"><strong>Prototyp.</strong> Data delas med kollegor och sparas hos regionens leverantör inom EU. Skriv inga patient- eller personuppgifter. <Link to="/om" style={{ color: '#f3c6dc' }}>Läs mer</Link></div>
        : <DemoBand />}
      <Header />
      <ScrollMemory />
      <StickyOffsets />
      <main>
        <Suspense fallback={<div className="page" aria-busy="true"><p className="muted">Laddar …</p></div>}>
        <Routes>
          <Route path="/" element={<Start />} />
          <Route path="/logga-in" element={<Start />} />
          <Route path="/guide" element={<Guide />} />
          <Route path="/guide/:id" element={<Guide />} />
          <Route path="/idag" element={<Today />} />
          <Route path="/behov" element={<MyNeeds />} />
          <Route path="/behov/:id" element={<NeedPage />} />
          <Route path="/behov/:id/utskrift/:typ" element={<PrintPage />} />
          <Route path="/samordning" element={<Coordination />} />
          <Route path="/samordning/:tab" element={<Coordination />} />
          <Route path="/epost" element={<EmailIntakePage />} />
          <Route path="/metoder" element={<MethodsPage />} />
          <Route path="/framsyn" element={<ForesightPage />} />
          <Route path="/framsyn/:tab" element={<ForesightPage />} />
          <Route path="/redaktion" element={<EditorPage />} />
          <Route path="/redaktion/:tab" element={<EditorPage />} />
          <Route path="/redaktion/:tab/:id" element={<EditorPage />} />
          <Route path="/tillganglighet" element={<AccessibilityPage />} />
          <Route path="/stodformer" element={<SupportFormsPage />} />
          <Route path="/kurser" element={<CoursesPage />} />
          <Route path="/kurser/:id" element={<CoursesPage />} />
          <Route path="/kurser/:id/:lesson" element={<CoursesPage />} />
          <Route path="/inkorg" element={<InboxPage />} />
          <Route path="/kalender" element={<PlanPage />} />
          <Route path="/tidslinje" element={<PlanPage />} />
          <Route path="/verktyg" element={<ToolsPage />} />
          <Route path="/verktyg/:id" element={<ToolsPage />} />
          <Route path="/stod" element={<Support />} />
          <Route path="/oversikt" element={<Overview />} />
          <Route path="/oversikt/:tab" element={<Overview />} />
          <Route path="/larande" element={<Learning />} />
          <Route path="/fall" element={<Cases />} />
          <Route path="/fall/:id" element={<Cases />} />
          <Route path="/kollegor" element={<Colleagues />} />
          <Route path="/oppna-data" element={<OpenData />} />
          <Route path="/metod/:id" element={<MethodPage />} />
          <Route path="/profil" element={<Profile />} />
          <Route path="/process" element={<ProcessPage />} />
          <Route path="/styrdokument" element={<StyrdokumentPage />} />
          <Route path="/matt" element={<MeasuresPage />} />
          <Route path="/medaljer" element={<MedalsPage />} />
          <Route path="/diarium" element={<DiariumPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/admin/:tab" element={<AdminPage />} />
          <Route path="/om" element={<About />} />
          <Route path="*" element={<div className="page"><h1 className="h1">Sidan finns inte</h1><p className="lead"><Link to="/">Till startsidan</Link></p></div>} />
        </Routes>
        </Suspense>
      </main>
      <footer className="footer">
        <div className="footer-in">
          <span>Skriv inte patient- eller personuppgifter i dina beskrivningar.</span>
          <Link to="/process">Så fungerar tjänsten</Link>
          <Link to="/stodformer">Stödformer och begrepp</Link>
          <Link to="/styrdokument">Styrdokumenten</Link>
          <Link to="/om">Om demonstrationen och dina uppgifter</Link>
          <Link to="/metoder">Metodbanken</Link>
          <Link to="/epost">Mejla in ett behov</Link>
          <Link to="/oppna-data">Öppna data</Link>
          <Link to="/tillganglighet">Tillgänglighet</Link>
        </div>
      </footer>
      <Coach />
      <Suspense fallback={null}><Tour /></Suspense>
      <Toasts />
    </>
  );
}
