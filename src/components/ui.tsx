import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { Commitment, Handover, Person } from '../domain/types';
import { HANDOVER_LABEL, isUnanswered } from '../domain/handover';
import { formatDate } from '../domain/util';
import { methodById } from '../content/methods';
import { Term } from './hint';
import { useStore } from '../store/StoreContext';
import { effectiveTips, hidesTipFor, supportLevel } from '../domain/adapt';
import { exploredMethods } from '../domain/engagement';

export type IconName = 'pen' | 'search' | 'book' | 'check' | 'flag' | 'arrow' | 'up' | 'down' | 'x' | 'hub' | 'map' | 'spark' | 'chart' | 'link'
  | 'home' | 'inbox' | 'users' | 'layers' | 'filter' | 'sort' | 'grid' | 'list' | 'board' | 'tag' | 'medal' | 'target' | 'ai' | 'route'
  | 'mail' | 'doc' | 'bell' | 'plus' | 'clock' | 'shield' | 'building' | 'bulb' | 'star' | 'user' | 'chevron' | 'save' | 'compass' | 'trend';

export function Icon({ name, size = 22, color = 'currentColor' }: { name: IconName; size?: number; color?: string }) {
  const p = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: color, strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
  switch (name) {
    case 'pen': return <svg {...p}><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>;
    case 'search': return <svg {...p}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>;
    case 'book': return <svg {...p}><path d="M4 19V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v14l-4-2-4 2-4-2Z" /><path d="M8 8h8M8 12h5" /></svg>;
    case 'check': return <svg {...p}><path d="m5 12 5 5L20 7" /></svg>;
    case 'flag': return <svg {...p}><path d="M4 21V4M4 4h12l-2 4 2 4H4" /></svg>;
    case 'arrow': return <svg {...p}><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
    case 'up': return <svg {...p}><path d="M7 10v11H4V10zM7 10l4-7a2 2 0 0 1 3 2l-1 5h6a2 2 0 0 1 2 2.3l-1.3 7A2 2 0 0 1 17.7 21H7" /></svg>;
    case 'down': return <svg {...p}><path d="M17 14V3h3v11zM17 14l-4 7a2 2 0 0 1-3-2l1-5H5a2 2 0 0 1-2-2.3l1.3-7A2 2 0 0 1 6.3 3H17" /></svg>;
    case 'x': return <svg {...p}><path d="M18 6 6 18M6 6l12 12" /></svg>;
    case 'map': return <svg {...p}><circle cx="6" cy="7" r="2.5" /><circle cx="17" cy="6" r="2" /><circle cx="12" cy="16" r="3" /><path d="m8 8.5 2.5 5M15.5 7.5l-2 6" /></svg>;
    case 'spark': return <svg {...p}><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6" /></svg>;
    case 'chart': return <svg {...p}><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></svg>;
    case 'link': return <svg {...p}><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></svg>;
    case 'home': return <svg {...p}><path d="M3 11 12 4l9 7" /><path d="M5 10v10h14V10" /><path d="M10 20v-6h4v6" /></svg>;
    case 'mail': return <svg {...p}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></svg>;
    case 'inbox': return <svg {...p}><path d="M3 13h5l2 3h4l2-3h5" /><path d="M5 5h14l2 8v6H3v-6Z" /></svg>;
    case 'users': return <svg {...p}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6" /></svg>;
    case 'layers': return <svg {...p}><path d="m12 3 9 5-9 5-9-5Z" /><path d="m3 13 9 5 9-5" /></svg>;
    case 'filter': return <svg {...p}><path d="M3 5h18l-7 8v6l-4-2v-4Z" /></svg>;
    case 'sort': return <svg {...p}><path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4" /></svg>;
    case 'grid': return <svg {...p}><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></svg>;
    case 'list': return <svg {...p}><path d="M8 6h13M8 12h13M8 18h13" /><circle cx="3.5" cy="6" r="1" /><circle cx="3.5" cy="12" r="1" /><circle cx="3.5" cy="18" r="1" /></svg>;
    case 'board': return <svg {...p}><rect x="3" y="3" width="5" height="18" rx="1" /><rect x="10" y="3" width="5" height="12" rx="1" /><rect x="17" y="3" width="4" height="8" rx="1" /></svg>;
    case 'tag': return <svg {...p}><path d="M3 12V4h8l10 10-8 8Z" /><circle cx="7.5" cy="8.5" r="1.5" /></svg>;
    case 'medal': return <svg {...p}><path d="M8 3h8l-2 6h-4Z" /><circle cx="12" cy="15" r="6" /><path d="m12 12 1 2 2 .3-1.5 1.4.4 2.1L12 16.8l-1.9 1 .4-2.1L9 14.3l2-.3Z" /></svg>;
    case 'target': return <svg {...p}><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.5" /></svg>;
    case 'ai': return <svg {...p}><path d="M12 3 13.8 9.2 20 11 13.8 12.8 12 19 10.2 12.8 4 11 10.2 9.2Z" /><path d="M19 3v4M17 5h4" /></svg>;
    case 'route': return <svg {...p}><circle cx="6" cy="19" r="2" /><circle cx="18" cy="5" r="2" /><path d="M8 19h7a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h7" /></svg>;
    case 'doc': return <svg {...p}><path d="M6 3h8l4 4v14H6Z" /><path d="M14 3v4h4M9 12h6M9 16h6" /></svg>;
    case 'bell': return <svg {...p}><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4Z" /><path d="M10 20a2 2 0 0 0 4 0" /></svg>;
    case 'plus': return <svg {...p}><path d="M12 5v14M5 12h14" /></svg>;
    case 'clock': return <svg {...p}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>;
    case 'shield': return <svg {...p}><path d="M12 3 20 6v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6Z" /></svg>;
    case 'building': return <svg {...p}><path d="M4 21V4h10v17M14 9h6v12M8 8h2M8 12h2M8 16h2M17 13h1M17 17h1M2 21h20" /></svg>;
    case 'bulb': return <svg {...p}><path d="M9 18h6M10 21h4" /><path d="M12 3a6 6 0 0 0-3.5 10.9V16h7v-2.1A6 6 0 0 0 12 3Z" /></svg>;
    case 'star': return <svg {...p}><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z" /></svg>;
    case 'user': return <svg {...p}><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg>;
    case 'chevron': return <svg {...p}><path d="m9 6 6 6-6 6" /></svg>;
    case 'save': return <svg {...p}><path d="M5 3h11l3 3v15H5Z" /><path d="M8 3v5h7M8 21v-7h8v7" /></svg>;
    case 'compass': return <svg {...p}><circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2 5-5 2 2-5Z" /></svg>;
    case 'trend': return <svg {...p}><path d="m3 17 6-6 4 4 8-8" /><path d="M15 7h6v6" /></svg>;
    case 'hub': return <svg {...p}><path d="M12 3v4M12 17v4M3 12h4M17 12h4" /><circle cx="12" cy="12" r="4" /></svg>;
  }
}

