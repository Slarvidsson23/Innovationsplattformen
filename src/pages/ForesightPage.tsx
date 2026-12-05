// Idékraft och framsyn: utmaningsfrågor från ledningen, signalkort och scenarier.
import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useStore } from '../store/StoreContext';
import type { ExternalSignal, Scenario } from '../domain/types';
import { FORESIGHT_FLOW, NEXT_LABEL, canAskChallenge, challengeReach, scenarioStep } from '../domain/foresight';
import { roleOf } from '../domain/access';
import { signalOutcomes, visibleInOverview } from '../domain/insights';
import { isLedning } from '../domain/org';
import { formatDate } from '../domain/util';
import { Icon } from '../components/ui';
import { FilterBar, PageHeader, useFacets, useViewState, type ViewState } from '../components/kit';
import { LearnNav } from '../components/SubNav';
import { AiButton } from '../components/ai';

type Tab = 'fragor' | 'signaler' | 'scenarier';

export default function ForesightPage() {
  const { tab = 'fragor' } = useParams();
  const nav = useNavigate();
  const { db } = useStore();
  const t = (['fragor', 'signaler', 'scenarier'].includes(tab) ? tab : 'fragor') as Tab;
  const open = (db.challenges ?? []).filter((c) => c.status === 'oppen').length;
  return (
    <div className="page stack-lg">
      <LearnNav />
      <PageHeader eyebrow="Idékraft och framsyn" icon="compass" title="Upptäck vad som förändras"
        lead="En spaning blir användbar när den ändrar en fråga, ett antagande eller ett beslut i en verksamhet. Utgå från ledningens frågor, dela det ni ser och pröva flera möjliga framtider." />
      <ol className="flow" aria-label="Framsynens steg">
        {FORESIGHT_FLOW.map((s, i) => (
          <li key={s.id} className="flow-step"><span className="flow-n" aria-hidden="true">{i + 1}</span><span><b className="small">{s.label}</b><br /><span className="xs muted">{s.text}</span></span></li>
        ))}
      </ol>
      <div role="tablist" aria-label="Framsynens delar" className="lens-tabs">
        {([['fragor', `Utmaningsfrågor${open ? ` (${open})` : ''}`], ['signaler', `Signalkort (${(db.externalSignals ?? []).length})`], ['scenarier', `Scenarier (${(db.scenarios ?? []).length})`]] as [Tab, string][]).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={t === k} className="lens-tab" onClick={() => nav(`/framsyn/${k}`)}>{l}</button>
        ))}
      </div>
      {t === 'fragor' && <Challenges />}
      {t === 'signaler' && <Signals />}
      {t === 'scenarier' && <Scenarios />}
    </div>
  );
}

/* ---------------- Utmaningsfrågor ---------------- */

