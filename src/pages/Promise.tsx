import { Icon } from '../components/ui';
import { AI_NOTE, beskedSummary } from '../domain/ai';
// Samma löfte i varje vy: vem gör nästa steg, vilket stöd har vi lovat och vad ska verksamheten kunna själv efteråt.
// Här finns också den gemensamma bedömningen och omprövningen innan ett test bestäms.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { Assessment, CriterionVerdict, Need } from '../domain/types';
import { useStore } from '../store/StoreContext';
import { actionsFor } from '../domain/actions';
import { beskedDef } from '../domain/besked';
import { coordinatorId, ownerId, roleOf } from '../domain/access';
import { CRITERIA, VERDICT_LABEL, verdictSummary } from '../domain/coordination';
import { BESKED } from '../domain/besked';
import { formatDate } from '../domain/util';
import { TipCard } from '../components/ui';

/** Vem gör nästa steg, vilket stöd har vi lovat och vad ska verksamheten kunna själv efteråt. */
export function PromiseBar({ need: n }: { need: Need }) {
  const { db, person } = useStore();
  const people = n.participants.map((p) => p.personId);
  const next = people.flatMap((pid) => actionsFor(db, n, pid).filter((a) => a.group === 'atagande' || a.kind.startsWith('Ditt nästa') || a.kind.startsWith('Välj') || a.kind.startsWith('Besluta') || a.kind.startsWith('Fatta')).map((a) => ({ pid, a })))[0];
  const proposed = n.commitments.find((c) => !c.ownerId && c.proposedOwnerId && c.status !== 'avbrutet' && c.status !== 'klart');
  const a = n.assignment;
  const promised = !n.besked ? 'Inget ännu. Behovet väntar på besked.'
    : a && a.closure !== 'avslutat' ? `${beskedDef(n.besked.type).label} till ${formatDate(a.endDate)}${a.timeFromSupport ? `, ${a.timeFromSupport}` : ''}. ${person(coordinatorId(n))?.name ?? 'Stödsamordnaren'} håller ihop stödet.`
    : a?.closure === 'avslutat' ? 'Stödet är avslutat. Verksamheten leder arbetet.'
    : `${beskedDef(n.besked.type).label}${coordinatorId(n) ? `. ${person(coordinatorId(n))?.name} håller ihop stödet.` : '. Ingen fortsatt samordning.'}`;
  const after = a ? (a.proofWork || a.capabilities.join('. ') || a.goal) : n.besked ? 'Ta nästa steg själva enligt beskedet.' : 'Bestäms i beskedet.';
  return (
    <section className="promise" aria-label="Löftet i det här behovet">
      <div><span className="xs">Nästa steg</span><b>{next ? `${person(next.pid)?.name.split(' ')[0]}: ${next.a.title}` : proposed ? `Föreslaget till ${person(proposed.proposedOwnerId)?.name}, inte bekräftat ännu` : n.status === 'inskickat' ? 'Mottagningen lämnar besked' : 'Inget öppet steg'}</b></div>
      <div><span className="xs">Stöd vi har lovat</span><b>{promised}</b></div>
      <div><span className="xs">Det ni ska kunna själva efteråt</span><b>{after}</b></div>
    </section>
  );
}

