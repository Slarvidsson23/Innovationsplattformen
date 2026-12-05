import { useState } from 'react';
import { BackButton } from '../components/navigation';
import { LearnNav } from '../components/SubNav';
import { Link, useParams } from 'react-router-dom';
import { METHOD_PHASE, PHASES, methodById } from '../content/methods';
import { useStore } from '../store/StoreContext';
import { roleOf } from '../domain/access';
import { ShareActions } from '../components/share';
import { Icon } from '../components/ui';
import { TOOLS } from '../content/tools';
import { COURSES } from '../content/courses';

export default function MethodPage() {
  const { id = '' } = useParams();
  const m = methodById(id);
  const { db, me, toast } = useStore();
  const [answer, setAnswer] = useState<number | null>(null);
  if (!m) return <div className="page"><h1 className="h1">Metoden finns inte</h1></div>;
  const phase = METHOD_PHASE[m.id];
  const tool = TOOLS.find((t) => t.method === m.id);
  const courses = COURSES.filter((c) => c.methods.includes(m.id));
  const templateText = m.template.map((t) => `${t}:\n\n`).join('\n');
  return (
    <div className="page stack-lg">
      <LearnNav />
      <BackButton fallback="/metoder" />
      <div className="method-head">
        <p className="eyebrow">Metodkort{phase ? ` · ${PHASES.find((p) => p.id === phase.phase)?.label}` : ''}</p>
        <h1 className="h1" style={{ marginTop: 6 }}>{m.action}</h1>
        <p className="lead">Hjälper er att ta reda på: {m.answers}</p>
        {(m.duration || m.people || m.level) && (
          <ul className="method-meta" aria-label="Översikt">
            {m.duration && <li><Icon name="clock" size={16} /> {m.duration}</li>}
            {m.people && <li><Icon name="users" size={16} /> {m.people}</li>}
            {m.level && <li><Icon name="target" size={16} /> {m.level}</li>}
          </ul>
        )}
      </div>

      <div className="split">
        <div className="stack-lg main">
          <section className="card card-tint stack"><p className="eyebrow" style={{ color: 'var(--action-ink)' }}><Icon name="bulb" size={16} /> Tips</p><p style={{ fontSize: 19, fontWeight: 600 }}>{m.tip}</p></section>
          <section className="card stack"><h2 className="h2" style={{ fontSize: 20 }}>Varför det hjälper</h2><p>{m.why}</p></section>

          <section className="card stack" aria-labelledby="sa-gor">
            <h2 id="sa-gor" className="h2" style={{ fontSize: 20 }}>Så gör ni</h2>
            {m.steps ? (
              <ol className="method-steps">
                {m.steps.map((x, i) => <li key={i}><span className="ms-n" aria-hidden="true">{i + 1}</span><div><b>{x.title}</b><p className="small">{x.text}</p></div></li>)}
              </ol>
            ) : <ol className="stack" style={{ margin: 0, paddingLeft: 20 }}>{m.exercise.map((x) => <li key={x}>{x}</li>)}</ol>}
          </section>

          {m.questions && (
            <section className="card stack"><h2 className="h2" style={{ fontSize: 20 }}>Frågor att ställa</h2>
              <ul className="quote-list">{m.questions.map((q) => <li key={q}>”{q}”</li>)}</ul></section>
          )}

          {m.example && (
            <section className="card stack card-example"><p className="eyebrow">Exempel · {m.example.title}</p><p>{m.example.text}</p><p className="xs muted">Exemplet är påhittat men typiskt för regionen.</p></section>
          )}

          {m.pitfalls && (
            <section className="card stack"><h2 className="h2" style={{ fontSize: 20 }}>Vanliga fallgropar</h2>
              <ul className="pitfalls">{m.pitfalls.map((p) => <li key={p}><Icon name="x" size={16} /> <span>{p}</span></li>)}</ul></section>
          )}

          {m.variants && (
            <section className="card stack"><h2 className="h2" style={{ fontSize: 20 }}>Varianter</h2><ul style={{ margin: 0, paddingLeft: 20 }}>{m.variants.map((v) => <li key={v}>{v}</li>)}</ul></section>
          )}

          <section className="card stack" aria-labelledby="mall">
            <h2 id="mall" className="h2" style={{ fontSize: 20 }}>Mall</h2>
            <div className="grid">{m.template.map((x) => <div key={x} className="card card-tight"><p className="small" style={{ fontWeight: 600 }}>{x}</p><div style={{ height: 40 }} /></div>)}</div>
            <div className="row">
              {tool && <Link className="btn btn-primary" to={`/verktyg/${tool.id}`}><Icon name="grid" size={16} /> Fyll i med verktyget {tool.name}</Link>}
              <ShareActions title={`Mall: ${m.action}`} text={templateText} filename={`Mall ${m.action}.txt`} onMessage={(t, k) => toast(t, k)} compact />
            </div>
          </section>

          <section className="card stack" aria-labelledby="testa-dig">
            <h2 id="testa-dig" className="h2" style={{ fontSize: 20 }}>Testa dig själv</h2>
            <p>{m.quiz.q}</p>
            <div className="stack" role="radiogroup" aria-label={m.quiz.q}>
              {m.quiz.options.map((o, i) => (
                <button key={o} role="radio" aria-checked={answer === i} className={`quiz-opt ${answer !== null ? (i === m.quiz.correct ? 'right' : answer === i ? 'wrong' : '') : ''}`} onClick={() => setAnswer(i)}>{o}</button>
              ))}
            </div>
            {answer !== null && <p className="small" role="status"><b>{answer === m.quiz.correct ? 'Rätt.' : 'Inte riktigt.'}</b> {m.quiz.explain}</p>}
          </section>
        </div>

        <aside className="side stack">
          {phase && (
            <section className="card card-tight stack" aria-label="När metoden används">
              <p className="eyebrow">När</p><p className="small">{phase.moment}.</p>
              {me && (() => {
                const mine = db.needs.filter((n) => n.status === 'pagar' && roleOf(n, me.id)).slice(0, 4);
                return mine.length ? <div className="stack" style={{ gap: 6 }}><span className="xs muted">Använd i ett av dina behov:</span>{mine.map((n) => <Link key={n.id} className="btn btn-small" to={`/behov/${n.id}?till=${phase.anchor}`}>{n.title}</Link>)}</div> : null;
              })()}
            </section>
          )}
          {m.materials && m.materials.length > 0 && <section className="card card-tight stack"><p className="eyebrow">Det här behöver ni</p><ul className="small" style={{ margin: 0, paddingLeft: 18 }}>{m.materials.map((x) => <li key={x}>{x}</li>)}</ul></section>}
          {m.related && m.related.length > 0 && (
            <section className="card card-tight stack"><p className="eyebrow">Passar ihop med</p>
              {m.related.map((r) => { const x = methodById(r); return x ? <Link key={r} to={`/metod/${r}`} className="small">{x.action}</Link> : null; })}
            </section>
          )}
          {courses.length > 0 && (
            <section className="card card-tight stack"><p className="eyebrow">Kurser</p>
              {courses.map((c) => <Link key={c.id} to={`/kurser/${c.id}`} className="small">{c.title} · {c.minutes} min</Link>)}
            </section>
          )}
          <section className="card card-tight stack"><p className="eyebrow">Kunskapsgrund</p><ul className="small" style={{ margin: 0, paddingLeft: 18 }}>{m.evidence.map((e, i) => <li key={i}>{e.url ? <a href={e.url} target="_blank" rel="noreferrer">{e.text}</a> : e.text}</li>)}</ul>
            <p className="xs muted">Så följer vi upp att metoden hjälper: {m.follows}</p></section>
        </aside>
      </div>
    </div>
  );
}
