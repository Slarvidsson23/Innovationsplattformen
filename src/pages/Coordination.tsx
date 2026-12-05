import { CoordinationNav } from '../components/SubNav';
import { feedbackSummary } from '../domain/followup';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMemo, useState } from 'react';
import { useStore } from '../store/StoreContext';
import { RISK_LABEL, risksFor } from '../domain/risks';
import { coordinatorId } from '../domain/access';
import { situation } from '../domain/situation';
import { formatDateTime } from '../domain/util';
import { Empty, Icon } from '../components/ui';
import { CRITERIA, VERDICT_LABEL, capacity, capacityLevers, obstacleCandidates, verdictSummary } from '../domain/coordination';
import { BESKED } from '../domain/besked';
import { formatDate } from '../domain/util';
import { FOLLOW_LABEL, followUpQueue, inflowQueue, escalationTarget, type FollowItem, type InflowItem } from '../domain/queue';
import { FilterBar, Tag, useFacets, useViewState } from '../components/kit';
import type { Need } from '../domain/types';
import { ShareActions } from '../components/share';
import { AiAdvice } from '../components/ai';
import { PortfolioPanel } from '../components/Portfolio';
import { portfolioSummary } from '../domain/portfolio';

type Tab = 'tur' | 'paminn' | 'kapacitet' | 'mina' | 'genomgang' | 'uppfoljning' | 'portfolj';

export default function Coordination() {
  const { db, me } = useStore();
  const { tab = 'tur' } = useParams();
  const nav = useNavigate();
  if (!me?.isCoordinator) {
    return <div className="page page-narrow"><h1 className="h1">Samordning</h1><p className="lead">Den här sidan är för mottagning och samordnare. Logga in som Erik Nord, Nora Lind eller Samir Aziz för att se den.</p></div>;
  }
  const t = (['tur', 'paminn', 'kapacitet', 'mina', 'genomgang', 'uppfoljning', 'portfolj'].includes(tab) ? tab : 'tur') as Tab;
  const inflow = inflowQueue(db);
  const follow = followUpQueue(db);
  const late = inflow.filter((x) => x.daysLeft < 0).length;
  const mine = db.needs.filter((n) => coordinatorId(n) === me.id && n.status !== 'avslutad');
  const pf = portfolioSummary(db);

  return (
    <div className="page stack-lg">
      <CoordinationNav />
      <div>
        <h1 className="h1">Samordning</h1>
        <p className="lead">Stödteamets gemensamma yta. Ni äger överlämningarna, aldrig sakfrågorna. Gå igenom den i veckans genomgång.</p>
      </div>
      <div className="qkpis">
        <button className="qkpi" onClick={() => nav('/samordning/tur')}><b>{inflow.length}</b><span>väntar på besked</span>{late > 0 && <em>{late} efter fristen</em>}</button>
        <button className="qkpi" onClick={() => nav('/samordning/tur')}><b>{inflow.filter((x) => !x.claimedBy).length}</b><span>utan ansvarig i stödteamet</span></button>
        <button className="qkpi" onClick={() => nav('/samordning/paminn')}><b>{follow.length}</b><span>har passerat sitt datum</span>{follow.some((f) => f.escalate) && <em>{follow.filter((f) => f.escalate).length} bör lyftas</em>}</button>
        <button className="qkpi" onClick={() => nav('/samordning/mina')}><b>{mine.length}</b><span>behov du samordnar</span></button>
      </div>
      <div role="tablist" aria-label="Samordningens delar" className="lens-tabs">
        {([['tur', 'Står på tur'], ['paminn', 'Påminnelser'], ['kapacitet', 'Kapacitet'], ['mina', 'Mina behov'], ['uppfoljning', 'Nöjdhet'], ['genomgang', 'Veckans genomgång'], ['portfolj', 'Portfölj']] as [Tab, string][]).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={t === k} className="lens-tab" onClick={() => nav(`/samordning/${k}`)}>{l}{k === 'portfolj' && pf.due > 0 && <span className="badge" aria-label={`${pf.due} ska prövas igen`}>{pf.due}</span>}</button>
        ))}
      </div>
      {t === 'tur' && <Inflow items={inflow} />}
      {t === 'paminn' && <FollowUp items={follow} />}
      {t === 'kapacitet' && <Capacity />}
      {t === 'uppfoljning' && <Satisfaction />}
      {t === 'mina' && <Mine needs={mine} />}
      {t === 'genomgang' && <WeeklyReview inflow={inflow} follow={follow} />}
      {t === 'portfolj' && <PortfolioPanel />}
    </div>
  );
}

