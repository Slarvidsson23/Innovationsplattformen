import { Link } from 'react-router-dom';
import { useStore } from '../store/StoreContext';
import { RISK_LABEL, risksFor } from '../domain/risks';
import { coordinatorId } from '../domain/access';
import { situation } from '../domain/situation';
import { formatDateTime } from '../domain/util';
import { Empty } from '../components/ui';

export default function Coordination() {
  const { db, me, person } = useStore();
  if (!me?.isCoordinator) {
    return <div className="page page-narrow"><h1 className="h1">Samordning</h1><p className="lead">Den här sidan är för mottagning och stödsamordnare. Logga in som Erik Nord för att se den.</p></div>;
  }
  const inflow = db.needs.filter((n) => n.status === 'inskickat');
  const mineCoordinated = db.needs.filter((n) => coordinatorId(n) === me.id);
  const risks = mineCoordinated.flatMap((n) => risksFor(n));
  const counts = risks.reduce<Record<string, number>>((acc, r) => ({ ...acc, [r.kind]: (acc[r.kind] ?? 0) + 1 }), {});

  return (
    <div className="page stack-lg">
      <div>
        <h1 className="h1">Samordning</h1>
        <p className="lead">Du äger överlämningarna, aldrig sakfrågorna. Gå igenom listan i veckans genomgång.</p>
      </div>

      <section className="stack" aria-labelledby="inflode">
        <h2 id="inflode" className="h2">Inflöde</h2>
        {inflow.length === 0 ? <Empty>Inga nya behov.</Empty> : inflow.map((n) => (
          <Link key={n.id} to={`/behov/${n.id}`} className="card card-tight card-link row between">
            <div><p style={{ fontWeight: 600 }}>{n.title}</p><p className="small muted">{person(n.authorId)?.name}, {n.unit || person(n.authorId)?.unit} · skickat {formatDateTime(n.submittedAt)}</p></div>
            <span className="btn btn-small btn-primary">Lämna besked</span>
          </Link>
        ))}
      </section>

      <section className="stack" aria-labelledby="mellan">
        <h2 id="mellan" className="h2">Frågor som behöver besked</h2>
        {risks.length > 0 && (
          <div className="grid">
            {Object.entries(counts).map(([k, v]) => <div key={k} className="card card-tight"><p style={{ fontSize: 28, fontWeight: 700 }}>{v}</p><p className="small muted">{RISK_LABEL[k as keyof typeof RISK_LABEL]}</p></div>)}
          </div>
        )}
        {risks.length === 0 ? <Empty>Allt har en ägare och inget väntar på besked.</Empty> : risks.map((r, i) => (
          <Link key={i} to={`/behov/${r.needId}`} className="card card-tight card-link row">
            <span className="chip chip-wait">{RISK_LABEL[r.kind]}</span>
            <div style={{ flex: '1 1 300px' }}><p style={{ fontWeight: 600 }}>{r.text}</p><p className="small muted">{r.needTitle}{r.responsibleId ? ` · ansvarig: ${person(r.responsibleId)?.name}` : ''}</p></div>
          </Link>
        ))}
      </section>

      <section className="stack" aria-labelledby="portfolj">
        <h2 id="portfolj" className="h2">Behov du samordnar</h2>
        <div className="grid">
          {mineCoordinated.map((n) => (
            <Link key={n.id} to={`/behov/${n.id}`} className="card card-tight card-link">
              <p className="eyebrow">{situation(n)}</p>
              <p style={{ fontWeight: 600, marginTop: 6 }}>{n.title}</p>
              <p className="small muted" style={{ marginTop: 4 }}>{n.unit}</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
