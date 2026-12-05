// Hjälpmenyn i sidhuvudet och turens läge. Själva turen laddas först när den behövs.
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../store/StoreContext';

const KEY = 'innovationsplattformen.tur';
interface TourState { step: number; startedAt: string; open: boolean; done?: boolean }
export const load = (): TourState | null => { try { return JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { return null; } };
const save = (s: TourState | null) => { try { if (s) localStorage.setItem(KEY, JSON.stringify(s)); else localStorage.removeItem(KEY); } catch { /* ingen lagring */ } };

export function useTour() {
  const [st, setSt] = useState<TourState | null>(() => load());
  useEffect(() => { const f = () => setSt(load()); window.addEventListener('innov-tur', f); return () => window.removeEventListener('innov-tur', f); }, []);
  const set = (s: TourState | null) => { save(s); setSt(s); window.dispatchEvent(new Event('innov-tur')); };
  return { st, start: () => set({ step: 0, startedAt: new Date().toISOString(), open: true }), set };
}

/** Hjälpknappen i sidhuvudet. */
export function HelpMenu() {
  const { mode } = useStore();
  const { st, start, set } = useTour();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { const f = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); }; document.addEventListener('click', f); return () => document.removeEventListener('click', f); }, []);
  return (
    <div className="help" ref={ref}>
      <button className="help-btn-top" aria-expanded={open} aria-label="Hjälp och starthandledning" onClick={() => setOpen(!open)}>?</button>
      {open && (
        <div className="help-pop" role="menu">
          {mode === 'lokal' && (st && st.open && !st.done
            ? <button role="menuitem" onClick={() => { set({ ...st, open: false }); setOpen(false); }}>Pausa starthandledningen</button>
            : st && !st.done && st.step > 0
              ? <button role="menuitem" onClick={() => { set({ ...st, open: true }); setOpen(false); }}>Fortsätt starthandledningen</button>
              : <button role="menuitem" onClick={() => { start(); setOpen(false); }}>Starta starthandledningen</button>)}
          {mode === 'lokal' && st && <button role="menuitem" onClick={() => { start(); setOpen(false); }}>Börja om handledningen</button>}
          <button role="menuitem" onClick={() => { window.dispatchEvent(new Event('innov-coach')); setOpen(false); }}>Nästa steg här</button>
          <Link role="menuitem" to="/stodformer" onClick={() => setOpen(false)}>Stödformer och begrepp</Link>
          <Link role="menuitem" to="/kurser" onClick={() => setOpen(false)}>Korta kurser</Link>
          <Link role="menuitem" to="/om" onClick={() => setOpen(false)}>Om verktyget</Link>
        </div>
      )}
    </div>
  );
}
