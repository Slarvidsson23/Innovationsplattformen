// Etapp 2 i behovet: testslingan, återblicken, vägvalet för införande och förmågorna.
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import type { CapabilityState, DecisionNote, Need, Test, TestDecision } from '../domain/types';
import { useStore } from '../store/StoreContext';
import { roleOf, ownerId } from '../domain/access';
import { CAPABILITY_LABEL, DECISION_FOLLOWUP, SCOPE_LABEL, implementationBlockers, implementationSteps, median, shiftDetected, tests } from '../domain/stage2';
import { addDays, formatDate, todayISO } from '../domain/util';
import { CommitmentChip, Icon, PersonLine, TipCard } from '../components/ui';

const DECISION_LABEL: Record<TestDecision, string> = { fortsatt: 'Fortsätta som i testet', justera: 'Justera och testa igen', avsluta: 'Avsluta, det gav inte det vi trodde', infor: 'Gå vidare mot införande' };
const HELD: Record<'ja' | 'delvis' | 'nej', string> = { ja: 'Ja, som vi trodde', delvis: 'Delvis', nej: 'Nej, det blev annorlunda' };

/** Testslingan: förutsägelse → genomförande → resultat → beslut. */
export function TestLoop({ need: n }: { need: Need }) {
  const { me } = useStore();
  const role = roleOf(n, me?.id ?? null);
  const canPlan = role === 'helhetsagare' || role === 'lokal' || role === 'samordnare';
  const { db } = useStore();
  const [params, setParams] = useSearchParams();
  const mallId = params.get('mall');
  const mall = mallId ? db.needs.find((x) => x.id === mallId) : undefined;
  const [planning, setPlanning] = useState<false | { from?: Test; mall?: Need }>(mall ? { mall } : false);
  const list = tests(n);
  if (!list.length && !canPlan) return null;
  return (
    <section id="tester" className="card stack" aria-labelledby="tester-h">
      <div className="row between">
        <h2 id="tester-h" className="h2">Tester</h2>
        {canPlan && <button className="btn btn-small" onClick={() => setPlanning(planning ? false : {})}>+ Planera ett test</button>}
      </div>
      {!list.length && !planning && <p className="small muted">Inget test ännu. Ett litet test med en förutsägelse visar mer än en stor plan, och det går att ångra sig. <Link to="/fall/behov-bibliotek">Se hur biblioteket testade</Link>.</p>}
      {planning && <PlanTest need={n} from={planning.from} mall={planning.mall} onDone={() => { setPlanning(false); if (mallId) { params.delete('mall'); setParams(params, { replace: true }); } }} />}
      {list.map((t, i) => <TestCard key={t.id} need={n} t={t} index={i + 1} onPlanNext={() => setPlanning({ from: t })} />)}
      <TipCard methodId="test" context={`${n.id}-tester`} apply={canPlan && !planning ? { label: 'Planera ett test med förutsägelse', onClick: () => setPlanning({}) } : undefined} />
    </section>
  );
}

