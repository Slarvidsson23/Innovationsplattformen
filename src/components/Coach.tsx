// Nästa steg: en liten ruta med tips för sidan och förslag på vart man kan gå härnäst.
// Den öppnas själv första gången man kommer till en sorts sida, och sedan när man vill. Den går att stänga av i profilen.
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useStore } from '../store/StoreContext';
import { actionHref, allActions } from '../domain/actions';
import { Icon } from './ui';

interface PageTip { key: string; match: (p: string) => boolean; tip: string; links: { to: string; label: string }[] }

const PAGES: PageTip[] = [
  { key: 'idag', match: (p) => p === '/idag', tip: 'Idag visar det som väntar på dig först. Allt som kommit till dig finns i Inkorgen, och datumen i Kalendern.', links: [{ to: '/inkorg', label: 'Inkorgen' }, { to: '/kalender', label: 'Kalendern' }, { to: '/guide?ny=1', label: 'Beskriv ett nytt behov' }] },
  { key: 'guide', match: (p) => p.startsWith('/guide'), tip: 'Beskriv en konkret händelse, inte en lösning. Det vet vi inte ännu är ett bra svar. Knappen Hjälp mig göra svaret tydligare ger förslag.', links: [{ to: '/stodformer', label: 'Vilket stöd kan vi få?' }, { to: '/verktyg/problem', label: 'Verktyget Från lösning till behov' }, { to: '/metod/intervju', label: 'Intervjua dem som berörs' }] },
  { key: 'behov-lista', match: (p) => p === '/behov', tip: 'Siffrorna på processkartan är hur många behov som är i varje steg. Klicka på ett steg för att bara visa dem.', links: [{ to: '/process', label: 'Om processen' }, { to: '/tidslinje', label: 'Tidslinjen' }] },
  { key: 'behov', match: (p) => /^\/behov\/[^/]+$/.test(p), tip: 'Flikarna visar behovet på olika sätt. Mitt nästa steg visar bara det du ska göra. Utforska och testa samlar de fem frågorna, de fyra fälten och testerna.', links: [{ to: '/stodformer', label: 'Vad betyder beskedet?' }, { to: '/verktyg', label: 'Verktyg att använda i behovet' }, { to: '/kurser/testa', label: 'Kursen Små tester som ger svar' }] },
  { key: 'samordning', match: (p) => p.startsWith('/samordning'), tip: 'Börja i Står på tur: ta eller fördela behov som närmar sig fristen. Gå sedan igenom Påminnelser och avsluta med Veckans genomgång.', links: [{ to: '/samordning/genomgang', label: 'Veckans genomgång' }, { to: '/tidslinje', label: 'Tidslinjen för portföljen' }, { to: '/kurser/samordna', label: 'Kursen Samordna stödet' }] },
  { key: 'framsyn', match: (p) => p.startsWith('/framsyn'), tip: 'Koppla varje signal till en utmaningsfråga eller ett behov. Skriv alltid vad som är osäkert.', links: [{ to: '/metod/omvarld', label: 'Spana i omvärlden' }, { to: '/kurser/framsyn', label: 'Kursen Framsyn' }] },
  { key: 'larande', match: (p) => p.startsWith('/larande') || p.startsWith('/kurser') || p.startsWith('/verktyg'), tip: 'Kurserna tar några minuter per lektion. Verktygen ger en bild som ni kan spara i ett behov.', links: [{ to: '/kurser', label: 'Kurser' }, { to: '/verktyg', label: 'Verktyg' }, { to: '/medaljer', label: 'Dina medaljer' }] },
  { key: 'oversikt', match: (p) => p.startsWith('/oversikt') || p.startsWith('/matt'), tip: 'Översikten visar flödet, aldrig enskilda medarbetare. Ett hinder som återkommer behöver en ägare.', links: [{ to: '/oversikt/hinder', label: 'Hinder' }, { to: '/framsyn', label: 'Framsyn' }] },
];

export function Coach() {
  const { me, db, prefs, setPrefs } = useStore();
  const { pathname } = useLocation();
  const page = PAGES.find((x) => x.match(pathname));
  const [open, setOpen] = useState(false);
  const off = prefs.tips === 'av';
  // Öppnas själv bara första gången personen är inne, om tipsen inte är avstängda. Sedan bara när man ber om det.
  useEffect(() => {
    // Öppnas inte av sig själv när webbläsaren styrs av ett testprogram.
    if (!me || !page || off || navigator.webdriver) { setOpen(false); return; }
    const seen = prefs.coachSeen ?? [];
    setOpen(seen.length === 0);
  }, [page?.key, me?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const f = () => setOpen(true); window.addEventListener('innov-coach', f); return () => window.removeEventListener('innov-coach', f); }, []);
  if (!me) return null;
  const next = allActions(db, me.id).sort((a, b) => Number(!!b.urgent) - Number(!!a.urgent)).slice(0, 3);
  const close = () => { setOpen(false); if (page) setPrefs({ coachSeen: [...new Set([...(prefs.coachSeen ?? []), page.key])] }); };
  return (
    <>
      {!open && (
        <button className="coach-fab" onClick={() => setOpen(true)} aria-label={`Nästa steg${next.length ? `, ${next.length} saker väntar på dig` : ''}`}>
          <Icon name="bulb" size={20} /><span className="coach-fab-label">Nästa steg</span>{next.length > 0 && <span className="badge" aria-hidden="true">{next.length}</span>}
        </button>
      )}
      {open && (
        <aside className="coach" role="dialog" aria-modal="false" aria-labelledby="coach-h">
          <div className="row between"><h2 id="coach-h" className="h3"><Icon name="bulb" size={18} /> Nästa steg</h2><button className="btn btn-small btn-ghost" onClick={close} aria-label="Stäng">✕</button></div>
          {page && <p className="small">{page.tip}</p>}
          {next.length > 0 && (
            <div className="stack" style={{ gap: 6 }}>
              <p className="xs muted" style={{ fontWeight: 700 }}>Väntar på dig</p>
              {next.map((a) => <Link key={a.key} to={actionHref(a)} className="coach-link" onClick={close}><span className="xs" style={{ color: 'var(--action-ink)', fontWeight: 700 }}>{a.kind}</span><span className="small">{a.title}</span></Link>)}
            </div>
          )}
          {page && (
            <div className="stack" style={{ gap: 6 }}>
              <p className="xs muted" style={{ fontWeight: 700 }}>Gå vidare</p>
              {page.links.map((l) => <Link key={l.to} to={l.to} className="coach-link small" onClick={close}>{l.label} →</Link>)}
            </div>
          )}
          <p className="xs muted">Tipsen kan stängas av under <Link to="/profil" onClick={close}>Min profil</Link>.</p>
        </aside>
      )}
    </>
  );
}