function Challenges() {
  const { db, me, person, challengeQuestion } = useStore();
  const [f, setF] = useState({ question: '', why: '', horizon: '1–3 år' });
  const [adding, setAdding] = useState(false);
  const [closing, setClosing] = useState<Record<string, string>>({});
  const list = db.challenges ?? [];
  const sorted = [...list].sort((a, b) => Number(a.status === 'stangd') - Number(b.status === 'stangd') || (a.at < b.at ? 1 : -1));
  return (
    <section className="stack" aria-labelledby="utm-h">
      <div className="row between">
        <div>
          <h2 id="utm-h" className="h2">Frågor från ledningen</h2>
          <p className="small muted">Frågor som ledningen och verksamheterna känner igen. Koppla signaler och scenarier till dem, så ser ledningen vad som kommer fram.</p>
        </div>
        {canAskChallenge(me) && !adding && <button className="btn btn-primary" onClick={() => setAdding(true)}><Icon name="plus" size={16} /> Ställ en utmaningsfråga</button>}
      </div>
      {adding && (
        <div className="card stack">
          <div className="field"><label htmlFor="utm-q">Frågan</label><textarea id="utm-q" rows={2} value={f.question} onChange={(e) => setF({ ...f, question: e.target.value })} placeholder="Till exempel: Hur påverkar tätare störningar tillgången till regionens tjänster?" /></div>
          <div className="field"><label htmlFor="utm-why">Vilket beslut förbereder den?</label><textarea id="utm-why" rows={2} value={f.why} onChange={(e) => setF({ ...f, why: e.target.value })} /></div>
          <div className="field" style={{ maxWidth: 220 }}><label htmlFor="utm-h2">Tidshorisont</label><select id="utm-h2" className="input" value={f.horizon} onChange={(e) => setF({ ...f, horizon: e.target.value })}>{['Inom ett år', '1–3 år', '3–10 år', 'Mer än tio år'].map((x) => <option key={x}>{x}</option>)}</select></div>
          <div className="row"><button className="btn btn-primary" onClick={() => { if (challengeQuestion({ type: 'skapa', ...f })) { setAdding(false); setF({ question: '', why: '', horizon: '1–3 år' }); } }}>Publicera frågan</button><button className="btn btn-ghost" onClick={() => setAdding(false)}>Avbryt</button></div>
        </div>
      )}
      {!canAskChallenge(me) && me && <p className="xs muted">Utmaningsfrågor ställs av ledningen, från verksamhetschef och uppåt, och av stödteamet. Du kan koppla signaler och scenarier till dem.</p>}
      {sorted.length === 0 && <p className="muted">Inga utmaningsfrågor ännu.</p>}
      <div className="grid grid-wide">
        {sorted.map((c) => {
          const r = challengeReach(db, c.id);
          return (
            <article key={c.id} className={`card stack challenge ${c.status === 'stangd' ? 'challenge-closed' : ''}`}>
              <div className="row between"><span className="eyebrow">{c.status === 'oppen' ? `Öppen · ${c.horizon}` : 'Stängd'}</span><span className="xs muted">{person(c.by)?.name}, {formatDate(c.at)}</span></div>
              <h3 className="h2" style={{ fontSize: 19 }}>{c.question}</h3>
              <p className="small"><b>Förbereder:</b> {c.why}</p>
              <div className="row reach" aria-label="Det som kommit fram">
                <Link to={`/framsyn/signaler?fraga=${c.id}`} className="reach-n"><b>{r.signals.length}</b><span className="xs">signaler</span></Link>
                <Link to={`/framsyn/scenarier?fraga=${c.id}`} className="reach-n"><b>{r.scenarios.length}</b><span className="xs">scenarier</span></Link>
                <span className="reach-n"><b>{r.needIds.length}</b><span className="xs">behov</span></span>
              </div>
              {c.outcome && <p className="small card card-tight card-good"><b>Vad som hände:</b> {c.outcome}</p>}
              {c.status === 'oppen' && me && (c.by === me.id || me.isCoordinator) && (
                closing[c.id] === undefined
                  ? <button className="btn btn-small btn-ghost" style={{ alignSelf: 'flex-start' }} onClick={() => setClosing({ ...closing, [c.id]: '' })}>Stäng frågan</button>
                  : <div className="stack"><div className="field"><label htmlFor={`st-${c.id}`}>Vad gjorde ledningen med det som kom fram?</label><textarea id={`st-${c.id}`} rows={2} value={closing[c.id]} onChange={(e) => setClosing({ ...closing, [c.id]: e.target.value })} /></div><button className="btn btn-small" onClick={() => challengeQuestion({ type: 'stang', id: c.id, outcome: closing[c.id] })}>Stäng med besked</button></div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

/* ---------------- Signalkort ---------------- */

const SIG_EMPTY = { seen: '', source: '', affected: '', uncertain: '', against: '', decision: '', trigger: '', linkedNeedId: '', linkedQuestion: '', challengeId: '' };

function Signals() {
  const { db, me, person, externalSignal } = useStore();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState(SIG_EMPTY);
  const mine = me ? db.needs.filter((n) => n.status !== 'utkast' && n.status !== 'avslutad' && roleOf(n, me.id)) : [];
  const challenges = (db.challenges ?? []).filter((c) => c.status === 'oppen');
  const list = db.externalSignals ?? [];
  const pre = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('fraga');
  const [state, set] = useViewState('signaler', { q: '', sel: pre ? { fraga: [pre] } : {}, sort: 'nyast', group: '', view: '' });
  const defs = useMemo(() => [
    { id: 'fraga', label: 'Utmaningsfråga', icon: 'target' as const, get: (x: ExternalSignal) => [x.challengeId ?? 'ingen'], labelOf: (v: string) => v === 'ingen' ? 'Ingen fråga' : (db.challenges ?? []).find((c) => c.id === v)?.question.slice(0, 60) ?? v },
    { id: 'koppling', label: 'Koppling', icon: 'link' as const, get: (x: ExternalSignal) => [x.linkedNeedId ? 'Till ett behov' : x.linkedQuestion ? 'Till en fråga' : 'Inte kopplad'] },
  ], [db.challenges]);
  const text = useMemo(() => (x: ExternalSignal) => [x.seen, x.source, x.uncertain, x.affected, x.decision].join(' '), []);
  const { shown, facets } = useFacets(list, state as ViewState, defs, text);
  const sorted = [...shown].sort((a, b) => state.sort === 'stod' ? b.supporters.length - a.supporters.length : a.at < b.at ? 1 : -1);
  return (
    <section className="stack" aria-labelledby="sig-h">
      <div className="row between">
        <div><h2 id="sig-h" className="h2">Signalkort</h2><p className="small muted">En observation utifrån, med det som är osäkert utskrivet. En signal är ett förslag att titta närmare, inte en slutsats. <Link to="/oversikt/signaler">Mönster i inkomna behov</Link> finns under Översikt.</p></div>
        {me && !open && <button className="btn btn-primary" onClick={() => setOpen(true)}><Icon name="plus" size={16} /> Dela en signal</button>}
      </div>
      {open && (
        <div className="card stack">
          <div className="grid">
            <div className="field"><label htmlFor="es-sett">Vad såg vi?</label><textarea id="es-sett" rows={2} value={f.seen} onChange={(e) => setF({ ...f, seen: e.target.value })} /></div>
            <div className="field"><label htmlFor="es-kalla">Varifrån kommer observationen?</label><textarea id="es-kalla" rows={2} value={f.source} onChange={(e) => setF({ ...f, source: e.target.value })} /></div>
            <div className="field"><label htmlFor="es-berors">Vilka kan beröras?</label><textarea id="es-berors" rows={2} value={f.affected} onChange={(e) => setF({ ...f, affected: e.target.value })} /></div>
            <div className="field field-key"><label htmlFor="es-osakert">Vad som är osäkert</label><textarea id="es-osakert" rows={2} value={f.uncertain} onChange={(e) => setF({ ...f, uncertain: e.target.value })} /><span className="hint">Till exempel om det gäller fler än ett ställe, eller om källan är tillförlitlig.</span></div>
            <div className="field"><label htmlFor="es-emot">Vad skulle tala emot tolkningen?</label><textarea id="es-emot" rows={2} value={f.against} onChange={(e) => setF({ ...f, against: e.target.value })} /></div>
            <div className="field"><label htmlFor="es-beslut">Vilket beslut kan den påverka?</label><textarea id="es-beslut" rows={2} value={f.decision} onChange={(e) => setF({ ...f, decision: e.target.value })} /></div>
            <div className="field"><label htmlFor="es-agera">Vad skulle få oss att agera?</label><textarea id="es-agera" rows={2} value={f.trigger} onChange={(e) => setF({ ...f, trigger: e.target.value })} /></div>
          </div>
          <div className="row">
            <div className="field" style={{ flex: '1 1 260px' }}><label htmlFor="es-utm">Belyser utmaningsfrågan</label><select id="es-utm" className="input" value={f.challengeId} onChange={(e) => setF({ ...f, challengeId: e.target.value })}><option value="">Ingen</option>{challenges.map((c) => <option key={c.id} value={c.id}>{c.question}</option>)}</select></div>
            <div className="field" style={{ flex: '1 1 240px' }}><label htmlFor="es-behov">Koppla till ett av dina behov</label><select id="es-behov" className="input" value={f.linkedNeedId} onChange={(e) => setF({ ...f, linkedNeedId: e.target.value })}><option value="">Inget</option>{mine.map((n) => <option key={n.id} value={n.id}>{n.title}</option>)}</select></div>
            <div className="field" style={{ flex: '1 1 240px' }}><label htmlFor="es-fraga">eller en fråga i din verksamhet</label><input id="es-fraga" type="text" value={f.linkedQuestion} onChange={(e) => setF({ ...f, linkedQuestion: e.target.value })} /></div>
          </div>
          <div className="row"><button className="btn btn-primary" onClick={() => { if (externalSignal({ type: 'skapa', ...f })) { setOpen(false); setF(SIG_EMPTY); } }}>Dela signalen</button><button className="btn btn-ghost" onClick={() => setOpen(false)}>Avbryt</button></div>
        </div>
      )}
      <FilterBar state={state as ViewState} set={set} facets={facets} total={list.length} shown={shown.length} placeholder="Sök bland signalerna" label="Filtrera signalerna" sorts={[['nyast', 'Nyast först'], ['stod', 'Flest som ser samma sak']]} />
      <div className="grid">
        {sorted.slice(0, 60).map((x) => {
          const linked = db.needs.find((n) => n.id === x.linkedNeedId);
          const canSee = linked && visibleInOverview(linked, me);
          const ch = (db.challenges ?? []).find((c) => c.id === x.challengeId);
          const with_ = x.supporters.includes(me?.id ?? '');
          return (
            <article key={x.id} className="card stack signal signal-utifran">
              <span className="eyebrow">Signal · {person(x.by)?.name}, {formatDate(x.at)}</span>
              <p className="small"><b>Vad vi såg:</b> {x.seen}</p>
              <p className="small"><b>Varifrån:</b> {x.source}</p>
              {x.affected && <p className="small"><b>Kan beröra:</b> {x.affected}</p>}
              <p className="small uncertain"><b>Vad som är osäkert:</b> {x.uncertain || <span className="muted">Inte angivet. Fråga den som delade signalen.</span>}</p>
              {x.against && <p className="small"><b>Talar emot:</b> {x.against}</p>}
              <p className="small"><b>Kan påverka beslutet:</b> {x.decision}</p>
              <p className="small"><b>Vi agerar om:</b> {x.trigger}</p>
              {ch && <p className="small"><b>Belyser:</b> <Link to="/framsyn/fragor">{ch.question}</Link></p>}
              {(linked || x.linkedQuestion) && <p className="small"><b>Kopplad till:</b> {linked ? (canSee ? <Link to={`/behov/${linked.id}`}>{linked.title}</Link> : `ett behov i ${linked.unit}`) : x.linkedQuestion}</p>}
              {(() => { const res = signalOutcomes(db, x); return res.length ? (
                <div className="card card-tight card-good stack" style={{ gap: 4 }}><p className="eyebrow">{x.by === me?.id ? 'Det här ledde ditt bidrag till' : 'Det här har signalen lett till'}</p><ul className="small" style={{ margin: 0, paddingLeft: 18 }}>{res.map((t) => <li key={t}>{t}</li>)}</ul></div>
              ) : <p className="xs muted">Ingen har anslutit ännu. Du får besked här och i Idag när någon ser samma sak eller ledningen tar upp den.</p>; })()}
              {me && (me.isCoordinator || isLedning(me)) && <SignalFeedback id={x.id} />}
              {me && (
                <div className="row">
                  <button className="btn btn-small" aria-pressed={with_} onClick={() => externalSignal({ type: 'stod', id: x.id })}>{with_ ? '✓ Jag ser också det här' : 'Jag ser också det här'}</button>
                  {canSee && <Link className="btn btn-small btn-primary" to={`/behov/${linked!.id}?till=tester`}>Pröva i ett första test</Link>}
                </div>
              )}
            </article>
          );
        })}
      </div>
      {sorted.length > 60 && <p className="small muted">Visar 60 av {sorted.length}. Använd sök eller filter för att hitta fler.</p>}
    </section>
  );
}

/* ---------------- Scenarier ---------------- */

const SC_EMPTY = { title: '', premise: '', variants: [{ name: '', text: '' }, { name: '', text: '' }], affected: '', consequence: '', challengeId: '' };

function Scenarios() {
  const { db, me, scenario } = useStore();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState(SC_EMPTY);
  const pre = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('fraga') ?? '';
  const [filter, setFilter] = useState(pre);
  const list = (db.scenarios ?? []).filter((s) => !filter || s.challengeId === filter);
  const challenges = db.challenges ?? [];
  return (
    <section className="stack" aria-labelledby="sc-h">
      <div className="row between">
        <div><h2 id="sc-h" className="h2">Scenarier</h2><p className="small muted">Pröva minst två möjliga framtider bredvid varandra. Fråga vilka grupper som förlorar tillgång till något, och vad det skulle betyda för er.</p></div>
        {me && !open && <button className="btn btn-primary" onClick={() => setOpen(true)}><Icon name="plus" size={16} /> Nytt scenario</button>}
      </div>
      {open && (
        <div className="card stack">
          <div className="field"><label htmlFor="sc-t">Rubrik</label><input id="sc-t" type="text" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></div>
          <div className="field"><label htmlFor="sc-p">Anta att …</label><textarea id="sc-p" rows={2} value={f.premise} onChange={(e) => setF({ ...f, premise: e.target.value })} placeholder="Till exempel: flera verksamheter ser tecken på att besökare får svårare att ställa om vid störningar." /></div>
          <AiButton label="Föreslå två varianter" task="scenarier" input={f.premise} onResult={(r) => {
            const ls = r.split('\n').map((x) => x.trim()).filter(Boolean);
            const berors = ls.find((x) => /^Berör:/i.test(x))?.replace(/^Berör:\s*/i, ''); const foljd = ls.find((x) => /^Följd:/i.test(x))?.replace(/^Följd:\s*/i, '');
            const vs = ls.filter((x) => !/^(Berör|Följd):/i.test(x) && x.includes(':')).slice(0, 2).map((x) => { const [name, ...rest] = x.replace(/^[-•\d.\s]+/, '').split(':'); return { name: name.trim(), text: rest.join(':').trim() }; });
            setF({ ...f, variants: vs.length ? [...vs, ...f.variants.slice(vs.length)] : f.variants, affected: berors ?? f.affected, consequence: foljd ?? f.consequence });
          }} />
          <div className="grid">
            {f.variants.map((v, i) => (
              <fieldset key={i} className="card card-tight stack" style={{ margin: 0 }}>
                <legend className="small" style={{ fontWeight: 700 }}>Variant {i + 1}</legend>
                <div className="field"><label htmlFor={`sc-vn-${i}`}>Namn</label><input id={`sc-vn-${i}`} type="text" value={v.name} onChange={(e) => setF({ ...f, variants: f.variants.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })} /></div>
                <div className="field"><label htmlFor={`sc-vt-${i}`}>Vad händer?</label><textarea id={`sc-vt-${i}`} rows={3} value={v.text} onChange={(e) => setF({ ...f, variants: f.variants.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)) })} /></div>
              </fieldset>
            ))}
          </div>
          {f.variants.length < 4 && <button className="btn btn-small btn-ghost" style={{ alignSelf: 'flex-start' }} onClick={() => setF({ ...f, variants: [...f.variants, { name: '', text: '' }] })}>+ En variant till</button>}
          <div className="field"><label htmlFor="sc-a">Vilka grupper berörs?</label><textarea id="sc-a" rows={2} value={f.affected} onChange={(e) => setF({ ...f, affected: e.target.value })} /></div>
          <div className="field"><label htmlFor="sc-c">En möjlig följd för en verksamhet</label><textarea id="sc-c" rows={2} value={f.consequence} onChange={(e) => setF({ ...f, consequence: e.target.value })} /><span className="hint">Det här kan bli ett behov.</span></div>
          <div className="field" style={{ maxWidth: 520 }}><label htmlFor="sc-u">Belyser utmaningsfrågan</label><select id="sc-u" className="input" value={f.challengeId} onChange={(e) => setF({ ...f, challengeId: e.target.value })}><option value="">Ingen</option>{challenges.filter((c) => c.status === 'oppen').map((c) => <option key={c.id} value={c.id}>{c.question}</option>)}</select></div>
          <div className="row"><button className="btn btn-primary" onClick={() => { if (scenario({ type: 'skapa', ...f })) { setOpen(false); setF(SC_EMPTY); } }}>Dela scenariot</button><button className="btn btn-ghost" onClick={() => setOpen(false)}>Avbryt</button></div>
        </div>
      )}
      {challenges.length > 0 && (
        <div className="field" style={{ maxWidth: 520 }}><label htmlFor="sc-filter">Visa scenarier för</label><select id="sc-filter" className="input" value={filter} onChange={(e) => setFilter(e.target.value)}><option value="">Alla utmaningsfrågor</option>{challenges.map((c) => <option key={c.id} value={c.id}>{c.question}</option>)}</select></div>
      )}
      {list.length === 0 && <p className="muted">Inga scenarier här ännu.</p>}
      {list.map((s) => <ScenarioCard key={s.id} s={s} />)}
    </section>
  );
}

function ScenarioCard({ s }: { s: Scenario }) {
  const { db, me, person, scenario } = useStore();
  const [comment, setComment] = useState('');
  const [next, setNext] = useState<{ type: 'bevaka' | 'testa' | 'lyft'; text: string } | null>(null);
  const step = scenarioStep(s);
  const idx = FORESIGHT_FLOW.findIndex((x) => x.id === step);
  const ch = (db.challenges ?? []).find((c) => c.id === s.challengeId);
  const need = db.needs.find((n) => n.id === s.needId);
  return (
    <article className="card stack scenario" aria-labelledby={`sc-${s.id}`}>
      <div className="row between">
        <span className="eyebrow">Scenario · {person(s.by)?.name}, {formatDate(s.at)}</span>
        <span className="flow-mini" role="img" aria-label={`Steg ${idx + 1} av ${FORESIGHT_FLOW.length}: ${FORESIGHT_FLOW[idx].label}`}>{FORESIGHT_FLOW.map((x, i) => <span key={x.id} className={i <= idx ? 'on' : ''} />)}</span>
      </div>
      <h3 id={`sc-${s.id}`} className="h2" style={{ fontSize: 20 }}>{s.title}</h3>
      <p className="small"><i>Anta att</i> {s.premise.replace(/^anta att\s*/i, '')}</p>
      <div className="variants">
        {s.variants.map((v, i) => <div key={i} className="variant"><p className="xs" style={{ fontWeight: 700 }}>{v.name}</p><p className="small">{v.text}</p></div>)}
      </div>
      <p className="small"><b>Berör:</b> {s.affected}</p>
      <p className="small"><b>Möjlig följd:</b> {s.consequence}</p>
      {ch && <p className="small"><b>Belyser:</b> {ch.question}</p>}
      {s.comments.length > 0 && (
        <details className="fold"><summary>Tolkningar från verksamheterna ({s.comments.length}) <span className="chev" aria-hidden="true">›</span></summary>
          <div className="fold-body stack">{s.comments.map((c) => <p key={c.id} className="small">”{c.text}” <span className="xs muted">· {person(c.by)?.name}, {person(c.by)?.unit}</span></p>)}</div>
        </details>
      )}
      {s.next && <p className="small card card-tight card-tint"><b>{NEXT_LABEL[s.next.type]}:</b> {s.next.text} <span className="xs muted">· {person(s.next.ownerId)?.name}, {formatDate(s.next.at)}</span></p>}
      {need ? <p className="small"><b>Blev behovet:</b> {visibleInOverview(need, me) ? <Link to={`/behov/${need.id}`}>{need.title}</Link> : `ett behov i ${need.unit}`}</p> : null}
      {me && (
        <div className="stack">
          <div className="row" style={{ alignItems: 'flex-end' }}>
            <div className="field" style={{ flex: '1 1 280px' }}><label htmlFor={`kom-${s.id}`}>Hur ser det ut i din verksamhet?</label><input id={`kom-${s.id}`} type="text" value={comment} onChange={(e) => setComment(e.target.value)} /></div>
            <button className="btn btn-small" onClick={() => { if (scenario({ type: 'kommentar', id: s.id, text: comment })) setComment(''); }}>Dela</button>
          </div>
          <div className="row">
            {!need && <Link className="btn btn-small btn-primary" to={`/guide?ny=1&scenario=${s.id}`}>Formulera ett behov</Link>}
            {(['bevaka', 'testa', 'lyft'] as const).map((k) => <button key={k} className="btn btn-small" aria-pressed={next?.type === k} onClick={() => setNext({ type: k, text: '' })}>{NEXT_LABEL[k]}</button>)}
          </div>
          {next && (
            <div className="row" style={{ alignItems: 'flex-end' }}>
              <div className="field" style={{ flex: '1 1 320px' }}><label htmlFor={`n-${s.id}`}>{next.type === 'bevaka' ? 'Vad skulle få oss att agera?' : next.type === 'testa' ? 'Vad vill ni pröva, och var?' : 'Vilket beslut behövs, och av vem?'}</label><input id={`n-${s.id}`} type="text" value={next.text} onChange={(e) => setNext({ ...next, text: e.target.value })} /></div>
              <button className="btn btn-small btn-primary" onClick={() => { if (scenario({ type: 'nasta', id: s.id, next: next.type, text: next.text })) setNext(null); }}>Spara</button>
            </div>
          )}
        </div>
      )}
    </article>
  );
}

/** Ledningen och stödteamet återkopplar vad en signal ledde till, så att Idékraft-ambassadören har något att sprida tillbaka. */
function SignalFeedback({ id }: { id: string }) {
  const { externalSignal } = useStore();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  if (!open) return <button className="btn btn-small btn-ghost" style={{ alignSelf: 'flex-start' }} onClick={() => setOpen(true)}>Återkoppla vad den ledde till</button>;
  return (
    <div className="row" style={{ alignItems: 'flex-end' }}>
      <div className="field" style={{ flex: '1 1 240px' }}><label htmlFor={`aterk-${id}`}>Vad ledde den till?</label><input id={`aterk-${id}`} type="text" value={text} onChange={(e) => setText(e.target.value)} placeholder="Till exempel: ledningen tog upp frågan på förvaltningsledningens möte" /></div>
      <button className="btn btn-small btn-primary" onClick={() => { if (externalSignal({ type: 'aterkoppla', id, text })) { setOpen(false); setText(''); } }}>Skicka</button>
    </div>
  );
}
