import { Link } from 'react-router-dom';
import { useStore } from '../store/StoreContext';
import { METHODS } from '../content/methods';
import { BESKED } from '../domain/besked';

export default function Support() {
  const { db, person } = useStore();
  return (
    <div className="page stack-lg">
      <div>
        <h1 className="h1">Stöd och metoder</h1>
        <p className="lead">Se vem som kan hjälpa till med vad, och lär dig metoder som andra i regionen använder.</p>
      </div>

      <section className="stack" aria-labelledby="stod">
        <h2 id="stod" className="h2">Vem kan hjälpa till</h2>
        <div className="grid">
          {db.supportActors.map((s) => (
            <article key={s.id} className="card stack">
              <h3 style={{ fontSize: 18 }}>{s.name}</h3>
              <p className="small">{s.helpsWith}</p>
              <dl className="small" style={{ margin: 0 }}>
                <dt className="xs muted">Hur länge</dt><dd style={{ margin: '0 0 6px' }}>{s.duration}</dd>
                <dt className="xs muted">Det krävs av er</dt><dd style={{ margin: '0 0 6px' }}>{s.requires}</dd>
                <dt className="xs muted">Kontakt</dt><dd style={{ margin: 0 }}>{s.contactPersonIds.map((id) => person(id)?.name).join(', ')}</dd>
              </dl>
            </article>
          ))}
        </div>
      </section>

      <section className="stack" id="metoder" aria-labelledby="met">
        <h2 id="met" className="h2">Metoder</h2>
        <div className="grid">
          {METHODS.map((m) => (
            <Link key={m.id} to={`/metod/${m.id}`} className="card card-link stack">
              <h3 style={{ fontSize: 18 }}>{m.action}</h3>
              <p className="small muted">Hjälper er att ta reda på: {m.answers}</p>
              <p className="small" style={{ fontWeight: 600 }}>{m.tip}</p>
            </Link>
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