export function Avatar({ person }: { person?: Person }) {
  return <span className="avatar" aria-hidden="true">{person?.initials ?? '?'}</span>;
}

export function PersonLine({ id, suffix }: { id?: string; suffix?: ReactNode }) {
  const { person } = useStore();
  const p = person(id);
  if (!p) return <span className="muted">Ingen ännu</span>;
  return <span className="row" style={{ gap: 8 }}><Avatar person={p} /><span>{p.name}{suffix}</span></span>;
}

export function CommitmentChip({ c }: { c: Commitment }) {
  if (c.status === 'klart') return <span className="chip chip-good">✓ Klart</span>;
  if (c.status === 'avbrutet') return <span className="chip">✕ Avbrutet</span>;
  if (!c.ownerId) return <span className="chip chip-dashed">○ Föreslaget, ingen ägare ännu</span>;
  if (c.status === 'pagar') return <span className="chip chip-action">▶ Pågår</span>;
  return <span className="chip chip-good">✓ Bekräftat</span>;
}

export function HandoverChip({ h, explain = true }: { h: Handover; explain?: boolean }) {
  if (isUnanswered(h)) return <span className="chip chip-wait">{explain ? <Term id="paminnelse">… Obesvarad, fristen har passerat</Term> : '… Obesvarad, fristen har passerat'}</span>;
  const cls = h.status === 'bekraftad' || h.status === 'klar' ? 'chip-good' : h.status === 'skickad' ? 'chip-wait' : h.status === 'tillbakalamnad' ? 'chip' : 'chip-wait';
  const prefix = h.status === 'bekraftad' || h.status === 'klar' ? '✓ ' : h.status === 'skickad' ? '… ' : '';
  return <span className={`chip ${cls}`}>{prefix}{explain && h.status !== 'klar' ? <Term id={h.status}>{HANDOVER_LABEL[h.status]}</Term> : HANDOVER_LABEL[h.status]}</span>;
}

