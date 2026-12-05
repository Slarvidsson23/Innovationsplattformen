// Förklaringar som visas när man håller muspekaren över, eller tabbar till, ett ord eller en symbol.
// Förklaringen kan stängas med Esc, går att hålla muspekaren över och står kvar tills man flyttar fokus (WCAG 1.4.13).
import { useId, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { termById } from '../content/glossary';
import { useStore } from '../store/StoreContext';

function useTip() {
  const [open, setOpen] = useState(false);
  const id = useId();
  const handlers = {
    onMouseEnter: () => setOpen(true), onMouseLeave: () => setOpen(false),
    onFocus: () => setOpen(true), onBlur: () => setOpen(false),
    onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); },
  };
  return { open, id, handlers };
}

/** Ett begrepp med förklaring från ordlistan. */
export function Term({ id, children }: { id: string; children?: ReactNode }) {
  const t = termById(id);
  const { open, id: tid, handlers } = useTip();
  if (!t) return <>{children}</>;
  return (
    <span className="term" tabIndex={0} aria-describedby={tid} {...handlers}>
      {children ?? t.term}
      <span role="tooltip" id={tid} className={`tip ${open ? 'on' : ''}`}><b>{t.term}.</b> {t.short}</span>
    </span>
  );
}

/** En liten informationssymbol med vägledning. */
export function Hint({ children, label = 'Mer information' }: { children: ReactNode; label?: string }) {
  const { open, id, handlers } = useTip();
  return (
    <span className="hint-wrap" {...handlers}>
      <button type="button" className="hint-btn" aria-label={label} aria-describedby={id} onClick={(e) => { e.preventDefault(); e.stopPropagation(); }}>i</button>
      <span role="tooltip" id={id} className={`tip ${open ? 'on' : ''}`}>{children}</span>
    </span>
  );
}

/** Länk till sidan om stödformer och begrepp. */
export function GlossaryLink({ id, children = 'Läs mer om stödformerna' }: { id?: string; children?: ReactNode }) {
  return <Link to={`/stodformer${id ? `?visa=${id}` : ''}`} className="link-tertiary">{children}</Link>;
}

/** Hur man kommer in: i demonstrationen väljer man en roll, i drift loggar man in. */
export function LoginHint() {
  const { mode } = useStore();
  return <>{mode === 'server' ? 'Logga in uppe till höger' : 'Välj en roll under Prova en roll uppe till höger'}</>;
}
