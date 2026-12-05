import { LearnNav } from '../components/SubNav';
import { supportCatalog } from '../domain/content';
import { Link } from 'react-router-dom';
import { useStore } from '../store/StoreContext';
import { useCallback, useMemo, useState, type CSSProperties } from 'react';
import { FilterBar, SectionHead, Tag, useFacets, useViewState } from '../components/kit';
import { tagStyle } from '../content/tags';
import { Icon } from '../components/ui';
import type { SupportActor } from '../domain/types';

/** Situationer som stödkatalogen ordnas efter, i stället för efter organisation (designdokumentet 7.2). */
const SITUATIONS = ['Förstå och pröva', 'System och data', 'Regler och sekretess', 'Pengar och inköp', 'Människor och kommunikation', 'Kvalitet och forskning', 'Säkerhet'];
const SITUATION: Record<string, string[]> = {
  innovation: ['Förstå och pröva'], verksamhetsutveckling: ['Förstå och pröva'], kvalitet: ['Kvalitet och forskning', 'Förstå och pröva'],
  system: ['System och data'], ai: ['System och data', 'Förstå och pröva'], dataskydd: ['Regler och sekretess', 'System och data'],
  sakerhet: ['Säkerhet', 'System och data'], juridik: ['Regler och sekretess'], inkop: ['Pengar och inköp'], ekonomi: ['Pengar och inköp'],
  hr: ['Människor och kommunikation'], kommunikation: ['Människor och kommunikation'], forskning: ['Kvalitet och forskning'], arkiv: ['Regler och sekretess'],
};
import { METHODS, METHOD_PHASE, PHASES } from '../content/methods';
import { LENS_LABEL } from '../domain/adapt';
import type { RoleLens } from '../domain/types';
import { exploredMethods } from '../domain/engagement';
import { BESKED } from '../domain/besked';