/** Gemensam bedömning mellan inflöde och besked. Omdömena räknas aldrig ihop till en poäng. */
export function AssessmentPanel({ need: n }: { need: Need }) {
  const { me, person, assess } = useStore();
  const mine = (n.assessments ?? []).find((x) => x.by === me?.id);
  const [open, setOpen] = useState(false);
  const [f, setF] = useState<Omit<Assessment, 'id' | 'by' | 'at'>>(mine ?? { criteria: {}, known: '', uncertain: '', nextDecision: '', capability: '', proposal: 'vagledning' });
  const summary = verdictSummary(n);
  const list = n.assessments ?? [];
  return (
    <section className="card stack" aria-labelledby="bed-h">
      <div className="row between"><h2 id="bed-h" className="h2">Gemensam bedömning</h2><span className="xs muted">{list.length ? `${list.length} i stödteamet har bedömt` : 'Ingen har bedömt ännu'}</span></div>
      <p className="small muted">Ett gemensamt underlag innan besked: coacha, vägvisa, pausa eller tacka nej. Omdömena räknas inte ihop till en poäng.</p>
      <div className="ai-card">
        <span className="ai-badge"><Icon name="ai" size={16} /> Sammanfattning inför bedömningen</span>
        <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>{beskedSummary(n).map((x) => <li key={x}>{x}</li>)}</ul>
        <span className="xs muted">{AI_NOTE}</span>
      </div>
      {list.length > 0 && !mine && <p className="small card card-tight card-wait">{list.length === 1 ? 'En kollega' : `${list.length} kollegor`} har redan bedömt. Deras omdömen visas när du har sparat din egen, så att du inte påverkas av dem.</p>}
      {list.length > 0 && mine && (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Kriterium</th>{list.map((x) => <th key={x.id}>{person(x.by)?.name.split(' ')[0]}</th>)}</tr></thead>
            <tbody>
              {summary.map((c) => (
                <tr key={c.id}><td><b className="small">{c.label}</b>{!c.agree && c.verdicts.length > 1 && <div className="xs" style={{ color: 'var(--wait-ink)' }}>Olika omdömen, prata om det</div>}</td>
                  {list.map((x) => <td key={x.id}><span className={`chip ${x.criteria[c.id]?.verdict === 'starkt' ? 'chip-good' : x.criteria[c.id]?.verdict === 'svagt' ? '' : 'chip-wait'}`}>{VERDICT_LABEL[x.criteria[c.id]?.verdict ?? 'klarlaggas']}</span><div className="xs muted">{x.criteria[c.id]?.note}</div></td>)}
                </tr>
              ))}
              <tr><td><b className="small">Känt</b></td>{list.map((x) => <td key={x.id} className="small">{x.known}</td>)}</tr>
              <tr><td><b className="small">Osäkert</b></td>{list.map((x) => <td key={x.id} className="small">{x.uncertain}</td>)}</tr>
              <tr><td><b className="small">Nästa beslut</b></td>{list.map((x) => <td key={x.id} className="small">{x.nextDecision}</td>)}</tr>
              <tr><td><b className="small">Förmåga verksamheten kan bygga</b></td>{list.map((x) => <td key={x.id} className="small">{x.capability}</td>)}</tr>
              <tr><td><b className="small">Förslag</b></td>{list.map((x) => <td key={x.id} className="small">{BESKED.find((b) => b.type === x.proposal)?.label}</td>)}</tr>
            </tbody>
          </table>
        </div>
      )}
      {me?.isCoordinator && !open && <button className="btn" style={{ alignSelf: 'flex-start' }} onClick={() => setOpen(true)}>{mine ? 'Ändra min bedömning' : 'Gör din bedömning'}</button>}
      {open && (
        <div className="stack">
          {CRITERIA.map((c) => (
            <fieldset key={c.id} className="card card-tight stack" style={{ margin: 0 }}>
              <legend className="small" style={{ fontWeight: 700 }}>{c.label}</legend>
              <p className="small">{c.question}</p>
              <p className="xs muted">Koppling till styrdokument: {c.steering}</p>
              <div className="row">{(Object.keys(VERDICT_LABEL) as CriterionVerdict[]).map((v) => <label key={v} className={`checkbox ${f.criteria[c.id]?.verdict === v ? 'checked' : ''}`} style={{ flex: '1 1 150px' }}><input type="radio" name={`k-${c.id}`} checked={f.criteria[c.id]?.verdict === v} onChange={() => setF({ ...f, criteria: { ...f.criteria, [c.id]: { verdict: v, note: f.criteria[c.id]?.note ?? '' } } })} /> <span>{VERDICT_LABEL[v]}</span></label>)}</div>
              <input type="text" aria-label={`Grund för omdömet om ${c.label.toLowerCase()}`} placeholder="En mening om grunden" value={f.criteria[c.id]?.note ?? ''} onChange={(e) => setF({ ...f, criteria: { ...f.criteria, [c.id]: { verdict: f.criteria[c.id]?.verdict ?? 'klarlaggas', note: e.target.value } } })} />
            </fieldset>
          ))}
          <div className="grid">
            <div className="field"><label htmlFor="bed-kant">Vad är känt?</label><textarea id="bed-kant" rows={2} value={f.known} onChange={(e) => setF({ ...f, known: e.target.value })} /></div>
            <div className="field"><label htmlFor="bed-osak">Vad är osäkert?</label><textarea id="bed-osak" rows={2} value={f.uncertain} onChange={(e) => setF({ ...f, uncertain: e.target.value })} /></div>
            <div className="field"><label htmlFor="bed-beslut">Vilket nästa beslut behövs?</label><textarea id="bed-beslut" rows={2} value={f.nextDecision} onChange={(e) => setF({ ...f, nextDecision: e.target.value })} /></div>
            <div className="field"><label htmlFor="bed-form">Vilken förmåga kan verksamheten bygga?</label><textarea id="bed-form" rows={2} value={f.capability} onChange={(e) => setF({ ...f, capability: e.target.value })} /></div>
          </div>
          <div className="field"><label htmlFor="bed-forslag">Mitt förslag på besked</label><select id="bed-forslag" className="input" value={f.proposal} onChange={(e) => setF({ ...f, proposal: e.target.value as Assessment['proposal'] })}>{BESKED.map((b) => <option key={b.type} value={b.type}>{b.label}</option>)}</select></div>
          <div className="row"><button className="btn btn-primary" onClick={() => { assess(n.id, f); if (CRITERIA.every((c) => f.criteria[c.id]?.verdict) && f.nextDecision.trim()) setOpen(false); }}>Spara bedömningen</button><button className="btn btn-ghost" onClick={() => setOpen(false)}>Avbryt</button></div>
        </div>
      )}
    </section>
  );
}