function PlanTest({ need: n, onDone, from, mall }: { need: Need; onDone: () => void; from?: Test; mall?: Need }) {
  const { testAction } = useStore();
  const src = from ?? (mall ? tests(mall).find((t) => t.status === 'beslutat') : undefined);
  const [f, setF] = useState({
    change: src ? (from ? `${src.change}, justerat` : src.change) : '', prediction: '', measure: src?.measure ?? '', confidenceBefore: 60, plannedEnd: addDays(todayISO(), 28),
    baseline: from ? [...from.baseline, ...from.points].map((p) => p.value).join(', ') : '',
  });
  const [tpl, setTpl] = useState({ differs: '', retest: '' });
  return (
    <div className="card card-tight card-tint stack">
      {from && <p className="small"><strong>Nästa test efter test med ”{from.change}”.</strong> Ni ville justera: {from.decisionText}</p>}
      {mall && src && (
        <div className="card card-tight stack">
          <p className="eyebrow">Mall från fallet ”{mall.title}”, {mall.unit}</p>
          <div className="grid small" style={{ gap: 10 }}>
            <div><p className="xs muted">De undersökte</p><p>{mall.formulations.at(-1)?.text}</p></div>
            <div><p className="xs muted">De mätte</p><p>{src.measure}</p></div>
            <div><p className="xs muted">De lärde sig</p><p>{mall.assignment?.nextTimeAnswer}</p></div>
          </div>
          <div className="field"><label htmlFor="t-diff">Vad skiljer sig hos er?</label><textarea id="t-diff" rows={2} value={tpl.differs} onChange={(e) => setTpl({ ...tpl, differs: e.target.value })} placeholder="Andra besökare, andra system, annan tid på dygnet …" /></div>
          <div className="field"><label htmlFor="t-retest">Vad behöver ni pröva på nytt?</label><textarea id="t-retest" rows={2} value={tpl.retest} onChange={(e) => setTpl({ ...tpl, retest: e.target.value })} placeholder="Det andra teamets resultat gäller inte automatiskt hos er." /></div>
        </div>
      )}
      <div className="field"><label htmlFor="t-change">Vilken förändring testar ni?</label><input id="t-change" type="text" value={f.change} onChange={(e) => setF({ ...f, change: e.target.value })} placeholder="Den minsta förändring som kan ge ett svar" /></div>
      <div className="field">
        <label htmlFor="t-pred">Vad tror ni kommer att hända?</label>
        <textarea id="t-pred" rows={2} value={f.prediction} onChange={(e) => setF({ ...f, prediction: e.target.value })} placeholder="Vi tror att … och vi märker det genom att …" />
        <span className="hint">Skriv förutsägelsen innan ni börjar, med ett tal om det går. Den låses när testet startar, så att ni kan bli överraskade.</span>
      </div>
      <div className="row">
        <div className="field" style={{ flex: '2 1 240px' }}><label htmlFor="t-measure">Hur mäter ni?</label><input id="t-measure" type="text" value={f.measure} onChange={(e) => setF({ ...f, measure: e.target.value })} placeholder="Till exempel: uteblivna besök per vecka" /></div>
        <div className="field" style={{ flex: '1 1 150px' }}><label htmlFor="t-end">Planerat slut</label><input id="t-end" type="date" value={f.plannedEnd} onChange={(e) => setF({ ...f, plannedEnd: e.target.value })} /></div>
      </div>
      <div className="field">
        <label htmlFor="t-conf">Hur säkra är ni på förutsägelsen? {f.confidenceBefore} %</label>
        <input id="t-conf" type="range" min={0} max={100} step={5} value={f.confidenceBefore} onChange={(e) => setF({ ...f, confidenceBefore: Number(e.target.value) })} />
        <span className="hint">Säkerheten före och efter visar vad ni lärde er, även när testet går som ni trodde.</span>
      </div>
      <div className="field"><label htmlFor="t-base">Mätningar före testet, om ni har dem</label><input id="t-base" type="text" inputMode="decimal" value={f.baseline} onChange={(e) => setF({ ...f, baseline: e.target.value })} placeholder="Ett värde per vecka, äldst först. Till exempel: 21, 18, 24, 20" /><span className="hint">Minst sex värden ger en mittlinje att jämföra med.</span></div>
      <div className="row">
        <button className="btn btn-primary" onClick={() => {
          const vals = f.baseline.trim() ? f.baseline.trim().split(/\s*;\s*|\s*,\s+|\s+/).map((x) => Number(x.replace(',', '.'))).filter(Number.isFinite) : [];
          const baseline = vals.map((v, i) => ({ at: addDays(todayISO(), -7 * (vals.length - i)), value: v }));
          testAction(n.id, { type: 'skapa', change: f.change, prediction: f.prediction, measure: f.measure, confidenceBefore: f.confidenceBefore, plannedEnd: f.plannedEnd, baseline, previousTestId: from?.id, template: mall ? { fromNeedId: mall.id, ...tpl } : undefined });
          if (f.change.trim().length >= 5 && f.prediction.trim().length >= 10 && f.measure.trim() && (!mall || (tpl.differs.trim().length >= 5 && tpl.retest.trim().length >= 5))) onDone();
        }}>Spara testet</button>
        <button className="btn btn-ghost" onClick={onDone}>Avbryt</button>
      </div>
    </div>
  );
}

const STEPS: { id: Test['status'] | 'mat'; label: string }[] = [
  { id: 'planerat', label: 'Förutsägelse' }, { id: 'pagar', label: 'Genomförande och mätning' }, { id: 'klart', label: 'Resultat' }, { id: 'beslutat', label: 'Beslut' },
];

