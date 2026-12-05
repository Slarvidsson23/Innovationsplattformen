// Underlag inför test: de fem frågorna och överlämningens fyra fält.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../store/StoreContext';
import type { ExplorationSummary, Need, PrepQuestionId } from '../domain/types';
import { PREP_QUESTIONS, SUMMARY_FIELDS, prepAdvice, prepProgress, summaryChange } from '../domain/exploration';
import { roleOf } from '../domain/access';
import { formatDate } from '../domain/util';
import { Icon, TipCard } from '../components/ui';

/** De fem frågorna före första test. Stöd för omdömet, och den som beslutar om testet står utskriven. */
export function TestPrep({ need: n }: { need: Need }) {
  const { me, person, prepareTest } = useStore();
  const role = roleOf(n, me?.id ?? null);
  const { answered, total, latest } = prepProgress(n);
  const [open, setOpen] = useState(false);
  const [f, setF] = useState<Partial<Record<PrepQuestionId, string>>>(() => ({ ...(latest?.answers ?? {}) }));
  const people = n.participants.map((p) => person(p.personId)).filter((p): p is NonNullable<typeof p> => !!p);
  const [decider, setDecider] = useState(latest?.deciderId ?? n.participants.find((p) => p.role === 'helhetsagare')?.personId ?? '');
  const advice = prepAdvice(latest);
  const canEdit = !!role || !!me?.isCoordinator;
  return (
    <section id="fem-fragor" className="card stack" aria-labelledby="ff-h">
      <div className="row between">
        <div>
          <p className="eyebrow"><Icon name="search" size={16} /> Underlag inför test</p>
          <h2 id="ff-h" className="h2" style={{ marginTop: 4 }}>Fem frågor före första test</h2>
        </div>
        <div className="prep-meter" aria-label={`${answered} av ${total} frågor besvarade`}>
          {PREP_QUESTIONS.map((q) => <span key={q.id} className={(latest?.answers[q.id] ?? '').trim() ? 'on' : ''} />)}
          <span className="xs muted">{answered} av {total}</span>
        </div>
      </div>
      <p className={`small card card-tight ${advice.kind === 'testa' ? 'card-good' : advice.kind === 'utforska' ? 'card-wait' : 'card-tint'}`}>{advice.text}</p>
      {latest && !open && (
        <ol className="prep-list">
          {PREP_QUESTIONS.map((q) => (
            <li key={q.id}>
              <p className="small" style={{ fontWeight: 600 }}>{q.q}</p>
              {latest.answers[q.id] ? <p className="small">{latest.answers[q.id]}</p> : <span className="chip chip-dashed">Öppen fråga</span>}
            </li>
          ))}
        </ol>
      )}
      {latest && !open && <p className="xs muted">{person(latest.deciderId)?.name ?? 'Okänd'} beslutar om testet. Senast ändrat av {person(latest.by)?.name}, {formatDate(latest.at)}.{(n.testPrep?.length ?? 0) > 1 ? ` ${n.testPrep!.length} versioner.` : ''}</p>}
      {canEdit && !open && <button className="btn btn-small" style={{ alignSelf: 'flex-start' }} onClick={() => { setF({ ...(latest?.answers ?? {}) }); setOpen(true); }}>{latest ? 'Fyll på svaren' : 'Svara på frågorna'}</button>}
      {open && (
        <div className="stack">
          {PREP_QUESTIONS.map((q, i) => (
            <div key={q.id} className="field">
              <label htmlFor={`ff-${q.id}`}>{i + 1}. {q.q}</label>
              <textarea id={`ff-${q.id}`} rows={2} value={f[q.id] ?? ''} onChange={(e) => setF({ ...f, [q.id]: e.target.value })} />
              <span className="hint">{q.help} Lämna tomt om ni inte vet ännu.</span>
            </div>
          ))}
          <div className="field" style={{ maxWidth: 360 }}>
            <label htmlFor="ff-beslutar">Vem beslutar om testet?</label>
            <select id="ff-beslutar" className="input" value={decider} onChange={(e) => setDecider(e.target.value)}>
              <option value="">Välj …</option>
              {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div className="row">
            <button className="btn btn-primary" onClick={() => { prepareTest(n.id, f, decider); if (Object.values(f).some((v) => (v ?? '').trim()) && decider) setOpen(false); }}>Spara svaren</button>
            <button className="btn btn-ghost" onClick={() => setOpen(false)}>Avbryt</button>
          </div>
        </div>
      )}
      <TipCard methodId="intervju" context={`${n.id}-femfragor`} />
    </section>
  );
}

/** Överlämningens fyra fält. Den första versionen sparas så att skillnaden syns. */
export function SummaryPanel({ need: n }: { need: Need }) {
  const { me, person, summarize } = useStore();
  const role = roleOf(n, me?.id ?? null);
  const list = n.summaries ?? [];
  const latest = list.at(-1);
  const [open, setOpen] = useState(false);
  const [f, setF] = useState<ExplorationSummary>({ seen: '', interpret: '', unknown: '', propose: '' });
  const change = summaryChange(n);
  const canEdit = !!role || !!me?.isCoordinator;
  return (
    <section id="sammanfattning" className="card stack" aria-labelledby="sum-h">
      <div>
        <p className="eyebrow"><Icon name="arrow" size={16} /> När behovet lämnas över</p>
        <h2 id="sum-h" className="h2" style={{ marginTop: 4 }}>Vad vi vet och inte vet</h2>
        <p className="small muted" style={{ marginTop: 4 }}>Fyra fält som nästa del behöver. Skickas med när stödsamordnaren lämnar över en fråga, om ni vill.</p>
      </div>
      {latest && !open && (
        <div className="summary-grid">
          {SUMMARY_FIELDS.map((x) => <div key={x.id} className={`summary-cell summary-${x.id}`}><p className="xs" style={{ fontWeight: 700 }}>{x.label}</p><p className="small">{latest[x.id]}</p></div>)}
        </div>
      )}
      {latest && !open && <p className="xs muted">Version {list.length}, {person(latest.by)?.name}, {formatDate(latest.at)}.</p>}
      {change.length > 0 && !open && (
        <details className="fold">
          <summary>Vad utforskningen tillförde <span className="chip chip-good" style={{ marginLeft: 8 }}>{change.length} av 4 fält ändrade</span> <span className="chev" aria-hidden="true">›</span></summary>
          <div className="fold-body stack">
            {change.map((c) => (
              <div key={c.field.id} className="stack" style={{ gap: 4 }}>
                <p className="xs" style={{ fontWeight: 700 }}>{c.field.label}</p>
                <p className="small"><span className="xs muted">Först: </span><span className="diff-old">{c.first}</span></p>
                <p className="small diff-new"><span className="xs muted">Nu: </span>{c.latest}</p>
              </div>
            ))}
          </div>
        </details>
      )}
      {canEdit && !open && <button className="btn btn-small" style={{ alignSelf: 'flex-start' }} onClick={() => { setF(latest ? { seen: latest.seen, interpret: latest.interpret, unknown: latest.unknown, propose: latest.propose } : f); setOpen(true); }}>{latest ? 'Revidera' : 'Fyll i de fyra fälten'}</button>}
      {open && (
        <div className="stack">
          <div className="grid">
            {SUMMARY_FIELDS.map((x) => (
              <div key={x.id} className="field"><label htmlFor={`sum-${x.id}`}>{x.label}</label><textarea id={`sum-${x.id}`} rows={3} value={f[x.id]} onChange={(e) => setF({ ...f, [x.id]: e.target.value })} /><span className="hint">{x.help}</span></div>
            ))}
          </div>
          {latest && <p className="xs muted">Den första versionen sparas. Skillnaden visar vad utforskningen tillförde.</p>}
          <div className="row">
            <button className="btn btn-primary" onClick={() => { summarize(n.id, f); if (SUMMARY_FIELDS.every((x) => f[x.id].trim().length >= 3)) setOpen(false); }}>Spara</button>
            <button className="btn btn-ghost" onClick={() => setOpen(false)}>Avbryt</button>
          </div>
        </div>
      )}
    </section>
  );
}

/** Mottagarens bakgrund: det avsändaren valt att skicka med. */
export function HandoverContext({ context }: { context: ExplorationSummary }) {
  return (
    <section className="card card-tight stack" aria-label="Bakgrund från teamet">
      <p className="eyebrow">Bakgrund från teamet</p>
      <div className="summary-grid">
        {SUMMARY_FIELDS.map((x) => <div key={x.id} className={`summary-cell summary-${x.id}`}><p className="xs" style={{ fontWeight: 700 }}>{x.label}</p><p className="small">{context[x.id]}</p></div>)}
      </div>
      <p className="xs muted">Du ser bara det här och din fråga, inte hela behovet. <Link to="/process">Så fungerar en överlämning</Link></p>
    </section>
  );
}