/** Omprövning innan ett test bestäms, med plats för motexempel från kollegor. */
export function Exploration({ need: n }: { need: Need }) {
  const { me, person, explore } = useStore();
  const role = roleOf(n, me?.id ?? null);
  const [f, setF] = useState({ seen: '', alternative: '', wouldChange: '' });
  const [counter, setCounter] = useState('');
  const [open, setOpen] = useState(false);
  if (!role && !me?.isCoordinator) return null;
  const list = n.exploration ?? [];
  const ce = n.counterExamples ?? [];
  const latest = list.at(-1);
  return (
    <details id="ompova" className="fold" open={!(n.tests ?? []).length || open}>
      <summary>Ompröva bilden innan ni bestämmer test <span className="row xs muted" style={{ fontWeight: 400 }}>{ce.length} motexempel <span className="chev" aria-hidden="true">›</span></span></summary>
      <div className="fold-body stack">
        <p className="small muted">Tre frågor som hjälper teamet att inte enas för tidigt. Ett motexempel från en kollega är ett bidrag, inte en invändning.</p>
        {latest && (
          <div className="grid small">
            <div><p className="xs muted">Vad har vi sett?</p><p>{latest.seen}</p></div>
            <div><p className="xs muted">Vilken annan förklaring kan stämma?</p><p>{latest.alternative}</p></div>
            <div><p className="xs muted">Vilken observation skulle få oss att ändra uppfattning?</p><p>{latest.wouldChange}</p></div>
            <p className="xs muted">{person(latest.by)?.name}, {formatDate(latest.at)}</p>
          </div>
        )}
        {(role === 'lokal' || role === 'helhetsagare' || role === 'samordnare') && (
          <>
            {!open && <button className="btn btn-small" style={{ alignSelf: 'flex-start' }} onClick={() => setOpen(true)}>{latest ? 'Ompröva igen' : 'Svara på de tre frågorna'}</button>}
            {open && (
              <div className="stack">
                <div className="field"><label htmlFor="om-sett">Vad har vi sett?</label><textarea id="om-sett" rows={2} value={f.seen} onChange={(e) => setF({ ...f, seen: e.target.value })} /></div>
                <div className="field"><label htmlFor="om-annan">Vilken annan förklaring kan stämma?</label><textarea id="om-annan" rows={2} value={f.alternative} onChange={(e) => setF({ ...f, alternative: e.target.value })} /></div>
                <div className="field"><label htmlFor="om-andra">Vilken observation skulle få oss att ändra uppfattning?</label><textarea id="om-andra" rows={2} value={f.wouldChange} onChange={(e) => setF({ ...f, wouldChange: e.target.value })} /></div>
                <div className="row"><button className="btn btn-primary" onClick={() => { explore(n.id, { type: 'omprova', ...f }); if (f.seen.trim().length >= 5 && f.alternative.trim().length >= 5 && f.wouldChange.trim().length >= 5) setOpen(false); }}>Spara</button><button className="btn btn-ghost" onClick={() => setOpen(false)}>Avbryt</button></div>
              </div>
            )}
          </>
        )}
        <h3 className="small" style={{ fontWeight: 700 }}>Motexempel{ce.length ? ` (${ce.length})` : ''}</h3>
        {ce.map((c) => <p key={c.id} className="small counter">”{c.text}” <span className="xs muted">· {person(c.by)?.name}, {formatDate(c.at)}</span></p>)}
        <div className="row" style={{ alignItems: 'flex-end' }}>
          <div className="field" style={{ flex: '1 1 300px' }}><label htmlFor="mot">Ett exempel som inte passar bilden</label><input id="mot" type="text" value={counter} onChange={(e) => setCounter(e.target.value)} placeholder="Till exempel: en resenär som hittade rätt byte trots störningen" /></div>
          <button className="btn" onClick={() => { explore(n.id, { type: 'motexempel', text: counter }); if (counter.trim().length >= 10) setCounter(''); }}>Lägg till</button>
        </div>
        <TipCard methodId="trygghet" context={`${n.id}-ompova`} apply={role ? { label: 'Be alla som deltar om ett motexempel', onClick: () => explore(n.id, { type: 'be_om_motexempel' }) } : undefined} />
        <p className="xs muted">Vill ni pröva bilden mot andras erfarenhet? <Link to="/kollegor">Hitta en kollega</Link>.</p>
      </div>
    </details>
  );
}

export { ownerId };