export default function Support() {
  const { db, me, prefs } = useStore();
  const explored = me && prefs.gamification ? exploredMethods(db, me.id, Object.keys(prefs.practice)) : undefined;
  const [role, setRole] = useState<'' | RoleLens>('');
  const shownMethods = METHODS.filter((m) => !role || m.for.includes(role));
  const [state, set] = useViewState('stod', { q: '', sel: {}, sort: '', group: 'ingen', view: 'kort' });
  const defs = useMemo(() => [
    { id: 'sit', label: 'Jag behöver hjälp med', icon: 'compass' as const, get: (a: SupportActor) => SITUATION[a.id] ?? [], order: SITUATIONS, color: true },
    { id: 'plats', label: 'Var i regionen', icon: 'building' as const, get: (a: SupportActor) => [a.placement?.startsWith('Vårdförvaltningarna') ? 'Vårdförvaltningarna' : a.placement?.includes('ledningskontoret') || a.placement?.startsWith('Ledningskontoret') ? 'Ledningskontoret' : 'Förvaltningarna'] },
  ], []);
  const text = useCallback((a: SupportActor) => `${a.name} ${a.placement ?? ''} ${a.helpsWith} ${a.requires} ${(SITUATION[a.id] ?? []).join(' ')}`, []);
  const { shown, facets } = useFacets(supportCatalog(db), state, defs, text);
  return (
    <div className="page stack-lg">
      <LearnNav />
      <div>
        <h1 className="h1">Stöd och metoder</h1>
        <p className="lead">Se vem som kan hjälpa till med vad, och lär dig metoder som andra i regionen använder.</p>
      </div>
      <div className="grid">
        <Link to="/stodformer" className="card card-link row" style={{ gap: 12 }}><Icon name="flag" size={24} color="var(--action)" /><span><b>Vilket stöd kan vi få?</b><br /><span className="small muted">Vägledning, vägvisning, överlämning, coachning och de andra stödformerna förklarade.</span></span></Link>
        <Link to="/kurser" className="card card-link row" style={{ gap: 12 }}><Icon name="medal" size={24} color="var(--action)" /><span><b>Korta kurser</b><br /><span className="small muted">Lär dig arbetssättet på 15–30 minuter per kurs.</span></span></Link>
        <Link to="/verktyg" className="card card-link row" style={{ gap: 12 }}><Icon name="grid" size={24} color="var(--action)" /><span><b>Verktyg</b><br /><span className="small muted">Problemformulering, intressentkarta, fem varför, prioritering och fler.</span></span></Link>
      </div>

      <section className="stack" aria-labelledby="stod">
        <SectionHead id="stod" icon="users" title="Vem kan hjälpa till" sub="Välj vad du behöver hjälp med. Varje funktion visar var den finns i regionen och vad som krävs av er." />
        <FilterBar label="Filtrera stödfunktioner" state={state} set={set} facets={facets} total={supportCatalog(db).length} shown={shown.length} placeholder="Sök, till exempel upphandling, personuppgifter eller test" />
        <div className="grid stagger">
          {shown.map((s) => (
            <article key={s.id} className="card stack ncard" style={tagStyle(SITUATION[s.id]?.[0] ?? s.id) as CSSProperties}>
              <div><h3 className="h3" style={{ fontSize: '1.15rem' }}>{s.name}</h3>{s.placement && <p className="xs muted"><Icon name="building" size={12} /> {s.placement}</p>}</div>
              <p className="small">{s.helpsWith}</p>
              <span className="row" style={{ gap: 4 }}>{(SITUATION[s.id] ?? []).map((x) => <Tag key={x} value={x} />)}</span>
              <dl className="small" style={{ margin: 0 }}>
                <dt className="xs muted">Hur länge</dt><dd style={{ margin: '0 0 6px' }}>{s.duration}</dd>
                <dt className="xs muted">Det krävs av er</dt><dd style={{ margin: '0 0 6px' }}>{s.requires}</dd>
                <dt className="xs muted">Kontakt</dt><dd style={{ margin: 0 }}>{me ? (db.people.filter((p) => p.supportActorId === s.id).map((p) => p.name).join(', ') || 'Ingen kontaktperson just nu') : 'Via behovsguiden. Namn på kontaktpersoner visas när du är inloggad.'}</dd>
              </dl>
            </article>
          ))}
        </div>
      </section>

      <section className="stack" id="metoder" aria-labelledby="met">
        <div className="row between">
          <div><h2 id="met" className="h2">Metodbanken</h2><p className="small muted">Metoderna efter var i arbetet de hjälper. Varje kort har tips, övning, mall och kunskapsgrund.{explored ? ' Metoder du ännu inte använt visas som outforskade.' : ''}</p></div>
          <div className="field" style={{ minWidth: 220 }}>
            <label htmlFor="roll-filter">Visa för</label>
            <select id="roll-filter" className="input" value={role} onChange={(e) => setRole(e.target.value as '' | RoleLens)}>
              <option value="">Alla roller</option>
              {(Object.keys(LENS_LABEL) as RoleLens[]).map((k) => <option key={k} value={k}>{LENS_LABEL[k].title}</option>)}
            </select>
          </div>
        </div>
        <div className="discovery" role="list" aria-label="Upptäcktskartan">
          {PHASES.map((ph, i) => (
            <div key={ph.id} className="discovery-col" role="listitem">
              <div className="discovery-head"><span className="discovery-num">{i + 1}</span><div><b>{ph.label}</b><span>{ph.question}</span></div></div>
              {shownMethods.filter((m) => METHOD_PHASE[m.id]?.phase === ph.id).map((m) => (
                <Link key={m.id} to={`/metod/${m.id}`} className={`card card-tight card-link ${explored && !explored.has(m.id) ? 'unexplored' : ''}`} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <span style={{ fontWeight: 700 }}>{m.action}</span>
                  {explored && <span className={`xs ${explored.has(m.id) ? '' : 'muted'}`} style={{ fontWeight: 600, color: explored.has(m.id) ? 'var(--good-ink)' : undefined }}>{explored.has(m.id) ? '✓ Du har använt den' : 'Outforskad'}</span>}
                  <span className="xs muted">{METHOD_PHASE[m.id]?.moment}</span>
                </Link>
              ))}
            </div>
          ))}
        </div>
      </section>

      <section className="card stack" aria-labelledby="besked">
        <h2 id="besked" className="h2">Vilka besked du kan få</h2>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Besked</th><th>När</th><th>Vad ni får</th><th>Vem äger nästa steg</th></tr></thead>
            <tbody>{BESKED.map((b) => <tr key={b.type}><td><strong>{b.label}</strong></td><td>{b.when}</td><td>{b.gets}</td><td>{b.owner}</td></tr>)}</tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