/* ---------------- Står på tur ---------------- */

const dueText = (d: number) => (d < 0 ? `${-d} ${-d === 1 ? 'dag' : 'dagar'} efter fristen` : d === 0 ? 'Besked i dag' : `${d} ${d === 1 ? 'dag' : 'dagar'} kvar`);

function Inflow({ items }: { items: InflowItem[] }) {
  const { db, me, person, claimNeed, claimMany } = useStore();
  const coords = db.people.filter((p) => p.isCoordinator);
  const [state, set] = useViewState('samordning-tur', { q: '', sel: {}, sort: 'frist', group: '', view: '' });
  const defs = useMemo(() => [
    { id: 'ansvar', label: 'Ansvarig', icon: 'user' as const, get: (x: InflowItem) => [x.claimedBy ? (x.claimedBy === me?.id ? 'Jag' : 'Någon annan') : 'Ingen ännu'], order: ['Ingen ännu', 'Jag', 'Någon annan'] },
    { id: 'frist', label: 'Frist', icon: 'clock' as const, get: (x: InflowItem) => [x.daysLeft < 0 ? 'Efter fristen' : x.daysLeft <= 2 ? 'Inom två dagar' : 'Senare'], order: ['Efter fristen', 'Inom två dagar', 'Senare'] },
    { id: 'forv', label: 'Verksamhet', icon: 'building' as const, get: (x: InflowItem) => [x.need.unit], color: true },
    { id: 'tema', label: 'Tema', icon: 'tag' as const, get: (x: InflowItem) => [x.need.theme], color: true },
  ], [me?.id]);
  const text = useMemo(() => (x: InflowItem) => `${x.need.title} ${x.need.unit} ${x.need.theme}`, []);
  const { shown, facets } = useFacets(items, state, defs, text);
  const sorted = [...shown].sort((a, b) => state.sort === 'nyast' ? ((b.need.submittedAt ?? '') < (a.need.submittedAt ?? '') ? -1 : 1) : a.daysLeft - b.daysLeft);
  const [pick, setPick] = useState<string[]>([]);
  const toggle = (id: string) => setPick((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const compare = items.filter((x) => pick.includes(x.need.id)).map((x) => x.need).slice(0, 4);
  const [bulkTo, setBulkTo] = useState('');
  return (
    <section className="stack" aria-labelledby="tur-h">
      <div>
        <h2 id="tur-h" className="h2">Står på tur</h2>
        <p className="small muted">Nya behov i den ordning beskedet ska lämnas, sju dagar efter inskick. Ta ett behov eller fördela det, så vet alla vem som håller i beskedet. Markera upp till fyra för att bedöma dem bredvid varandra.</p>
      </div>
      {(() => { const t = new Date().toISOString().slice(0, 10); const away = coords.filter((c) => { const a = db.preferences[c.id]?.away; return a && a.from <= t && a.to >= t; }); return away.length ? <p className="small card card-tight card-tint">{away.map((c) => `${c.name} är borta till ${db.preferences[c.id]!.away!.to}, ${db.people.find((p) => p.id === db.preferences[c.id]!.away!.backupId)?.name} är reserv`).join('. ')}.</p> : null; })()}
      <FilterBar state={state} set={set} facets={facets} total={items.length} shown={shown.length} saveKey="samordning-tur" placeholder="Sök i inflödet" label="Filtrera inflödet" sorts={[['frist', 'Närmast fristen först'], ['nyast', 'Senast inskickade först']]} />
      {sorted.length === 0 ? <Empty>Inga nya behov här.</Empty> : (
        <ol className="queue">
          {sorted.map((x, i) => (
            <li key={x.need.id} className={`queue-row ${x.daysLeft < 0 ? 'late' : x.daysLeft <= 2 ? 'soon' : ''}`}>
              <span className="queue-n" aria-hidden="true">{i + 1}</span>
              <input type="checkbox" checked={pick.includes(x.need.id)} onChange={() => toggle(x.need.id)} aria-label={`Markera ${x.need.title}`} />
              <div className="queue-main">
                <Link to={`/behov/${x.need.id}`} style={{ fontWeight: 600 }}>{x.need.title}</Link>{x.need.reopenings?.length ? <span className="chip chip-wait" style={{ marginLeft: 6 }}>Väckt igen</span> : null}{x.need.viaEmail ? <span className="chip" style={{ marginLeft: 6 }}>Via e-post</span> : null}
                <div className="row" style={{ gap: 6, marginTop: 4 }}><Tag value={x.need.unit} /><span className="xs muted">skickat {formatDate(x.need.submittedAt)} · {x.assessments ? `${x.assessments} bedömning${x.assessments > 1 ? 'ar' : ''}` : 'ingen bedömning ännu'}</span></div>
              </div>
              <span className={`chip ${x.daysLeft < 0 ? 'chip-late' : x.daysLeft <= 2 ? 'chip-wait' : ''}`}>{dueText(x.daysLeft)}</span>
              <div className="queue-who">
                <label className="sr-only" htmlFor={`f-${x.need.id}`}>Ansvarig för beskedet</label>
                <select id={`f-${x.need.id}`} className="input input-small" value={x.claimedBy ?? ''} onChange={(e) => e.target.value && claimNeed(x.need.id, e.target.value)}>
                  <option value="">Ingen ansvarig</option>
                  {coords.map((c) => <option key={c.id} value={c.id}>{c.id === me?.id ? `Jag (${c.name})` : c.name}</option>)}
                </select>
                {!x.claimedBy && <button className="btn btn-small" onClick={() => claimNeed(x.need.id, me!.id)}>Ta</button>}
              </div>
            </li>
          ))}
        </ol>
      )}
      {pick.length > 0 && (
        <div className="card card-tight row bulk-bar" role="region" aria-label="Markerade behov">
          <b className="small">{pick.length} markerade</b>
          <label className="sr-only" htmlFor="bulk-till">Fördela till</label>
          <select id="bulk-till" className="input input-small" value={bulkTo} onChange={(e) => setBulkTo(e.target.value)}>
            <option value="">Fördela till …</option>
            {coords.map((c) => <option key={c.id} value={c.id}>{c.id === me?.id ? `Jag (${c.name})` : c.name}</option>)}
          </select>
          <button className="btn btn-small btn-primary" disabled={!bulkTo} onClick={() => { claimMany(pick, bulkTo); setPick([]); setBulkTo(''); }}>Fördela</button>
          <button className="btn btn-small btn-ghost" onClick={() => setPick([])}>Avmarkera</button>
          {pick.length > 4 && <span className="xs muted">Jämförelsen visar de fyra första.</span>}
        </div>
      )}
      {compare.length > 0 && <Compare needs={compare} person={person} onClear={() => setPick([])} />}
    </section>
  );
}

function Compare({ needs, person, onClear }: { needs: Need[]; person: (id?: string) => { name: string } | undefined; onClear: () => void }) {
  return (
    <section className="stack" aria-labelledby="jmf-h">
      <div className="row between"><h3 id="jmf-h" className="h2" style={{ fontSize: 19 }}>Gemensam bedömning: {needs.length} behov bredvid varandra</h3><button className="btn btn-small btn-ghost" onClick={onClear}>Rensa</button></div>
      <p className="small muted">Omdömena räknas aldrig ihop till en poäng.</p>
      <div className="table-wrap">
        <table className="table compare">
          <thead><tr><th>Kriterium</th>{needs.map((n) => <th key={n.id}><Link to={`/behov/${n.id}`}>{n.title}</Link><div className="xs muted" style={{ fontWeight: 400 }}>{n.unit} · skickat {formatDateTime(n.submittedAt)}</div></th>)}</tr></thead>
          <tbody>
            {CRITERIA.map((c, i) => (
              <tr key={c.id}><td className="small"><b>{c.label}</b></td>
                {needs.map((n) => { const v = verdictSummary(n)[i]; return <td key={n.id}>{v.verdicts.length ? v.verdicts.map((x, j) => <span key={j} className={`chip ${x === 'starkt' ? 'chip-good' : x === 'svagt' ? '' : 'chip-wait'}`} style={{ marginRight: 4 }}>{VERDICT_LABEL[x]}</span>) : <span className="muted small">–</span>}</td>; })}
              </tr>
            ))}
            <tr><td className="small"><b>Nästa beslut som behövs</b></td>{needs.map((n) => <td key={n.id} className="small">{(n.assessments ?? []).map((a) => a.nextDecision).join(' · ') || <span className="muted">–</span>}</td>)}</tr>
            <tr><td className="small"><b>Förslag</b></td>{needs.map((n) => <td key={n.id} className="small">{(n.assessments ?? []).map((a) => `${person(a.by)?.name.split(' ')[0]}: ${BESKED.find((b) => b.type === a.proposal)?.label}`).join(' · ') || <span className="muted">–</span>}</td>)}</tr>
            <tr><td />{needs.map((n) => <td key={n.id}><Link className="btn btn-small btn-primary" to={`/behov/${n.id}`}>Bedöm och lämna besked</Link></td>)}</tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}

/* ---------------- Påminnelser ---------------- */

function FollowUp({ items }: { items: FollowItem[] }) {
  const { db, person, remind, remindMany } = useStore();
  const [state, set] = useViewState('samordning-paminn', { q: '', sel: {}, sort: 'sen', group: 'person', view: '' });
  const defs = useMemo(() => [
    { id: 'typ', label: 'Typ', icon: 'bell' as const, get: (x: FollowItem) => [FOLLOW_LABEL[x.kind]] },
    { id: 'status', label: 'Påmind', icon: 'clock' as const, get: (x: FollowItem) => [x.escalate ? 'Bör lyftas' : x.reminders.length ? 'Påmind' : 'Inte påmind ännu'], order: ['Inte påmind ännu', 'Påmind', 'Bör lyftas'] },
    { id: 'forv', label: 'Verksamhet', icon: 'building' as const, get: (x: FollowItem) => [x.need.unit], color: true },
  ], []);
  const text = useMemo(() => (x: FollowItem) => `${x.text} ${x.need.title} ${db.people.find((p) => p.id === x.personId)?.name ?? ''}`, [db.people]);
  const { shown, facets } = useFacets(items, state, defs, text);
  const recent = (x: FollowItem) => x.reminders.some((r) => Date.now() - Date.parse(r.at) < 3 * 86400000);
  const notYet = shown.filter((x) => (x.kind === 'overlamning' || x.kind === 'lofte' || x.kind === 'atagande') && !recent(x) && !x.escalate);
  const groups = state.group === 'person'
    ? [...new Set(shown.map((x) => x.personId))].map((pid) => ({ key: pid, label: person(pid)?.name ?? 'Borttagen användare', sub: person(pid)?.title ?? '', items: shown.filter((x) => x.personId === pid) })).sort((a, b) => b.items.length - a.items.length)
    : [{ key: 'alla', label: '', sub: '', items: shown }];
  return (
    <section className="stack" aria-labelledby="pam-h">
      <div className="row between" style={{ alignItems: 'flex-end' }}>
        <div>
          <h2 id="pam-h" className="h2">Påminnelser</h2>
          <p className="small muted">Frågor och åtaganden som passerat sitt datum. Verktyget påminner automatiskt en gång. Efter två påminnelser utan svar kan ni lyfta frågan till närmaste chef. Det visar kapacitet, inte vem som är långsam.</p>
        </div>
        {notYet.length > 0 && <button className="btn btn-primary" onClick={() => remindMany(notYet)}><Icon name="bell" size={16} /> Påminn {notYet.length} som inte påmints de senaste tre dagarna</button>}
      </div>
      <FilterBar state={state} set={set} facets={facets} total={items.length} shown={shown.length} saveKey="samordning-paminn" placeholder="Sök på fråga, behov eller person" label="Filtrera påminnelserna" groups={[['person', 'Per person'], ['', 'Ingen gruppering']]} />
      {shown.length === 0 && <Empty>Inget har passerat sitt datum.</Empty>}
      {groups.map((g) => (
        <div key={g.key} className="stack" style={{ gap: 8 }}>
          {g.label && <h3 className="small" style={{ fontWeight: 700, marginTop: 8 }}>{g.label} <span className="xs muted" style={{ fontWeight: 400 }}>· {g.sub} · {g.items.length} st</span></h3>}
          {g.items.slice(0, 40).map((x) => {
            const target = x.escalate ? escalationTarget(db, x) : undefined;
            const last = x.reminders.at(-1);
            return (
              <div key={x.key} className={`card card-tight row follow ${x.escalate ? 'follow-escalate' : ''}`}>
                <span className={`chip ${x.daysLate > 14 ? 'chip-late' : 'chip-wait'}`}>{x.daysLate} {x.daysLate === 1 ? 'dag' : 'dagar'}</span>
                <div style={{ flex: '1 1 320px' }}>
                  <p className="small" style={{ fontWeight: 600 }}>{x.text}</p>
                  <p className="xs muted">{FOLLOW_LABEL[x.kind]} · <Link to={`/behov/${x.need.id}`}>{x.need.title}</Link>{state.group !== 'person' ? ` · ${person(x.personId)?.name}` : ''} · {x.reminders.length ? `påmind ${x.reminders.length} gång${x.reminders.length > 1 ? 'er' : ''}, senast ${formatDate(last!.at)}` : 'inte påmind av stödteamet'}{x.reminders.some((r) => r.escalatedTo) ? ` · lyft till ${person(x.reminders.find((r) => r.escalatedTo)!.escalatedTo)?.name}` : ''}</p>
                </div>
                {(x.ref.handoverId || x.ref.commitmentId) && <button className="btn btn-small" disabled={recent(x)} title={recent(x) ? 'Påmind de senaste tre dagarna' : undefined} onClick={() => remind(x)}>Påminn</button>}
                {x.escalate && target && <button className="btn btn-small btn-primary" onClick={() => remind(x, true)}>Lyft till {target.name.split(' ')[0]}</button>}
                {!x.ref.handoverId && !x.ref.commitmentId && <Link className="btn btn-small" to={`/behov/${x.need.id}`}>Öppna</Link>}
              </div>
            );
          })}
          {g.items.length > 40 && <p className="xs muted">Visar 40 av {g.items.length}.</p>}
        </div>
      ))}
    </section>
  );
}

/* ---------------- Kapacitet ---------------- */

function Capacity() {
  const { db, setBackup } = useStore();
  const c = capacity(db);
  const cands = obstacleCandidates(db);
  return (
    <section className="stack" aria-labelledby="kapacitet">
      <CapacityLevers />
      <h2 id="kapacitet" className="h2">Stöd vi har lovat</h2>
      <p className="small">{c.activeCount} pågående uppdrag{c.cap ? ` av ett tak på ${c.cap}` : ''}, sammanlagt {c.total} timmar i veckan från stödteamet. {c.inflow} behov väntar på besked.{c.cap && c.activeCount >= c.cap ? ' Taket är nått: svara med vägledning, vägvisning eller paus tills ett uppdrag lämnas tillbaka.' : ''}</p>
      <div className="grid">
        {c.rows.map((r) => (
          <div key={r.person.id} className="card card-tight stack">
            <div className="row between"><b>{r.person.name}</b><span className="xs muted">{r.hours} tim/v · reserv i {r.backupFor}</span></div>
            <div className="cap-bar" aria-hidden="true"><span style={{ width: `${Math.min(100, (r.hours / 16) * 100)}%` }} /></div>
            {r.assignments.length === 0 && <p className="xs muted">Inga pågående uppdrag som huvudansvarig.</p>}
            {r.assignments.slice(0, 6).map((x) => (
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
            {r.assignments.length > 6 && <p className="xs muted">och {r.assignments.length - 6} till.</p>}
          </div>
        ))}
      </div>
      {cands.length > 0 && (
        <section className="stack" aria-labelledby="hinderkand">
          <h2 id="hinderkand" className="h2">Möjliga hinder</h2>
          <p className="small muted">Frågor som fått ”inte nu” eller ”inte vi”. Återkommer samma funktion kan det vara ett hinder som behöver en ägare. <Link to="/oversikt/hinder">Till hindren</Link></p>
          {cands.map((x) => <p key={x.actor} className="small"><b>{x.actor}:</b> {x.questions.slice(0, 5).join(' · ')}{x.questions.length > 5 ? ` och ${x.questions.length - 5} till` : ''}</p>)}
        </section>
      )}
    </section>
  );
}

/* ---------------- Mina behov ---------------- */

function Mine({ needs }: { needs: Need[] }) {
  const { person } = useStore();
  const risks = needs.flatMap((n) => risksFor(n));
  const counts = risks.reduce<Record<string, number>>((acc, r) => ({ ...acc, [r.kind]: (acc[r.kind] ?? 0) + 1 }), {});
  const [kind, setKind] = useState('');
  const shownRisks = risks.filter((r) => !kind || r.kind === kind);
  return (
    <section className="stack">
      <h2 className="h2">Frågor som behöver besked</h2>
      {risks.length > 0 && (
        <div className="row">
          {Object.entries(counts).map(([k, v]) => <button key={k} className="card card-tight qkpi-small" aria-pressed={kind === k} onClick={() => setKind(kind === k ? '' : k)}><b>{v}</b> <span className="small muted">{RISK_LABEL[k as keyof typeof RISK_LABEL]}</span></button>)}
        </div>
      )}
      {shownRisks.length === 0 ? <Empty>Allt har en ägare och inget väntar på besked.</Empty> : shownRisks.slice(0, 30).map((r, i) => (
        <Link key={i} to={`/behov/${r.needId}`} className="card card-tight card-link row">
          <span className="chip chip-wait">{RISK_LABEL[r.kind]}</span>
          <div style={{ flex: '1 1 300px' }}><p style={{ fontWeight: 600 }}>{r.text}</p><p className="small muted">{r.needTitle}{r.responsibleId ? ` · ansvarig: ${person(r.responsibleId)?.name}` : ''}</p></div>
        </Link>
      ))}
      <h2 className="h2" style={{ marginTop: 12 }}>Behov du samordnar ({needs.length})</h2>
      <div className="grid">
        {needs.map((n) => (
          <Link key={n.id} to={`/behov/${n.id}`} className="card card-tight card-link">
            <p className="eyebrow">{situation(n)}</p>
            <p style={{ fontWeight: 600, marginTop: 6 }}>{n.title}</p>
            <p className="small muted" style={{ marginTop: 4 }}>{n.unit}</p>
          </Link>
        ))}
      </div>
    </section>
  );
}

/* ---------------- Veckans genomgång ---------------- */

function WeeklyReview({ inflow, follow }: { inflow: InflowItem[]; follow: FollowItem[] }) {
  const { db, person, toast } = useStore();
  const today = new Date().toISOString().slice(0, 10);
  const in14 = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
  const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString();
  const ending = db.needs.filter((n) => n.assignment && n.assignment.closure !== 'avslutat' && n.assignment.endDate >= today && n.assignment.endDate <= in14 && n._access !== 'summary');
  const decisions = db.needs.filter((n) => n.nextDecision && n.nextDecision.due <= in14 && n._access !== 'summary');
  const obstacles = (db.obstacles ?? []).filter((o) => o.status === 'nytt' || (o.level === 'regionledning' && !o.decision));
  const signals = (db.externalSignals ?? []).filter((x) => x.at >= weekAgo);
  const escalate = follow.filter((f) => f.escalate);
  const lev = capacityLevers(db, today);
  const sections: { title: string; items: { text: string; href: string }[] }[] = [
    { title: `Nya behov: ${inflow.length} väntar på besked, ${inflow.filter((x) => x.daysLeft < 0).length} efter fristen`, items: inflow.filter((x) => x.daysLeft <= 2).slice(0, 8).map((x) => ({ text: `${x.need.title} (${x.need.unit}) · ${x.claimedBy ? person(x.claimedBy)?.name : 'ingen ansvarig'}`, href: `/behov/${x.need.id}` })) },
    ...(lev.cap ? [{ title: `Kapacitet: ${lev.activeCount} uppdrag mot taket ${lev.cap}${lev.over ? `, ${lev.over} över` : ''}. ${lev.handBack.length} kan lämnas tillbaka, ${lev.direct.length} kan få vägledning direkt`, items: lev.handBack.slice(0, 4).map((x) => ({ text: `Lämna tillbaka: ${x.need.title}. ${x.why}`, href: `/behov/${x.need.id}?till=uppdrag` })) }] : []),
    { title: `Frågor att lyfta: ${escalate.length}`, items: escalate.map((f) => ({ text: `${f.text} · ${person(f.personId)?.name}, ${f.daysLate} dagar`, href: `/behov/${f.need.id}` })) },
    { title: `Beslut inom två veckor: ${decisions.length}`, items: decisions.map((n) => ({ text: `${n.nextDecision!.what} · ${person(n.nextDecision!.byId)?.name}, ${n.nextDecision!.due}`, href: `/behov/${n.id}` })) },
    { title: `Uppdrag som slutar inom två veckor: ${ending.length}`, items: ending.map((n) => ({ text: `${n.title} · slutar ${n.assignment!.endDate}`, href: `/behov/${n.id}` })) },
    { title: `Hinder som behöver ägare eller beslut: ${obstacles.length}`, items: obstacles.map((o) => ({ text: o.description, href: '/oversikt/hinder' })) },
    { title: `Nya signaler i veckan: ${signals.length}`, items: signals.map((x) => ({ text: x.seen, href: '/framsyn/signaler' })) },
  ];
  const text = sections.map((s) => [s.title, ...s.items.map((i) => `- ${i.text}`)].join('\n')).join('\n\n');
  return (
    <section className="stack" aria-labelledby="gg-h">
      <div>
        <h2 id="gg-h" className="h2">Veckans genomgång</h2>
        <p className="small muted">En dagordning som byggs av läget just nu. Gå igenom den uppifrån och ned, och skriv beslut i behoven.</p>
      </div>
      <div className="row">
        <ShareActions title={`Veckans genomgång ${today}`} text={text} filename={`Veckans genomgång ${today}.txt`} onMessage={(m, k) => toast(m, k)} />
      </div>
      <AiAdvice label="Skriv ett kort veckobrev till ledningen" task="veckobrev" input={text} />
      <ol className="review">
        {sections.map((s) => (
          <li key={s.title} className="card stack">
            <h3 className="h3">{s.title}</h3>
            {s.items.length === 0 ? <p className="small muted">Inget att ta upp.</p> : <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>{s.items.map((i, k) => <li key={k}><Link to={i.href}>{i.text}</Link></li>)}</ul>}
          </li>
        ))}
      </ol>
    </section>
  );
}

/** När det är fullt: vad teamet kan göra med kapacitetsbeskedet, som underlag i veckans genomgång. */
function CapacityLevers() {
  const { db } = useStore();
  const l = capacityLevers(db);
  if (!l.cap || (l.over === 0 && !l.handBack.length && !l.direct.length)) return null;
  return (
    <section className="card card-accent stack" aria-labelledby="lev-h">
      <h2 id="lev-h" className="h2">{l.over > 0 ? `Ni har ${l.over} uppdrag över taket` : 'Så håller ni er under taket'}</h2>
      <p className="small">{l.activeCount} pågående uppdrag mot ett tak på {l.cap}, {l.total} stödtimmar i veckan och {l.inflow} behov som väntar på besked. Här är det ni kan göra. Ta det i <Link to="/samordning/genomgang">veckans genomgång</Link> och besluta tillsammans.</p>
      <div className="lever-grid">
        <section className="stack" aria-labelledby="lev1">
          <h3 id="lev1" className="eyebrow">Kan lämnas tillbaka · {l.handBack.length}</h3>
          <p className="xs muted">Frigör ungefär {l.freed} timmar i veckan. Föreslå avslut i uppdraget.</p>
          {l.handBack.slice(0, 5).map((x) => <Link key={x.need.id} to={`/behov/${x.need.id}?till=uppdrag`} className="lever"><b className="small">{x.need.title}</b><span className="xs muted">{x.why} {x.hours ? `${x.hours} tim/v.` : ''}</span></Link>)}
          {l.handBack.length === 0 && <p className="xs muted">Inga uppdrag är redo att lämnas tillbaka.</p>}
        </section>
        <section className="stack" aria-labelledby="lev2">
          <h3 id="lev2" className="eyebrow">Kan få vägledning direkt · {l.direct.length}</h3>
          <p className="xs muted">Ett kort besked utan uppdrag. Tar inget av taket.</p>
          {l.direct.slice(0, 5).map((x) => <Link key={x.need.id} to={`/behov/${x.need.id}?till=besked&mal=besked-form`} className="lever"><b className="small">{x.need.title}</b><span className="xs muted">{x.why}</span></Link>)}
          {l.direct.length === 0 && <p className="xs muted">Inga nya behov pekar tydligt mot vägledning.</p>}
        </section>
        <section className="stack" aria-labelledby="lev3">
          <h3 id="lev3" className="eyebrow">Kräver ett gemensamt beslut · {l.lateSupport.length}</h3>
          <p className="xs muted">Stödteamets åtaganden som slutar inom en vecka eller redan passerat. Bestäm vad som flyttas.</p>
          {l.lateSupport.slice(0, 5).map((x) => <Link key={x.commitment.id} to={`/behov/${x.need.id}?till=atagande&mal=at-${x.commitment.id}`} className="lever"><b className="small">{x.commitment.what}</b><span className="xs muted">{x.need.title} · senast {formatDate(x.commitment.due)}</span></Link>)}
          {l.lateSupport.length === 0 && <p className="xs muted">Inga åtaganden krockar just nu.</p>}
        </section>
      </div>
    </section>
  );
}

const BESKED_NAMN: Record<string, string> = { vagledning: 'Vägledning', vagvisning: 'Vägvisning', overlamning: 'Överlämning', utforskning: 'Kort utforskning', coachning: 'Tidsatt coachning', strategiskt: 'Strategiskt uppdrag', paus: 'Paus', inget_stod: 'Inget stöd just nu', okand: 'Okänd' };

/** Hur nöjda behovsägarna var med stödet, och varför. Underlag för att innovationsenheten ska bli bättre. */
function Satisfaction() {
  const { db, person } = useStore();
  const s = feedbackSummary(db.needs);
  return (
    <section className="stack" aria-labelledby="nojd-h">
      <div>
        <h2 id="nojd-h" className="h2">Nöjdhet med stödet</h2>
        <p className="small muted">Behovsägarna följer upp när ett behov avslutas, eller två veckor efter ett kort besked. Tre frågor: hur väl stödet hjälpte, om de fick det de behövde och varför.</p>
      </div>
      <div className="grid">
        <div className="card card-tight stack" style={{ gap: 2 }}><b style={{ fontSize: 28 }}>{s.count ? `${s.average} av 5` : '–'}</b><span className="small">snitt av {s.count} svar</span></div>
        <div className="card card-tight stack" style={{ gap: 2 }}><b style={{ fontSize: 28 }}>{s.responseRate} %</b><span className="small">av avslutade behov har följts upp</span></div>
        <div className="card card-tight stack" style={{ gap: 2 }}><b style={{ fontSize: 28 }}>{s.got.ja} / {s.got.delvis} / {s.got.nej}</b><span className="small">fick det de behövde: ja, delvis, nej</span></div>
        <div className="card card-tight stack" style={{ gap: 2 }}><b style={{ fontSize: 28 }}>{s.reopened}</b><span className="small">behov har väckts igen</span></div>
      </div>
      {s.byType.length > 0 && (
        <div className="table-wrap"><table className="table">
          <caption className="sr-only">Nöjdhet per stödform</caption>
          <thead><tr><th>Stödform</th><th>Snitt</th><th>Antal svar</th></tr></thead>
          <tbody>{s.byType.map((x) => <tr key={x.type}><td>{BESKED_NAMN[x.type] ?? x.type}</td><td className="tabular">{x.average} av 5</td><td className="tabular">{x.count}</td></tr>)}</tbody>
        </table></div>
      )}
      {s.lowest.length > 0 && (
        <section className="stack" aria-labelledby="lagst-h">
          <h3 id="lagst-h" className="h2" style={{ fontSize: 19 }}>Det som inte fungerade</h3>
          <p className="small muted">Svar med 1 eller 2. Fråga behovsägaren, och ta det som går igen till veckans genomgång.</p>
          {s.lowest.map(({ n, f }) => <Link key={n.id + f.at} to={`/behov/${n.id}`} className="lever"><b className="small">{n.title} · {f.rating} av 5</b><span className="xs">{f.why}{f.better ? ` Bättre: ${f.better}` : ''}</span><span className="xs muted">{person(f.by)?.name}, {formatDate(f.at)}</span></Link>)}
        </section>
      )}
      <section className="stack" aria-labelledby="senast-h">
        <h3 id="senast-h" className="h2" style={{ fontSize: 19 }}>Senaste svaren</h3>
        {s.recent.length === 0 && <p className="small muted">Inga svar ännu.</p>}
        {s.recent.map(({ n, f }) => <Link key={n.id + f.at} to={`/behov/${n.id}`} className="lever"><b className="small">{n.title} · {f.rating} av 5 · {f.got === 'ja' ? 'fick det de behövde' : f.got === 'delvis' ? 'delvis' : 'fick inte det de behövde'}</b><span className="xs">{f.why}</span><span className="xs muted">{person(f.by)?.name}, {formatDate(f.at)}</span></Link>)}
      </section>
    </section>
  );
}
