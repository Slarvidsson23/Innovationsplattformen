// Gemensamma byggstenar för informationshierarkin: sidhuvud, taggar, sektionsrubriker,
// filterfält för stora mängder, processkarta och medaljer.
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Icon, type IconName } from './ui';
import { useStore } from '../store/StoreContext';
import { tagStyle } from '../content/tags';
import { LANE_LABEL, STEPS, type Lane, type ProcessStep } from '../content/process';

/* ---------- Sidhuvud: en primär handling, sekundära bredvid, metadata som tertiär nivå ---------- */
export function PageHeader({ eyebrow, icon, title, lead, primary, secondary, meta, display }: {
  eyebrow?: ReactNode; icon?: IconName; title: ReactNode; lead?: ReactNode; primary?: ReactNode; secondary?: ReactNode; meta?: ReactNode; display?: boolean;
}) {
  return (
    <header className="ph">
      <div className="ph-text">
        {eyebrow && <span className="eyebrow">{icon && <Icon name={icon} size={16} />}{eyebrow}</span>}
        <h1 className={display ? 'display' : 'h1'}>{title}</h1>
        {lead && <p className="lead">{lead}</p>}
      </div>
      {(primary || secondary) && <div className="ph-actions">{secondary}{primary}</div>}
      {meta && <div className="ph-meta">{meta}</div>}
    </header>
  );
}

export function SectionHead({ icon, title, id, aside, sub }: { icon?: IconName; title: ReactNode; id?: string; aside?: ReactNode; sub?: ReactNode }) {
  return (
    <div className="stack" style={{ gap: 4 }}>
      <div className="section-h"><h2 id={id} className="h2">{icon && <Icon name={icon} size={20} color="var(--lilja)" />}{title}</h2>{aside}</div>
      {sub && <p className="small muted">{sub}</p>}
    </div>
  );
}

/* ---------- Färgtaggar ---------- */
export function Tag({ value, label, large, onClick, pressed }: { value: string; label?: ReactNode; large?: boolean; onClick?: () => void; pressed?: boolean }) {
  const style = tagStyle(value) as CSSProperties;
  const cls = `tag ${large ? 'tag-lg' : ''}`;
  return onClick
    ? <button type="button" className={cls} style={style} onClick={onClick} aria-pressed={pressed}>{label ?? value}</button>
    : <span className={cls} style={style}>{label ?? value}</span>;
}

/* ---------- Filterfält ---------- */
export interface FacetOption { value: string; label: string; count: number; color?: boolean }
export interface Facet { id: string; label: string; icon?: IconName; options: FacetOption[] }
export type Selection = Record<string, string[]>;
export interface ViewState { q: string; sel: Selection; sort: string; group: string; view: string }

/** Filter, sortering, gruppering och vy, sparade per lista i webbläsaren så att de finns kvar nästa gång. */
export function useViewState(key: string, initial: ViewState): [ViewState, (v: Partial<ViewState>) => void] {
  const storageKey = `innovationsplattformen.vy.${key}`;
  const [state, setState] = useState<ViewState>(() => {
    try { const raw = window.localStorage.getItem(storageKey); if (raw) return { ...initial, ...JSON.parse(raw) }; } catch { /* inget sparat */ }
    return initial;
  });
  useEffect(() => { try { window.localStorage.setItem(storageKey, JSON.stringify(state)); } catch { /* lagring saknas */ } }, [state, storageKey]);
  return [state, (v) => setState((s) => ({ ...s, ...v }))];
}

export function FacetMenu({ facet, selected, onToggle }: { facet: Facet; selected: string[]; onToggle: (value: string) => void }) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) ref.current.open = false; };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && ref.current?.open) { ref.current.open = false; ref.current.querySelector('summary')?.focus(); } };
    document.addEventListener('click', close); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('click', close); document.removeEventListener('keydown', esc); };
  }, []);
  return (
    <details ref={ref} className={`facet ${selected.length ? 'on' : ''}`}>
      <summary>{facet.icon && <Icon name={facet.icon} size={16} />}{facet.label}{selected.length > 0 && <b> · {selected.length}</b>}<Icon name="chevron" size={14} /></summary>
      <div className="facet-pop" role="group" aria-label={facet.label}>
        {facet.options.map((o) => (
          <label key={o.value} className={`facet-opt ${o.count === 0 && !selected.includes(o.value) ? 'zero' : ''}`}>
            <input type="checkbox" checked={selected.includes(o.value)} onChange={() => onToggle(o.value)} />
            {o.color ? <span className="dot" style={tagStyle(o.value) as CSSProperties} /> : null}
            <span>{o.label}</span><span className="count">{o.count}</span>
          </label>
        ))}
      </div>
    </details>
  );
}

