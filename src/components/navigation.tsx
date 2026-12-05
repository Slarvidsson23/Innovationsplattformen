// Tillbaka och scrollposition. Den som går tillbaka hamnar på samma ställe i listan som innan,
// och detaljsidor har en tillbaka-knapp som går till sidan man kom från.
import { useEffect, useLayoutEffect, useRef } from 'react';
import { Link, useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import { Icon } from './ui';

const KEY = 'innovationsplattformen.scroll';
const read = (): Record<string, number> => { try { return JSON.parse(sessionStorage.getItem(KEY) ?? '{}'); } catch { return {}; } };

/** Sparar höjden för varje sida i historiken och återställer den när man går tillbaka eller framåt. */
export function ScrollMemory() {
  const loc = useLocation();
  const type = useNavigationType();
  const prevPath = useRef(loc.pathname);
  useEffect(() => { if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual'; }, []);
  // Spara löpande, per post i historiken.
  useEffect(() => {
    let t = 0;
    const save = () => { window.clearTimeout(t); t = window.setTimeout(() => { const all = read(); all[loc.key] = window.scrollY; sessionStorage.setItem(KEY, JSON.stringify(all)); }, 80); };
    window.addEventListener('scroll', save, { passive: true });
    return () => { window.removeEventListener('scroll', save); window.clearTimeout(t); };
  }, [loc.key]);
  useLayoutEffect(() => {
    const samePage = prevPath.current === loc.pathname;
    prevPath.current = loc.pathname;
    if (type === 'POP') {
      const y = read()[loc.key];
      if (y === undefined) return;
      // Sidan kan laddas i delar. Försök tills den är hög nog, högst ett par sekunder.
      let tries = 0;
      const go = () => {
        tries += 1;
        if (document.documentElement.scrollHeight - window.innerHeight >= y - 4 || tries > 60) { window.scrollTo(0, y); return; }
        window.requestAnimationFrame(go);
      };
      go();
      return;
    }
    // Ny sida: överst. Bara ändrade filter eller flikar på samma sida: stanna där man är.
    if (!samePage && !new URLSearchParams(loc.search).get('mal')) window.scrollTo(0, 0);
  }, [loc.key]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

/** Tillbaka till sidan man kom från. Har man öppnat sidan direkt går knappen till en rimlig lista i stället. */
export function BackButton({ fallback, label = 'Tillbaka' }: { fallback: string; label?: string }) {
  const nav = useNavigate();
  const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
  if (idx > 0) return <button type="button" className="back-btn no-print" onClick={() => nav(-1)}><Icon name="arrow" size={16} /> {label}</button>;
  return <Link to={fallback} className="back-btn no-print"><Icon name="arrow" size={16} /> {label}</Link>;
}

/** Mäter sidhuvudet och undermenyn, så att undermenyn lägger sig under sidhuvudet och flikarna under undermenyn när man scrollar. */
export function StickyOffsets() {
  const loc = useLocation();
  useEffect(() => {
    const root = document.documentElement;
    const measure = () => {
      const top = document.querySelector<HTMLElement>('.topbar');
      const sticky = top && getComputedStyle(top).position === 'sticky';
      const th = sticky ? top!.getBoundingClientRect().height : 0;
      const sub = document.querySelector<HTMLElement>('main .subnav');
      const sh = sub ? sub.getBoundingClientRect().height : 0;
      root.style.setProperty('--topbar-h', `${Math.round(th)}px`);
      root.style.setProperty('--subnav-h', `${Math.round(sh)}px`);
    };
    measure();
    const ro = new ResizeObserver(measure);
    const watch = () => { ro.disconnect(); document.querySelectorAll('.topbar, main .subnav').forEach((el) => ro.observe(el)); measure(); };
    watch();
    // Sidor laddas i delar: mät igen när undermenyn dyker upp.
    let seen = document.querySelector('main .subnav');
    const mo = new MutationObserver(() => { const now = document.querySelector('main .subnav'); if (now !== seen) { seen = now; watch(); } });
    mo.observe(document.body, { childList: true, subtree: true });
    window.addEventListener('resize', measure);
    return () => { ro.disconnect(); mo.disconnect(); window.removeEventListener('resize', measure); };
  }, [loc.pathname]);
  return null;
}