function TestCard({ need: n, t, index, onPlanNext }: { need: Need; t: Test; index: number; onPlanNext: () => void }) {
  const { me, person, testAction, db } = useStore();
  const role = roleOf(n, me?.id ?? null);
  const canWork = role === 'helhetsagare' || role === 'lokal' || role === 'samordnare';
  const canDecide = role === 'helhetsagare' || role === 'lokal';
  const [val, setVal] = useState('');
  const [date, setDate] = useState(todayISO());
  const [res, setRes] = useState<{ result: string; held?: 'ja' | 'delvis' | 'nej'; conf: number; surprise: string }>({ result: '', conf: t.confidenceBefore, surprise: '' });
  const [dec, setDec] = useState<{ d?: TestDecision; text: string }>({ text: '' });
  const cur = STEPS.findIndex((s) => s.id === t.status);
  const shift = shiftDetected(t);
  return (
    <article id={`test-${t.id}`} tabIndex={-1} className={`card card-tight stack test-card ${t.previousTestId && t.status !== 'beslutat' ? 'card-accent' : ''}`} aria-label={`Test ${index}`}>
      {t.previousTestId && t.status !== 'beslutat' && <p className="eyebrow" style={{ color: 'var(--action-ink)' }}>Det beslutade nästa testet</p>}
      <div className="row between"><h3 className="h2" style={{ fontSize: 18 }}>Test {index}: {t.change}</h3><span className="xs muted">Leds av {person(t.ownerId)?.name}</span></div>
      <ol className="loop" aria-label="Testslingan">
        {STEPS.map((s, i) => <li key={s.id} className={i < cur ? 'done' : i === cur ? 'now' : ''}><span>{i < cur ? '✓' : i + 1}</span>{s.label}</li>)}
      </ol>
      <div className="grid small" style={{ gap: 12 }}>
        <div className="prediction"><p className="xs muted">Förutsägelse {t.status === 'planerat' ? '(kan ändras tills ni startar)' : '· låst'}</p><p style={{ fontWeight: 600 }}>{t.prediction}</p><p className="xs muted">Säkerhet före: {t.confidenceBefore} %{t.confidenceAfter !== undefined ? ` · efter: ${t.confidenceAfter} %` : ''}</p></div>
        <div><p className="xs muted">Mått</p><p>{t.measure}</p><p className="xs muted">Testperiodens planerade slut: {formatDate(t.plannedEnd)}</p></div>
      </div>
      {(t.baseline.length > 0 || t.points.length > 0) && <RunChart t={t} />}
      {shift && <p className="small chip chip-good" style={{ alignSelf: 'flex-start' }}>Sex mätpunkter i rad {shift === 'under' ? 'under' : 'över'} mittlinjen. Det tyder på en verklig förändring, inte slump.</p>}

      {t.status === 'planerat' && canWork && (
        <div className="row"><button className="btn btn-primary" onClick={() => testAction(n.id, { type: 'starta', testId: t.id })}>Starta testet och lås förutsägelsen</button></div>
      )}
      {t.status === 'pagar' && canWork && (
        <div className="stack">
          <div className="row" style={{ alignItems: 'flex-end' }}>
            <div className="field" style={{ flex: '1 1 120px' }}><label htmlFor={`p-${t.id}`}>Ny mätpunkt</label><input id={`p-${t.id}`} type="text" inputMode="decimal" value={val} onChange={(e) => setVal(e.target.value)} placeholder="Värde" /></div>
            <div className="field" style={{ flex: '1 1 150px' }}><label htmlFor={`pd-${t.id}`}>Datum</label><input id={`pd-${t.id}`} type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
            <button className="btn" onClick={() => { testAction(n.id, { type: 'punkt', testId: t.id, phase: 'test', point: { at: date, value: Number(val.replace(',', '.')) } }); setVal(''); }}>Spara mätpunkten</button>
          </div>
          <details>
            <summary className="small" style={{ cursor: 'pointer', color: 'var(--action)', fontWeight: 600 }}>Dokumentera vad ni såg och avsluta testet</summary>
            <div className="stack" style={{ marginTop: 10 }}>
              <p className="small" style={{ background: 'var(--progress-tint)', padding: '8px 12px', borderRadius: 10 }}><strong>Ni trodde:</strong> {t.prediction}</p>
              <div className="field"><label htmlFor={`r-${t.id}`}>Vad såg ni?</label><textarea id={`r-${t.id}`} rows={2} value={res.result} onChange={(e) => setRes({ ...res, result: e.target.value })} placeholder="Med ett tal om det går, så att det går att jämföra med förutsägelsen" /></div>
              <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
                <legend style={{ fontSize: 14, fontWeight: 600, marginBottom: 6 }}>Höll förutsägelsen?</legend>
                <div className="row">{(Object.keys(HELD) as (keyof typeof HELD)[]).map((k) => <label key={k} className={`checkbox ${res.held === k ? 'checked' : ''}`} style={{ flex: '1 1 160px' }}><input type="radio" name={`held-${t.id}`} checked={res.held === k} onChange={() => setRes({ ...res, held: k })} /> <span>{HELD[k]}</span></label>)}</div>
                <span className="hint">Jämför med det ni skrev innan. Inget är förvalt.</span>
              </fieldset>
              {res.held && res.held !== 'ja' && <div className="field"><label htmlFor={`s-${t.id}`}>Vad skilde sig från det ni trodde?</label><textarea id={`s-${t.id}`} rows={2} value={res.surprise} onChange={(e) => setRes({ ...res, surprise: e.target.value })} /></div>}
              <div className="field"><label htmlFor={`c-${t.id}`}>Hur säkra är ni nu på att förändringen ger det ni vill? {res.conf} %</label><input id={`c-${t.id}`} type="range" min={0} max={100} step={5} value={res.conf} onChange={(e) => setRes({ ...res, conf: Number(e.target.value) })} /></div>
              <button className="btn btn-primary" style={{ alignSelf: 'flex-start' }} disabled={!res.held} onClick={() => testAction(n.id, { type: 'avsluta', testId: t.id, result: res.result, predictionHeld: res.held, confidenceAfter: res.conf, surprise: res.surprise })}>Spara resultatet</button>
            </div>
          </details>
        </div>
      )}
      {(t.status === 'klart' || t.status === 'beslutat') && (
        <div className="card card-tight stack" style={{ background: 'var(--sunk)' }}>
          <p className="xs muted">Resultat · förutsägelsen höll: {HELD[t.predictionHeld ?? 'delvis'].toLowerCase()}</p>
          <p>{t.result}</p>
          {t.surprise && <p className="small"><strong>Det som skilde sig:</strong> {t.surprise}</p>}
        </div>
      )}
      {t.status === 'klart' && (canDecide ? (
        <div className="card card-tight card-accent stack">
          <strong>Ert beslut om testet</strong>
          <p className="small muted">Ni trodde: {t.prediction} Ni såg: {t.result}</p>
          <div className="grid" style={{ gap: 8 }}>{(Object.keys(DECISION_LABEL) as TestDecision[]).map((k) => <label key={k} className={`checkbox ${dec.d === k ? 'checked' : ''}`}><input type="radio" name={`dec-${t.id}`} checked={dec.d === k} onChange={() => setDec({ ...dec, d: k })} /> <span>{DECISION_LABEL[k]}</span></label>)}</div>
          {dec.d && <div className="field"><label htmlFor={`dt-${t.id}`}>{DECISION_FOLLOWUP[dec.d]}</label><textarea id={`dt-${t.id}`} rows={2} value={dec.text} onChange={(e) => setDec({ ...dec, text: e.target.value })} /></div>}
          {dec.d === 'infor' && <p className="xs muted">Ett test kan ge ett bra svar utan att räcka för ett brett införande. Vägvalet för införande startar med fem frågor, var och en med ägare och datum.</p>}
          <button className="btn btn-primary" style={{ alignSelf: 'flex-start' }} disabled={!dec.d} onClick={() => dec.d && testAction(n.id, { type: 'besluta', testId: t.id, decision: dec.d, text: dec.text })}>Spara beslutet</button>
          <p className="xs muted">Ett välgrundat beslut att avsluta räknas också som ett resultat.</p>
        </div>
      ) : <p className="small muted">Resultatet väntar på verksamhetens beslut.</p>)}
      {t.status === 'beslutat' && <p className="small"><strong>Beslut:</strong> {DECISION_LABEL[t.decision!]}{t.decisionText ? `. ${t.decisionText}` : ''} <span className="xs muted">{person(t.decidedBy)?.name}, {formatDate(t.decidedAt)}</span></p>}
      {t.status === 'beslutat' && t.decision === 'justera' && canWork && !tests(n).some((x) => x.previousTestId === t.id) && <button className="btn" style={{ alignSelf: 'flex-start' }} onClick={onPlanNext}>Planera nästa test med justeringen</button>}
      {t.template && <p className="xs muted">Bygger på fallet ”{db.needs.find((x) => x.id === t.template!.fromNeedId)?.title}”. Det som skiljer sig: {t.template.differs.replace(/\.$/, '')}. Prövas på nytt: {t.template.retest.replace(/\.$/, '')}.</p>}
    </article>
  );
}

