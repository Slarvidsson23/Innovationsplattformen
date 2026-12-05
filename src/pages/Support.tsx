import { LearnNav } from '../components/SubNav';
import { Link } from 'react-router-dom';
import { useStore } from '../store/StoreContext';
import { useState } from 'react';
import { METHODS, METHOD_PHASE, PHASES } from '../content/methods';
import { LENS_LABEL } from '../domain/adapt';
import type { RoleLens } from '../domain/types';
import { exploredMethods } from '../domain/engagement';
import { BESKED } from '../domain/besked';

export default function Support() {
  const { db, me, prefs } = useStore();
  const explored = me && prefs.gamification ? exploredMethods(db, me.id, Object.keys(prefs.practice)) : undefined;
  const [role, setRole] = useState<'' | RoleLens>('');
  const shown = METHODS.filter((m) => !role || m.for.includes(role));
  return (
    <div className="page stack-lg">
      <LearnNav />
      <div>
        <h1 className="h1">Stöd och metoder</h1>
        <p className="lead">Se vem som kan hjälpa till med vad, och lär dig metoder som andra i regionen använder.</p>
      </div>

      <section className="stack" aria-labelledby="stod">
        <h2 id="stod" className="h2">Vem kan hjälpa till</h2>
        <div className="grid">
          {db.supportActors.map((s) => (
            <article key={s.id} className="card stack">
              <div><h3 style={{ fontSize: 18 }}>{s.name}</h3>{s.placement && <p className="xs muted">{s.placement}</p>}</div>
              <p className="small">{s.helpsWith}</p>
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
              {shown.filter((m) => METHOD_PHASE[m.id]?.phase === ph.id).map((m) => (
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