export function FilterBar({ state, set, facets, sorts, groups, views, total, shown, placeholder, label, saveKey }: {
  state: ViewState; set: (v: Partial<ViewState>) => void; facets: Facet[]; sorts?: [string, string][]; groups?: [string, string][];
  views?: [string, string, IconName][]; total: number; shown: number; placeholder: string; label: string;
  /** Med en nyckel kan personen spara vyn med ett namn och hoppa tillbaka till den. */
  saveKey?: string;
}) {
  const active = facets.flatMap((f) => (state.sel[f.id] ?? []).map((v) => ({ f, v, label: f.options.find((o) => o.value === v)?.label ?? v })));
  const toggle = (fid: string, v: string) => {
    const cur = state.sel[fid] ?? [];
    set({ sel: { ...state.sel, [fid]: cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v] } });
  };
  return (
    <section className="fbar" aria-label={label}>
      <div className="fbar-row">
        <label className="fbar-search"><Icon name="search" size={18} color="var(--lilja)" /><span className="sr-only">Sök</span>
          <input type="search" value={state.q} placeholder={placeholder} onChange={(e) => set({ q: e.target.value })} />
        </label>
        {views && (
          <div className="seg2" role="group" aria-label="Visa som">
            {views.map(([id, l, icon]) => <button key={id} type="button" aria-pressed={state.view === id} onClick={() => set({ view: id })}><Icon name={icon} size={16} /><span>{l}</span></button>)}
          </div>
        )}
      </div>
      <div className="fbar-row">
        <span className="xs muted" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Icon name="filter" size={14} /> Filtrera</span>
        {facets.map((f) => <FacetMenu key={f.id} facet={f} selected={state.sel[f.id] ?? []} onToggle={(v) => toggle(f.id, v)} />)}
        <span style={{ flex: 1 }} />
        {sorts && (
          <label className="fbar-select"><Icon name="sort" size={14} /> Sortera
            <select value={state.sort} onChange={(e) => set({ sort: e.target.value })}>{sorts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          </label>
        )}
        {groups && (
          <label className="fbar-select"><Icon name="layers" size={14} /> Gruppera
            <select value={state.group} onChange={(e) => set({ group: e.target.value })}>{groups.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          </label>
        )}
      </div>
      {saveKey && <SavedViews saveKey={saveKey} state={state} set={set} />}
      <div className="fbar-row" aria-live="polite">
        <span className="result-count"><b>{shown}</b> av {total}</span>
        {active.length > 0 && (
          <div className="active-chips">
            {active.map(({ f, v, label: l }) => <button key={f.id + v} type="button" className="achip" onClick={() => toggle(f.id, v)} aria-label={`Ta bort filtret ${f.label}: ${l}`}>{l}<span aria-hidden="true">✕</span></button>)}
            <button type="button" className="btn btn-ghost btn-small" onClick={() => set({ sel: {}, q: '' })}>Rensa alla</button>
          </div>
        )}
      </div>
    </section>
  );
}

/** Räknar alternativ för ett filter utifrån övriga valda filter, så att talen alltid stämmer med det man skulle få. */
export function useFacets<T>(items: T[], state: ViewState, defs: { id: string; label: string; icon?: IconName; get: (x: T) => string[]; labelOf?: (v: string) => string; order?: string[]; color?: boolean }[], text: (x: T) => string) {
  return useMemo(() => {
    const words = state.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const matchText = (x: T) => { const t = text(x).toLowerCase(); return words.every((w) => t.includes(w)); };
    const pass = (x: T, except?: string) => defs.every((d) => d.id === except || !(state.sel[d.id]?.length) || d.get(x).some((v) => state.sel[d.id].includes(v)));
    const shown = items.filter((x) => matchText(x) && pass(x));
    const facets: Facet[] = defs.map((d) => {
      const base = items.filter((x) => matchText(x) && pass(x, d.id));
      const values = d.order ?? [...new Set(items.flatMap(d.get))].sort((a, b) => a.localeCompare(b, 'sv'));
      return { id: d.id, label: d.label, icon: d.icon, options: values.map((v) => ({ value: v, label: d.labelOf?.(v) ?? v, count: base.filter((x) => d.get(x).includes(v)).length, color: d.color })) };
    });
    return { shown, facets };
  }, [items, state, defs, text]);
}

/* ---------- Processkarta ---------- */
export function ProcessMap({ current, counts, selected, onSelect, linkTo, compact, label = 'Tjänstens process', legend }: {
  current?: ProcessStep; counts?: Partial<Record<ProcessStep, number>>; selected?: ProcessStep; onSelect?: (s: ProcessStep) => void;
  linkTo?: (s: ProcessStep) => string; compact?: boolean; label?: string;
  /** Förklaring under kartan. Visas alltid när kartan har siffror, så att det är tydligt vad de betyder. */
  legend?: ReactNode;
}) {
  const ci = current ? STEPS.findIndex((s) => s.id === current) : -1;
  const p = ci < 0 ? 0 : ci / (STEPS.length - 1);
  const tipId = useId().replace(/:/g, '');
  return (
    <nav aria-label={label}>
      <ol className={`pmap ${compact ? 'compact' : ''}`} style={{ '--n': STEPS.length, '--p': p } as CSSProperties}>
        <span className="bar" aria-hidden="true" />
        {STEPS.map((s, i) => {
          const cls = `pnode ${i < ci ? 'done' : ''} ${i === ci ? 'cur' : ''} ${selected === s.id ? 'sel' : ''}`;
          const inner = (
            <>
              <span className="pcirc">{counts?.[s.id] ? <span className="pcount" aria-label={`${counts[s.id]} behov i steget`}>{counts[s.id]}</span> : null}<Icon name={s.icon} size={compact ? 18 : 24} /></span>
              <span className="ptext"><span className="plabel">{s.label}</span><span className="pq">{s.question}</span></span>
            </>
          );
          const aria = i === ci ? { 'aria-current': 'step' as const } : {};
          return (
            <li key={s.id} style={{ '--i': i } as CSSProperties} className={`ptip-host ${i < 2 ? 'tip-left' : i > STEPS.length - 3 ? 'tip-right' : ''}`}>
              {linkTo ? <Link to={linkTo(s.id)} className={cls} aria-describedby={`ptip-${tipId}-${s.id}`} {...aria}>{inner}</Link>
                : <button type="button" className={cls} aria-describedby={`ptip-${tipId}-${s.id}`} aria-pressed={selected === s.id} onClick={() => onSelect?.(s.id)} {...aria}>{inner}</button>}
              {/* Mer information när man håller muspekaren över eller tabbar till steget. */}
              <span role="tooltip" id={`ptip-${tipId}-${s.id}`} className="ptip">
                <b>{s.n}. {s.label}</b>
                <span className="ptip-q">{s.question}</span>
                <span>{s.what}</span>
                <span><b>Leder:</b> {Object.entries(s.lanes).filter(([, v]) => v === 'leder').map(([k]) => LANE_LABEL[k as Lane]).join(', ') || 'Verksamheten'}{Object.entries(s.lanes).some(([, v]) => v === 'stodjer') ? <> · <b>Stödjer:</b> {Object.entries(s.lanes).filter(([, v]) => v === 'stodjer').map(([k]) => LANE_LABEL[k as Lane]).join(', ')}</> : null}</span>
                <span><b>Klart när:</b> {s.done}</span>
                {counts && <span className="ptip-count">{counts[s.id] ?? 0} behov i steget just nu.</span>}
                {(onSelect || linkTo) && <span className="ptip-act">{onSelect ? (selected === s.id ? 'Klicka igen för att visa alla.' : 'Klicka för att visa bara dem.') : 'Klicka för att läsa mer om steget.'}</span>}
              </span>
            </li>
          );
        })}
      </ol>
      {(legend || counts) && (
        <p className="pmap-legend xs">
          <Icon name="bulb" size={14} />
          <span>{legend ?? <>Siffran på en cirkel är antalet behov som är i det steget just nu{onSelect ? <>. <b>Klicka på ett steg</b> för att bara visa de behoven, och klicka igen för att visa alla</> : ''}. Steg utan siffra har inga behov just nu.</>}</span>
        </p>
      )}
    </nav>
  );
}

/* ---------- Medalj ---------- */
const TIER = {
  brons: { a: '#e3a46b', b: '#a8622c', ring: '#7d461d' },
  silver: { a: '#eef0f3', b: '#9aa3ad', ring: '#6b737c' },
  guld: { a: '#ffe08a', b: '#d09a12', ring: '#8f6a06' },
  ingen: { a: '#eeeeee', b: '#bdbdbd', ring: '#9e9e9e' },
} as const;
export type Tier = keyof typeof TIER;

export function MedalSvg({ tier, icon, size = 88, i = 0 }: { tier: Tier; icon: IconName; size?: number; i?: number }) {
  const t = TIER[tier];
  const id = `m-${tier}-${icon}`;
  return (
    <svg className="medal-svg" width={size} height={size * 1.25} viewBox="0 0 80 100" aria-hidden="true" style={{ '--i': i } as CSSProperties}>
      <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={t.a} /><stop offset="1" stopColor={t.b} /></linearGradient></defs>
      <path d="M24 2h12l8 30H32Z" fill="#9e1863" /><path d="M44 2h12L48 32H36Z" fill="#7a1150" />
      <circle cx="40" cy="62" r="32" fill={`url(#${id})`} stroke={t.ring} strokeWidth="3" />
      <circle cx="40" cy="62" r="24" fill="none" stroke="rgba(255,255,255,.55)" strokeWidth="2" strokeDasharray="3 4" />
      <g transform="translate(28 50)"><Icon name={icon} size={24} color={tier === 'silver' || tier === 'ingen' ? '#3d3d3d' : '#3b2400'} /></g>
    </svg>
  );
}

/** Sparade vyer: ett namn på ett filter man använder ofta, till exempel ”Mina som väntar” eller ”Trafik efter fristen”. */
function SavedViews({ saveKey, state, set }: { saveKey: string; state: ViewState; set: (v: Partial<ViewState>) => void }) {
  const { prefs, setPrefs, me } = useStore();
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState('');
  if (!me) return null;
  const list = prefs.savedViews?.[saveKey] ?? [];
  const save = () => {
    if (!name.trim()) return;
    const next = [...list.filter((v) => v.name !== name.trim()), { name: name.trim(), state: { q: state.q, sel: state.sel, sort: state.sort, group: state.group, view: state.view } }];
    setPrefs({ savedViews: { ...(prefs.savedViews ?? {}), [saveKey]: next } }); setName(''); setNaming(false);
  };
  const remove = (n: string) => setPrefs({ savedViews: { ...(prefs.savedViews ?? {}), [saveKey]: list.filter((v) => v.name !== n) } });
  return (
    <div className="fbar-row saved-views" aria-label="Sparade vyer">
      <span className="xs muted" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Icon name="save" size={14} /> Sparade vyer</span>
      {list.map((v) => (
        <span key={v.name} className="saved-view">
          <button type="button" className="btn btn-small" onClick={() => set(v.state)}>{v.name}</button>
          <button type="button" className="btn btn-small btn-ghost" aria-label={`Ta bort vyn ${v.name}`} onClick={() => remove(v.name)}>✕</button>
        </span>
      ))}
      {naming ? (
        <span className="row" style={{ gap: 6 }}>
          <label className="sr-only" htmlFor={`vy-${saveKey}`}>Namn på vyn</label>
          <input id={`vy-${saveKey}`} className="input input-small" value={name} onChange={(e) => setName(e.target.value)} placeholder="Namn, till exempel Trafik efter fristen" onKeyDown={(e) => e.key === 'Enter' && save()} />
          <button type="button" className="btn btn-small btn-primary" disabled={!name.trim()} onClick={save}>Spara</button>
        </span>
      ) : <button type="button" className="btn btn-small btn-ghost" onClick={() => setNaming(true)}>+ Spara den här vyn</button>}
    </div>
  );
}