/** Kördiagram: mätpunkter över tid, mittlinje från mätningarna före testet och markering när testet startade. */
export function RunChart({ t }: { t: Test }) {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(640);
  useEffect(() => {
    if (!box.current) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, e.contentRect.width)));
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);
  const all = [...t.baseline.map((p) => ({ ...p, b: true })), ...t.points.map((p) => ({ ...p, b: false }))];
  const H = 200, L = 36, R = 12, T = 14, B = 26;
  const vals = all.map((p) => p.value);
  const lo = Math.min(...vals, 0), hi = Math.max(...vals, 1) * 1.15;
  const x = (i: number) => L + (all.length <= 1 ? 0.5 : i / (all.length - 1)) * (w - L - R);
  const y = (v: number) => T + (1 - (v - lo) / (hi - lo || 1)) * (H - T - B);
  const m = median(t.baseline);
  const split = t.baseline.length;
  const path = all.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.value)}`).join(' ');
  return (
    <figure className="stack" style={{ margin: 0, gap: 4 }}>
      <div ref={box} style={{ width: '100%' }}>
        <svg width={w} height={H} role="img" aria-label={`Kördiagram för ${t.measure}: före testet ${t.baseline.map((p) => p.value).join(', ') || 'inga värden'}; under testet ${t.points.map((p) => p.value).join(', ') || 'inga värden ännu'}.`}>
          {[lo, (lo + hi) / 2, hi].map((v) => <g key={v}><line x1={L} x2={w - R} y1={y(v)} y2={y(v)} stroke="var(--line)" /><text x={L - 6} y={y(v) + 4} fontSize="11" textAnchor="end" fill="var(--muted)">{Math.round(v)}</text></g>)}
          {split > 0 && t.points.length > 0 && <g><line x1={(x(split - 1) + x(split)) / 2} x2={(x(split - 1) + x(split)) / 2} y1={T - 6} y2={H - B} stroke="var(--progress)" strokeDasharray="4 3" /><text x={(x(split - 1) + x(split)) / 2 + 4} y={T + 2} fontSize="11" fill="var(--progress-ink)" fontWeight="600">testet startar</text></g>}
          {m !== undefined && <g><line x1={L} x2={w - R} y1={y(m)} y2={y(m)} stroke="var(--ink-2)" strokeDasharray="6 4" /><text x={w - R} y={y(m) - 5} fontSize="11" textAnchor="end" fill="var(--ink-2)">mittlinje {m}</text></g>}
          <path d={path} fill="none" stroke="var(--action)" strokeWidth="2" />
          {all.map((p, i) => <circle key={i} cx={x(i)} cy={y(p.value)} r={4.5} fill={p.b ? '#fff' : 'var(--action)'} stroke="var(--action)" strokeWidth="2"><title>{`${formatDate(p.at)}: ${p.value}`}</title></circle>)}
          <text x={L} y={H - 6} fontSize="11" fill="var(--muted)">{formatDate(all[0]?.at)}</text>
          <text x={w - R} y={H - 6} fontSize="11" textAnchor="end" fill="var(--muted)">{formatDate(all.at(-1)?.at)}</text>
        </svg>
      </div>
      <figcaption className="xs muted">{all.length < 2 ? 'En observation sparad. Det finns ännu för lite underlag för att bedöma förändring över tid.'
        : !t.baseline.length ? `${t.points.length} observationer sparade. Utan mätningar före testet finns ingen mittlinje att jämföra med.`
        : t.points.length < 6 ? `Ofyllda punkter är mätningar före testet, mittlinjen är medianen av dem. Med ${t.points.length} mätpunkter under testet är det för tidigt att säga om förändringen är verklig.`
        : 'Ofyllda punkter är mätningar före testet. Mittlinjen är medianen av dem. Sex punkter i rad på samma sida tyder på en verklig förändring.'}</figcaption>
    </figure>
  );
}

/** Vägvalet för införandebeslut. */
export function Implementation({ need: n }: { need: Need }) {
  const { me, person, implementation, commitmentAction } = useStore();
  const role = roleOf(n, me?.id ?? null);
  const steps = implementationSteps(n);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [d, setD] = useState({ text: '', level: 'verksamheten' as 'verksamheten' | 'ledningen', basis: '' });
  const decision = n.decisions.find((x) => x.id === n.implementation?.decisionId);
  const open = implementationBlockers(n);
  const [scope, setScope] = useState<'enhet' | 'forvaltning' | 'region'>('enhet');
  if (!n.implementation) {
    const latest = tests(n).filter((t) => t.status === 'beslutat').at(-1);
    // Efter ”justera” är nästa test det beslutade steget. Införande erbjuds först efter fortsätt eller införande.
    if (!(role === 'helhetsagare' || role === 'lokal') || !latest || latest.decision === 'justera' || latest.decision === 'avsluta') return null;
    return (
      <section id="inforande" className="card card-tight stack">
        <strong>Vill ni införa det ni har testat?</strong>
        <p className="small">Ett test kan ge ett bra svar på en avgränsad fråga utan att räcka för ett bredare införande. Välj omfattning, så visas de frågor som behöver besvaras för just den nivån.</p>
        <div className="row">{(Object.keys(SCOPE_LABEL) as (keyof typeof SCOPE_LABEL)[]).map((k) => <label key={k} className={`checkbox ${scope === k ? 'checked' : ''}`} style={{ flex: '1 1 180px' }}><input type="radio" name="omfattning" checked={scope === k} onChange={() => setScope(k)} /> <span>{SCOPE_LABEL[k]}</span></label>)}</div>
        <p className="xs muted">{scope === 'enhet' ? 'Fyra frågor. Finansiering och förvaltning efter införandet behövs bara när fler enheter berörs.' : 'Alla fem frågor.'}{scope === 'region' ? ' Beslutet fattas i regel av ledningen.' : ''}</p>
        <button className="btn" style={{ alignSelf: 'flex-start' }} onClick={() => implementation(n.id, { type: 'starta', scope })}>Starta vägvalet för införande</button>
      </section>
    );
  }
  return (
    <section id="inforande" className="card stack" aria-labelledby="inf-h">
      <div className="row between"><h2 id="inf-h" className="h2">Vägvalet för införandebeslut{n.implementationScope ? ` · ${SCOPE_LABEL[n.implementationScope].toLowerCase()}` : ''}</h2><span className="chip">{decision ? 'Beslutat' : `${steps.length - open.length} av ${steps.length} besvarade`}</span></div>
      <ol className="stack" style={{ margin: 0, paddingLeft: 0, listStyle: 'none' }}>
        {steps.map((c, i) => {
          const mine = c.ownerId === me?.id;
          return (
            <li key={c.id} className="card card-tight stack" style={{ gap: 6 }}>
              <div className="row between"><strong className="small">{i + 1}. {c.what}</strong><CommitmentChip c={c} /></div>
              <p className="xs muted">Besvaras av: {c.reason} · {c.ownerId ? <>ägare {person(c.ownerId)?.name}</> : <>föreslaget till {person(c.proposedOwnerId)?.name}</>} · senast {formatDate(c.due)}</p>
              {c.answer && <p className="small"><b>Svar:</b> {c.answer}</p>}
              {!c.ownerId && c.proposedOwnerId === me?.id && <button className="btn btn-small" style={{ alignSelf: 'flex-start' }} onClick={() => commitmentAction(n.id, c.id, 'bekrafta')}>Ta på dig steget</button>}
              {mine && c.status !== 'klart' && c.status !== 'avbrutet' && (
                <div className="row" style={{ alignItems: 'flex-end' }}>
                  <div className="field" style={{ flex: '1 1 300px' }}><label htmlFor={`ans-${c.id}`}>Svar och underlag</label><textarea id={`ans-${c.id}`} rows={2} value={answers[c.id] ?? ''} onChange={(e) => setAnswers({ ...answers, [c.id]: e.target.value })} /></div>
                  <button className="btn" onClick={() => commitmentAction(n.id, c.id, 'klart', answers[c.id])}>Spara svaret</button>
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {decision ? (
        <div className="card card-tight card-good stack">
          <p className="eyebrow">Införandebeslut · {decision.level === 'ledningen' ? 'lämnat till ledningen' : 'inom verksamhetens mandat'}</p>
          <p style={{ fontWeight: 600 }}>{decision.decision}</p>
          {decision.basis && <p className="small">Underlag: {decision.basis}</p>}
          <p className="xs muted">{person(decision.by)?.name}, {formatDate(decision.at)}</p>
        </div>
      ) : ownerId(n) === me?.id ? (
        <div className={`card card-tight stack ${open.length ? '' : 'card-accent'}`}>
          <strong>Införandebeslutet</strong>
          {open.length > 0 && <p className="small muted">{open.length} frågor saknar svar. Beslutet sparas tillsammans med svaren som underlag.</p>}
          <div className="field"><label htmlFor="inf-text">Vad beslutar ni?</label><textarea id="inf-text" rows={2} value={d.text} onChange={(e) => setD({ ...d, text: e.target.value })} /></div>
          <div className="row">{(['verksamheten', 'ledningen'] as const).map((l) => <label key={l} className={`checkbox ${d.level === l ? 'checked' : ''}`} style={{ flex: '1 1 220px' }}><input type="radio" name="inf-level" checked={d.level === l} onChange={() => setD({ ...d, level: l })} /> <span>{l === 'verksamheten' ? 'Inom verksamhetens mandat' : 'Går utöver mandatet, lämnas till ledningen'}</span></label>)}</div>
          <div className="field"><label htmlFor="inf-basis">Underlag i korthet</label><input id="inf-basis" type="text" value={d.basis} onChange={(e) => setD({ ...d, basis: e.target.value })} /></div>
          <button className="btn btn-primary" disabled={open.length > 0} style={{ alignSelf: 'flex-start' }} onClick={() => implementation(n.id, { type: 'besluta', ...d })}>Spara införandebeslutet</button>
        </div>
      ) : <p className="small muted">{person(ownerId(n))?.name} fattar beslutet när frågorna är besvarade.</p>}
      <TipCard methodId="oversikt" context={`${n.id}-infor`} />
    </section>
  );
}

/** Förmågorna i uppdraget. Inget betyg, bara vad som visar det. */
export function Capabilities({ need: n }: { need: Need }) {
  const { me, person, capability } = useStore();
  const a = n.assignment!;
  const role = roleOf(n, me?.id ?? null);
  const can = role === 'helhetsagare' || role === 'lokal' || role === 'samordnare';
  const [edit, setEdit] = useState<{ cap: string; state: CapabilityState; ev: string; ledBy: string; nextBy: string } | null>(null);
  const locals = n.participants.filter((p) => p.role === 'lokal' || p.role === 'helhetsagare' || p.role === 'bidrag').map((p) => p.personId);
  if (!a.capabilities.length) return null;
  return (
    <div className="stack" style={{ gap: 8 }}>
      <p className="xs muted">Förmågor ni övar på, och vad som visar dem</p>
      {a.capabilities.map((c) => {
        const st = a.capabilityStatus?.[c];
        const i = st ? (['ovar', 'med_stod', 'sjalva'] as CapabilityState[]).indexOf(st.state) : 0;
        return (
          <div key={c} className="cap">
            <div className="row between"><span className="small" style={{ fontWeight: 600 }}>{c}</span><span className={`chip ${st?.state === 'sjalva' ? 'chip-good' : st?.state === 'med_stod' ? 'chip-action' : ''}`}>{CAPABILITY_LABEL[st?.state ?? 'ovar']}</span></div>
            <div className="dots" aria-hidden="true" style={{ maxWidth: 220 }}>{[0, 1, 2].map((j) => <span key={j} className={j <= i ? 'on' : ''} />)}</div>
            {st?.evidence && <p className="xs muted">Underlag: {st.evidence} · {formatDate(st.at)}</p>}
            {(st?.ledBy || st?.nextBy) && <p className="xs">{st.ledBy && <>Ledde momentet: <b>{person(st.ledBy)?.name}</b>. </>}{st.nextBy && <>Gör det nästa gång: <b>{person(st.nextBy)?.name}</b>.</>}</p>}
            {can && a.closure !== 'avslutat' && (edit?.cap === c ? (
              <div className="stack" style={{ marginTop: 6 }}>
                <div className="row">{(Object.keys(CAPABILITY_LABEL) as CapabilityState[]).map((k) => <label key={k} className={`checkbox ${edit.state === k ? 'checked' : ''}`} style={{ flex: '1 1 150px' }}><input type="radio" name={`cap-${c}`} checked={edit.state === k} onChange={() => setEdit({ ...edit, state: k })} /> <span>{CAPABILITY_LABEL[k]}</span></label>)}</div>
                <div className="field"><label htmlFor={`ev-${c}`}>Vilket underlag visar det?</label><input id={`ev-${c}`} type="text" value={edit.ev} onChange={(e) => setEdit({ ...edit, ev: e.target.value })} placeholder="Ett konkret arbete, till exempel: David planerade test 2 utan stöd" /></div>
                <div className="row">
                  <div className="field" style={{ flex: '1 1 180px' }}><label htmlFor={`led-${c}`}>Vem ledde momentet?</label><select id={`led-${c}`} className="input" value={edit.ledBy} onChange={(e) => setEdit({ ...edit, ledBy: e.target.value })}><option value="">Välj</option>{locals.map((id) => <option key={id} value={id}>{person(id)?.name}</option>)}</select></div>
                  <div className="field" style={{ flex: '1 1 180px' }}><label htmlFor={`nxt-${c}`}>Vem kan göra det nästa gång?</label><select id={`nxt-${c}`} className="input" value={edit.nextBy} onChange={(e) => setEdit({ ...edit, nextBy: e.target.value })}><option value="">Välj</option>{locals.map((id) => <option key={id} value={id}>{person(id)?.name}</option>)}</select></div>
                </div>
                <div className="row"><button className="btn btn-small btn-primary" onClick={() => { capability(n.id, c, edit.state, edit.ev, edit.ledBy, edit.nextBy); if (edit.state !== 'sjalva' || edit.ev.trim().length >= 10) setEdit(null); }}>Spara</button><button className="btn btn-small btn-ghost" onClick={() => setEdit(null)}>Avbryt</button></div>
              </div>
            ) : <button className="btn btn-small btn-ghost" style={{ alignSelf: 'flex-start', color: 'var(--action)', padding: 0 }} onClick={() => setEdit({ cap: c, state: st?.state ?? 'ovar', ev: st?.evidence ?? '', ledBy: st?.ledBy ?? '', nextBy: st?.nextBy ?? '' })}>Uppdatera</button>)}
          </div>
        );
      })}
      {a.proofWork && <p className="small"><b>Arbetet som ska visa att ni kan mer själva:</b> {a.proofWork}</p>}
    </div>
  );
}

/** Avslutsbeviset sammanfattar vad verksamheten har visat. */
export function Certificate({ need: n }: { need: Need }) {
  const { person } = useStore();
  const a = n.assignment!;
  if (!a.certificateAt && a.closure !== 'avslutat') return null;
  const done = tests(n).filter((t) => t.status === 'beslutat');
  return (
    <section className="certificate stack" aria-label="Avslutsbevis">
      <p className="eyebrow">Avslutsbevis · {formatDate(a.certificateAt ?? n.milestones.at(-1)?.at)}</p>
      <h3 className="h2">{n.unit} leder nu arbetet med ”{n.title}”</h3>
      <div className="grid small">
        <div><p className="xs muted">Mål</p><p>{a.goal}</p></div>
        <div><p className="xs muted">Förmågor som finns kvar</p><ul style={{ margin: 0, paddingLeft: 18 }}>{a.capabilities.map((c) => { const st = a.capabilityStatus?.[c]; return <li key={c}>{c}: {CAPABILITY_LABEL[st?.state ?? 'ovar'].toLowerCase()}{st?.ledBy ? `. Ledde: ${person(st.ledBy)?.name}` : ''}{st?.nextBy ? `. Nästa gång: ${person(st.nextBy)?.name}` : ''}{st?.evidence ? `. Underlag: ${st.evidence}` : ''}</li>; })}</ul></div>
        <div><p className="xs muted">Tester och beslut</p><p>{done.length ? done.map((t) => `${t.change}: ${DECISION_LABEL[t.decision!].toLowerCase()}`).join('. ') : 'Inga tester i verktyget'}</p></div>
        <div><p className="xs muted">Nästa gång</p><p>{a.nextTimeAnswer || '–'}</p></div>
      </div>
      {a.closureAnswers && (
        <div className="grid small">
          <div><p className="xs muted">Vad leder ni själva nu?</p><p>{a.closureAnswers.selfLead}</p></div>
          <div><p className="xs muted">Vem tar nästa steg?</p><p>{person(a.closureAnswers.nextStepBy)?.name}</p></div>
          <div><p className="xs muted">När behöver ni återkomma?</p><p>{a.closureAnswers.returnWhen}</p></div>
        </div>
      )}
      <p className="xs muted">Bekräftat av {person(a.closureConfirmedBy)?.name ?? 'verksamheten'}. Stödsamordnaren hör av sig om ungefär tre månader: vad har ni gjort sedan dess, och vem gjorde det?</p>
    </section>
  );
}

/** Återblicken: beslutsanteckningen med de fem frågorna och dubbelloopsfrågan. */
export function RetroForm({ need: n, testId, onDone }: { need: Need; testId?: string; onDone: () => void }) {
  const { addDecision } = useStore();
  const t = tests(n).find((x) => x.id === testId);
  const [f, setF] = useState<Omit<DecisionNote, 'id' | 'at' | 'by'>>({
    decision: t ? `${DECISION_LABEL[t.decision ?? 'fortsatt']}: ${t.change}` : '', believed: t?.prediction ?? '', saw: t?.result ?? '', changed: '', next: '',
    otherExplanations: '', canChange: '', whoNeedsToKnow: '', doubleLoop: 'justera', doubleLoopText: '', testId, kind: 'aterblick',
  });
  const [formulation, setFormulation] = useState(n.formulations.at(-1)?.text ?? '');
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  return (
    <div id="aterblick" className="card card-tight stack">
      <p className="small muted">Några minuter räcker. Återblicken följer med till avslut och case, så ingen behöver skriva samma sak två gånger.</p>
      <div className="field"><label htmlFor="d-1">Vilket beslut fattade ni?</label><input id="d-1" type="text" value={f.decision} onChange={set('decision')} /></div>
      <div className="grid">
        <div className="field"><label htmlFor="d-2">Vad trodde vi innan?</label><textarea id="d-2" rows={2} value={f.believed} onChange={set('believed')} /></div>
        <div className="field"><label htmlFor="d-3">Vad har vi sett?</label><textarea id="d-3" rows={2} value={f.saw} onChange={set('saw')} /></div>
        <div className="field"><label htmlFor="d-7">Vilka andra förklaringar finns?</label><textarea id="d-7" rows={2} value={f.otherExplanations} onChange={set('otherExplanations')} /></div>
        <div className="field"><label htmlFor="d-8">Vad kan ändra vårt beslut?</label><textarea id="d-8" rows={2} value={f.canChange} onChange={set('canChange')} /></div>
        <div className="field"><label htmlFor="d-9">Vem behöver vara med eller få veta?</label><textarea id="d-9" rows={2} value={f.whoNeedsToKnow} onChange={set('whoNeedsToKnow')} /></div>
        <div className="field"><label htmlFor="d-4">Vad ändrar vi i arbetet?</label><textarea id="d-4" rows={2} value={f.changed} onChange={set('changed')} /></div>
      </div>
      <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
        <legend style={{ fontSize: 14, fontWeight: 600, marginBottom: 6 }}>Behöver vi justera arbetssättet, eller ompröva antagandet, regeln eller målet bakom det?</legend>
        <div className="row">
          <label className={`checkbox ${f.doubleLoop === 'justera' ? 'checked' : ''}`} style={{ flex: '1 1 220px' }}><input type="radio" name="dl" checked={f.doubleLoop === 'justera'} onChange={() => setF({ ...f, doubleLoop: 'justera' })} /> <span>Justera arbetssättet</span></label>
          <label className={`checkbox ${f.doubleLoop === 'ompröva' ? 'checked' : ''}`} style={{ flex: '1 1 220px' }}><input type="radio" name="dl" checked={f.doubleLoop === 'ompröva'} onChange={() => setF({ ...f, doubleLoop: 'ompröva' })} /> <span>Ompröva antagandet, regeln eller målet</span></label>
        </div>
        {f.doubleLoop === 'ompröva' && <input type="text" aria-label="Vilket antagande, vilken regel eller vilket mål?" value={f.doubleLoopText} onChange={set('doubleLoopText')} placeholder="Vilket antagande, vilken regel eller vilket mål?" style={{ marginTop: 8 }} />}
      </fieldset>
      <div className="field"><label htmlFor="d-5">Vad gör vi härnäst?</label><textarea id="d-5" rows={2} value={f.next} onChange={set('next')} /></div>
      <div className="field"><label htmlFor="d-6">Hur beskriver ni problemet nu?</label><textarea id="d-6" rows={2} value={formulation} onChange={(e) => setFormulation(e.target.value)} /><span className="hint">Ändrar ni formuleringen sparas den som en ny version.</span></div>
      <div className="row"><button className="btn btn-primary" onClick={() => { addDecision(n.id, f, formulation); if (f.decision.trim()) onDone(); }}>Spara återblicken</button><button className="btn btn-ghost" onClick={onDone}>Avbryt</button></div>
    </div>
  );
}

export function RetroView({ d }: { d: DecisionNote }) {
  const { person } = useStore();
  const rows: [string, string | undefined][] = [['Vi trodde', d.believed], ['Vi såg', d.saw], ['Andra förklaringar', d.otherExplanations], ['Det som kan ändra beslutet', d.canChange], ['Vem behöver veta', d.whoNeedsToKnow], ['Det här ändrades', d.changed], ['Härnäst', d.next]];
  return (
    <div className="card card-tight stack" style={{ gap: 6 }}>
      <div className="row between"><strong>{d.kind === 'aterblick' && <span className="chip chip-action" style={{ marginRight: 8 }}>Återblick</span>}{d.kind === 'infor' && <span className="chip chip-good" style={{ marginRight: 8 }}>Införandebeslut</span>}{d.decision}</strong><span className="xs muted">{person(d.by)?.name}, {formatDate(d.at)}</span></div>
      <div className="grid small" style={{ gap: 10 }}>
        {rows.filter(([, v]) => v).map(([k, v]) => <div key={k}><p className="xs muted">{k}</p><p>{v}</p></div>)}
        {d.basis && <div><p className="xs muted">Underlag</p><p>{d.basis}</p></div>}
      </div>
      {d.doubleLoop && <p className="small"><Icon name="spark" size={16} /> {d.doubleLoop === 'ompröva' ? <>Vi omprövar antagandet bakom arbetet{d.doubleLoopText ? `: ${d.doubleLoopText}` : '.'}</> : 'Vi justerar arbetssättet, antagandet håller.'}</p>}
    </div>
  );
}

export { DECISION_LABEL, PersonLine };
