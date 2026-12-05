import { CoordinationNav } from '../components/SubNav';
import { Link } from 'react-router-dom';
import { useStore } from '../store/StoreContext';
import { RISK_LABEL, risksFor } from '../domain/risks';
import { coordinatorId } from '../domain/access';
import { situation } from '../domain/situation';
import { formatDateTime } from '../domain/util';
import { Empty } from '../components/ui';
import { CRITERIA, VERDICT_LABEL, capacity, obstacleCandidates, verdictSummary } from '../domain/coordination';
import { BESKED } from '../domain/besked';
import { formatDate } from '../domain/util';

export default function Coordination() {
  const { db, me, person, setBackup } = useStore();
  if (!me?.isCoordinator) {
    return <div className="page page-narrow"><h1 className="h1">Samordning</h1><p className="lead">Den här sidan är för mottagning och stödsamordnare. Logga in som Erik Nord, Nora Lind eller Samir Aziz för att se den.</p></div>;
  }
  const inflow = db.needs.filter((n) => n.status === 'inskickat');
  const mineCoordinated = db.needs.filter((n) => coordinatorId(n) === me.id);
  const risks = mineCoordinated.flatMap((n) => risksFor(n));
  const counts = risks.reduce<Record<string, number>>((acc, r) => ({ ...acc, [r.kind]: (acc[r.kind] ?? 0) + 1 }), {});

  return (
    <div className="page stack-lg">
      <CoordinationNav />
      <div>
        <h1 className="h1">Samordning</h1>
        <p className="lead">Stödteamets gemensamma yta. Ni äger överlämningarna, aldrig sakfrågorna. Gå igenom den i veckans genomgång.</p>
      </div>

      <section className="stack" aria-labelledby="inflode">
        <h2 id="inflode" className="h2">Inflöde och gemensam bedömning</h2>
        <p className="small muted">Bedöm tillsammans innan besked. När flera behov konkurrerar om samma kapacitet syns de bredvid varandra. Omdömena räknas aldrig ihop till en poäng.</p>
        {inflow.length === 0 ? <Empty>Inga nya behov.</Empty> : (
          <div className="table-wrap">
            <table className="table compare">
              <thead><tr><th>Kriterium</th>{inflow.map((n) => <th key={n.id}><Link to={`/behov/${n.id}`}>{n.title}</Link><div className="xs muted" style={{ fontWeight: 400 }}>{n.unit} · skickat {formatDateTime(n.submittedAt)}</div></th>)}</tr></thead>
              <tbody>
                {CRITERIA.map((c, i) => (
                  <tr key={c.id}><td className="small"><b>{c.label}</b></td>
                    {inflow.map((n) => { const v = verdictSummary(n)[i]; return <td key={n.id}>{v.verdicts.length ? v.verdicts.map((x, j) => <span key={j} className={`chip ${x === 'starkt' ? 'chip-good' : x === 'svagt' ? '' : 'chip-wait'}`} style={{ marginRight: 4 }}>{VERDICT_LABEL[x]}</span>) : <span className="xs muted">Inte bedömt</span>}{v.verdicts.length > 1 && !v.agree && <div className="xs" style={{ color: 'var(--wait-ink)' }}>Olika omdömen</div>}</td>; })}
                  </tr>
                ))}
                <tr><td className="small"><b>Nästa beslut som behövs</b></td>{inflow.map((n) => <td key={n.id} className="small">{(n.assessments ?? []).map((a) => a.nextDecision).join(' · ') || <span className="muted">–</span>}</td>)}</tr>
                <tr><td className="small"><b>Förslag</b></td>{inflow.map((n) => <td key={n.id} className="small">{(n.assessments ?? []).map((a) => `${person(a.by)?.name.split(' ')[0]}: ${BESKED.find((b) => b.type === a.proposal)?.label}`).join(' · ') || <span className="muted">–</span>}</td>)}</tr>
                <tr><td /> {inflow.map((n) => <td key={n.id}><Link className="btn btn-small btn-primary" to={`/behov/${n.id}`}>Bedöm och lämna besked</Link></td>)}</tr>
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="stack" aria-labelledby="kapacitet">
        <h2 id="kapacitet" className="h2">Stöd vi har lovat</h2>
        {(() => { const c = capacity(db); return (
          <>
            <p className="small">{c.activeCount} pågående uppdrag{c.cap ? ` av ett tak på ${c.cap}` : ''}, sammanlagt {c.total} timmar i veckan från stödteamet. {c.inflow} behov väntar på besked.{c.cap && c.activeCount >= c.cap ? ' Taket är nått: svaret blir ”inte nu” med ett datum, eller så avslutas eller pausas ett annat uppdrag.' : ''}</p>
            <div className="grid">
              {c.rows.map((r) => (
                <div key={r.person.id} className="card card-tight stack">
                  <div className="row between"><b>{r.person.name}</b><span className="xs muted">{r.hours} tim/v · reserv i {r.backupFor}</span></div>
                  {r.assignments.length === 0 && <p className="xs muted">Inga pågående uppdrag som huvudansvarig.</p>}
                  {r.assignments.map((x) => (
                    <div key={x.need.id} className="stack" style={{ gap: 4, borderTop: '1px solid var(--line)', paddingTop: 6 }}>
                      <Link to={`/behov/${x.need.id}`} className="small" style={{ fontWeight: 600 }}>{x.need.title}</Link>
                      <span className="xs muted">Lämnas tillbaka {formatDate(x.endDate)} · {x.hours} tim/v</span>
                      <label className="xs" htmlFor={`res-${x.need.id}`}>Kan hjälpa huvudansvarig</label>
                      <select id={`res-${x.need.id}`} className="input" style={{ minHeight: 34, fontSize: 13 }} value={x.backupId ?? ''} onChange={(e) => setBackup(x.need.id, e.target.value)}>
                        <option value="">Ingen vald</option>
                        {c.rows.filter((o) => o.person.id !== r.person.id).map((o) => <option key={o.person.id} value={o.person.id}>{o.person.name}</option>)}
                      </select>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </>
        ); })()}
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

      {obstacleCandidates(db).length > 0 && (
        <section className="stack" aria-labelledby="hinderkand">
          <h2 id="hinderkand" className="h2">Möjliga hinder</h2>
          <p className="small muted">Frågor som fått ”inte nu” eller ”inte vi”. Återkommer samma funktion kan det vara ett hinder som behöver en ägare. <Link to="/oversikt/hinder">Till hindren</Link></p>
          {obstacleCandidates(db).map((c) => <p key={c.actor} className="small"><b>{c.actor}:</b> {c.questions.join(' · ')}</p>)}
        </section>
      )}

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
