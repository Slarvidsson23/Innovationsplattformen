import { useCallback, useEffect, useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { FilterBar, PageHeader, Tag, useFacets, useViewState } from '../components/kit';
import { Icon } from '../components/ui';
import { AREA_LABEL, STYRDOKUMENT, type Styrdokument } from '../content/styrdokument';

/** Styrdokumenten som tjänsten vilar på, och var i verktyget de följs. */
export default function StyrdokumentPage() {
  const [state, set] = useViewState('styrdokument', { q: '', sel: {}, sort: 'relevans', group: 'ingen', view: 'kort' });
  const { hash } = useLocation();
  const defs = useMemo(() => [
    { id: 'omrade', label: 'Område', icon: 'tag' as const, get: (d: Styrdokument) => d.areas, labelOf: (v: string) => AREA_LABEL[v as keyof typeof AREA_LABEL] ?? v, color: true },
    { id: 'typ', label: 'Typ', icon: 'doc' as const, get: (d: Styrdokument) => [d.kind] },
    { id: 'beslut', label: 'Beslutat av', icon: 'building' as const, get: (d: Styrdokument) => [d.decidedBy] },
  ], []);
  const text = useCallback((d: Styrdokument) => `${d.title} ${d.kind} ${d.decidedBy} ${(d.says ?? []).join(' ')} ${d.inTool.map((x) => x.text).join(' ')}`, []);
  const { shown, facets } = useFacets(STYRDOKUMENT, state, defs, text);
  const sorted = [...shown].sort((a, b) => state.sort === 'ar' ? b.year - a.year : state.sort === 'titel' ? a.title.localeCompare(b.title, 'sv') : Number(b.read) - Number(a.read));
  useEffect(() => { const id = hash.replace('#', ''); if (id) window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80); }, [hash]);

  return (
    <div className="page stack-lg">
      <PageHeader eyebrow="Styrning" icon="doc" title="Styrdokumenten bakom tjänsten"
        lead="Processer, utveckling och innovation ska vara en del av regionens styrning. Här ser du vilka dokument tjänsten bygger på och var i verktyget de följs."
        primary={<Link to="/process" className="btn btn-primary"><Icon name="route" size={18} /> Se processen</Link>} />
      <p className="small card card-tight card-wait"><b>Läsanvisning.</b> Innovationsstrategin är genomläst och citeras i sammandrag. För övriga dokument anges beslut och diarienummer, och kopplingen till verktyget är en tolkning som bör stämmas av med dokumentansvarig direktör.</p>
      <FilterBar label="Filtrera styrdokument" state={state} set={set} facets={facets} total={STYRDOKUMENT.length} shown={shown.length}
        placeholder="Sök i titel och innehåll" sorts={[['relevans', 'Genomlästa först'], ['ar', 'Nyast först'], ['titel', 'Titel A–Ö']]} />
      <div className="stack stagger">
        {sorted.map((d) => (
          <article key={d.id} id={d.id} className={`card stack ${d.read ? 'goal' : ''}`} style={{ scrollMarginTop: 20 }}>
            <div className="row between" style={{ alignItems: 'flex-start' }}>
              <div className="stack" style={{ gap: 4, flex: '1 1 420px' }}>
                <span className="eyebrow">{d.kind} · {d.decidedBy} · {d.year}{d.dnr ? ` · ${d.dnr}` : ''}</span>
                <h2 className="h2">{d.title}</h2>
              </div>
              <span className="row" style={{ gap: 4 }}>{d.areas.map((a) => <Tag key={a} value={a} label={AREA_LABEL[a]} />)}</span>
            </div>
            {d.says && (
              <div className="stack" style={{ gap: 6 }}>
                <span className="xs muted" style={{ fontWeight: 700 }}>Det dokumentet säger, i sammandrag</span>
                <ul style={{ margin: 0, paddingLeft: 20 }} className="stack">{d.says.map((x) => <li key={x}><i>{x}</i></li>)}</ul>
              </div>
            )}
            <div className="stack" style={{ gap: 6 }}>
              <span className="xs muted" style={{ fontWeight: 700 }}>Så följer verktyget det</span>
              <div className="row" style={{ gap: 8 }}>{d.inTool.map((x) => <Link key={x.text} to={x.to} className="btn btn-small"><Icon name="arrow" size={14} />{x.text}</Link>)}</div>
            </div>
            {d.url ? <a className="link-tertiary" href={d.url} target="_blank" rel="noreferrer">Läs dokumentet hos Region Uppsala <Icon name="link" size={14} /></a> : <span className="tertiary">Finns i regionens dokumentregister.</span>}
          </article>
        ))}
      </div>
    </div>
  );
}