/** Tipstrappan: tips → förklaring → metodkort → kunskapsgrund. */
/** Högst ett tips per vy: det första tipset i vyn visas helt, övriga som en kort rad. */
const TipSlot = createContext<{ active: string | null; claim: (k: string) => void; release: (k: string) => void } | null>(null);
export function TipSlotProvider({ children }: { children: ReactNode }) {
  const [queue, setQueue] = useState<string[]>([]);
  const claim = useCallback((k: string) => setQueue((q) => (q.includes(k) ? q : [...q, k])), []);
  const release = useCallback((k: string) => setQueue((q) => q.filter((x) => x !== k)), []);
  return <TipSlot.Provider value={{ active: queue[0] ?? null, claim, release }}>{children}</TipSlot.Provider>;
}

export function TipCard({ methodId, context, apply }: { methodId: string; context: string; apply?: { label: string; onClick: () => void } }) {
  const { prefs, setPrefs, me, db } = useStore();
  // Stöd som trappas ned: mer handledning första gången, mindre när personen har gjort det förut eller är van.
  const level = supportLevel(prefs, methodId, me ? exploredMethods(db, me.id, Object.keys(prefs.practice)).has(methodId) : false);
  const [step, setStep] = useState(level === 'mycket' ? 2 : 1);
  const [open, setOpen] = useState(false);
  const m = methodById(methodId);
  const key = `${methodId}:${context}`;
  const tips = effectiveTips(prefs);
  const slot = useContext(TipSlot);
  const visible = !!m && tips !== 'av' && !prefs.dismissedTips.includes(key) && !hidesTipFor(prefs, methodId);
  const claim = slot?.claim, release = slot?.release;
  useEffect(() => {
    if (!visible || !claim || !release) return;
    claim(key);
    return () => release(key);
  }, [visible, key, claim, release]);
  if (!m || !visible) return null;
  const secondary = !!slot && slot.active !== null && slot.active !== key;
  if ((tips === 'fa' || level === 'minimalt' || secondary) && !open) {
    return <button className="btn btn-small btn-ghost" style={{ alignSelf: 'flex-start', color: 'var(--action)' }} onClick={() => setOpen(true)}>Visa tips: {m.action.toLowerCase()}</button>;
  }
  const fb = prefs.tipFeedback[key];
  return (
    <aside className="card card-tight" aria-label="Tips" style={{ borderColor: '#C8DAF1' }}>
      <div className="row between" style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}>
        <span className="eyebrow" style={{ color: 'var(--action)' }}>Tips · {m.action}</span>
        {me && <button className="btn btn-ghost btn-small" aria-label="Dölj tipset" onClick={() => setPrefs({ dismissedTips: [...prefs.dismissedTips, key] })}><Icon name="x" size={18} /></button>}
      </div>
      <p style={{ fontWeight: 600, fontSize: 16, marginTop: 6 }}>{m.tip}</p>
      {apply && <button className="btn btn-small btn-primary" style={{ marginTop: 10 }} onClick={apply.onClick}>{apply.label}</button>}
      {me && level === 'mycket' && step === 2 && <p className="xs muted" style={{ marginTop: 6 }}>Mer stöd visas första gången du gör det här. Du kan ange din erfarenhet i profilen.</p>}
      {step >= 2 && <p className="small" style={{ marginTop: 8 }}>{m.why}</p>}
      {step >= 3 && <p className="small" style={{ marginTop: 8 }}><Link to={`/metod/${m.id}`}>Öppna metodkortet med övning och mall</Link></p>}
      {step >= 4 && <ul className="small" style={{ marginTop: 8, paddingLeft: 18 }}>{m.evidence.map((e, i) => <li key={i}>{e.url ? <a href={e.url} target="_blank" rel="noreferrer">{e.text}</a> : e.text}</li>)}</ul>}
      <div className="row between" style={{ marginTop: 12 }}>
        {step < 4 ? <button className="btn btn-small" onClick={() => setStep(step + 1)}>{['', 'Varför?', 'Visa övning', 'Forskningen bakom'][step]}</button> : <span />}
        {me && (
          <span className="row xs muted" style={{ gap: 6 }}>
            Hjälpte det?
            <button className="btn btn-small" aria-pressed={fb === 'upp'} aria-label="Ja" onClick={() => setPrefs({ tipFeedback: { ...prefs.tipFeedback, [key]: 'upp' } })}><Icon name="up" size={16} /></button>
            <button className="btn btn-small" aria-pressed={fb === 'ned'} aria-label="Nej" onClick={() => setPrefs({ tipFeedback: { ...prefs.tipFeedback, [key]: 'ned' } })}><Icon name="down" size={16} /></button>
          </span>
        )}
      </div>
    </aside>
  );
}

export function DateText({ iso, day }: { iso?: string; day?: boolean }) {
  return <>{formatDate(iso, day)}</>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}
