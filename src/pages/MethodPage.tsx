import { Link, useParams } from 'react-router-dom';
import { methodById } from '../content/methods';
import { printOrCopy } from '../components/ResetButton';

export default function MethodPage() {
  const { id = '' } = useParams();
  const m = methodById(id);
  if (!m) return <div className="page"><h1 className="h1">Metoden finns inte</h1></div>;
  return (
    <div className="page page-narrow stack-lg">
      <Link to="/stod#metoder" className="small">← Alla metoder</Link>
      <div>
        <p className="eyebrow">Metodkort</p>
        <h1 className="h1" style={{ marginTop: 6 }}>{m.action}</h1>
        <p className="lead">Hjälper er att ta reda på: {m.answers}</p>
      </div>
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
