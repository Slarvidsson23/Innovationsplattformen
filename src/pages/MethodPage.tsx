import { LearnNav } from '../components/SubNav';
import { Link, useParams } from 'react-router-dom';
import { METHOD_PHASE, PHASES, methodById } from '../content/methods';
import { useStore } from '../store/StoreContext';
import { roleOf } from '../domain/access';
import { printOrCopy } from '../components/ResetButton';

export default function MethodPage() {
  const { id = '' } = useParams();
  const m = methodById(id);
  const { db, me } = useStore();
  if (!m) return <div className="page"><h1 className="h1">Metoden finns inte</h1></div>;
  return (
    <div className="page page-narrow stack-lg">
      <LearnNav />
      <Link to="/stod#metoder" className="small">← Alla metoder</Link>
      <div>
        <p className="eyebrow">Metodkort</p>
        <h1 className="h1" style={{ marginTop: 6 }}>{m.action}</h1>
        <p className="lead">Hjälper er att ta reda på: {m.answers}</p>
      </div>
      {METHOD_PHASE[m.id] && (
        <section className="card card-tight stack" aria-label="Används när">
          <p className="small"><strong>{PHASES.find((p) => p.id === METHOD_PHASE[m.id].phase)?.label}:</strong> {METHOD_PHASE[m.id].moment}.</p>
          {me && (() => {
            const mine = db.needs.filter((n) => n.status === 'pagar' && roleOf(n, me.id));
            return mine.length ? <div className="row" style={{ gap: 6 }}><span className="small">Använd i:</span>{mine.map((n) => <Link key={n.id} className="btn btn-small" to={`/behov/${n.id}?till=${METHOD_PHASE[m.id].anchor}`}>{n.title}</Link>)}</div> : null;
          })()}
        </section>
      )}
      <section className="card card-tint stack"><p className="eyebrow" style={{ color: 'var(--action-ink)' }}>1 · Tips</p><p style={{ fontSize: 18, fontWeight: 600 }}>{m.tip}</p></section>
      <section className="card stack"><p className="eyebrow">2 · Varför det hjälper</p><p>{m.why}</p></section>
      <section className="card stack"><p className="eyebrow">3 · Övning</p><ol className="stack" style={{ margin: 0, paddingLeft: 20 }}>{m.exercise.map((x) => <li key={x}>{x}</li>)}</ol>
        <p className="eyebrow" style={{ marginTop: 8 }}>Mall</p>
        <div className="grid">{m.template.map((x) => <div key={x} className="card card-tight"><p className="small" style={{ fontWeight: 600 }}>{x}</p><div style={{ height: 40 }} /></div>)}</div>
        <button className="btn no-print" style={{ alignSelf: 'flex-start' }} onClick={() => printOrCopy([m.action, ...m.template.map((t) => `${t}:`)].join('\n'), () => {})}>Skriv ut eller kopiera mallen</button>
      </section>
      <section className="card stack"><p className="eyebrow">4 · Kunskapsgrund</p><ul style={{ margin: 0, paddingLeft: 20 }}>{m.evidence.map((e, i) => <li key={i}>{e.url ? <a href={e.url} target="_blank" rel="noreferrer">{e.text}</a> : e.text}</li>)}</ul>
        <p className="small muted">Så följer vi upp att metoden hjälper: {m.follows}</p></section>
    </div>
  );
}
