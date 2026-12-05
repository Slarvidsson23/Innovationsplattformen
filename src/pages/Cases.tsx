import { useCallback, useMemo, type CSSProperties } from 'react';
import { BackButton } from '../components/navigation';
import { OUTCOME_LABEL, missingEvidence } from '../domain/verification';
import type { CaseEvidence } from '../domain/types';
import { FilterBar, PageHeader, Tag, useFacets, useViewState } from '../components/kit';
import { tagStyle } from '../content/tags';
import { LearnNav } from '../components/SubNav';
// Casebanken: avslutade behov som andra kan lära av.
// Varje fall visar första problembilden, vad som ändrade den, vad teamet prövade och vad det sedan kunde göra självt.
import { Link, useParams } from 'react-router-dom';
import { useStore } from '../store/StoreContext';
import type { Need } from '../domain/types';
import { tests } from '../domain/stage2';
import { formatDate } from '../domain/util';
import { RunChart, DECISION_LABEL } from './Stage2';
import { Icon } from '../components/ui';
import { LearnTabs } from './Colleagues';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { roleOf } from '../domain/access';

export function isCase(n: Need) {
  return n.status === 'avslutad' && !!n.assignment?.nextTimeAnswer;
}

const DECISION_OF: Record<string, string> = { fortsatt: 'Fortsatte', justera: 'Justerade', avsluta: 'Avslutade försöket', infor: 'Införde' };

export default function Cases() {
  const { db, prefs } = useStore();
  const { id } = useParams();
  const cases = useMemo(() => db.needs.filter(isCase), [db]);
  const [state, set] = useViewState('fall', { q: '', sel: {}, sort: 'intresse', group: 'ingen', view: 'kort' });
  const defs = useMemo(() => [
    { id: 'granskning', label: 'Granskning', icon: 'shield' as const, get: (n: Need) => [n.caseInfo?.review?.status === 'verifierat' ? 'Verifierat' : 'Demoexempel'], order: ['Verifierat', 'Demoexempel'] },
    { id: 'gav', label: 'Utfall', icon: 'target' as const, get: (n: Need) => (n.caseInfo?.evidence ? [OUTCOME_LABEL[n.caseInfo.evidence.outcome]] : ['Underlag saknas']) },
    { id: 'tema', label: 'Tema', icon: 'tag' as const, get: (n: Need) => [n.theme], color: true },
    { id: 'forv', label: 'Förvaltning', icon: 'building' as const, get: (n: Need) => [n.unit], color: true },
    { id: 'utfall', label: 'Testbeslut', icon: 'flag' as const, get: (n: Need) => [...new Set(tests(n).filter((t) => t.decision).map((t) => DECISION_OF[t.decision!]))] },
    { id: 'metod', label: 'Metod', icon: 'book' as const, get: (n: Need) => [...(tests(n).length ? ['Små tester'] : []), ...(n.decisions.length ? ['Återblick'] : []), ...(n.commitments.some((c) => /intervju|samtal/i.test(c.what)) ? ['Intervjuer'] : []), ...(n.implementation ? ['Vägval inför införande'] : [])] },
  ], []);
  const text = useCallback((n: Need) => `${n.title} ${n.unit} ${n.theme} ${n.formulations.map((f) => f.text).join(' ')} ${n.assignment?.nextTimeAnswer ?? ''} ${tests(n).map((t) => t.change).join(' ')}`, []);
  const { shown, facets } = useFacets(cases, state, defs, text);
  const sorted = [...shown].sort((a, b) => state.sort === 'titel' ? a.title.localeCompare(b.title, 'sv') : state.sort === 'nyast' ? (b.assignment?.endDate ?? '').localeCompare(a.assignment?.endDate ?? '') : Number(prefs.interests.includes(b.theme)) - Number(prefs.interests.includes(a.theme)));
  const c = id ? cases.find((x) => x.id === id) : undefined;
  if (id && c) return <CaseView n={c} />;
  return (
    <div className="page stack-lg">
      <LearnNav />
      <LearnTabs current="fall" />
      <PageHeader eyebrow="Fall från regionen" icon="map" title="Se hur andra har gjort"
        lead="Varje fall visar vad teamet först trodde, vad de såg, vad de testade och vad nästa team kan pröva. Använd ett fall som mall för ert eget test." />
      <FilterBar label="Sök och filtrera fall" state={state} set={set} facets={facets} total={cases.length} shown={shown.length}
        placeholder="Sök på problem, lärdom eller förvaltning" sorts={[['intresse', 'Mina intressen först'], ['nyast', 'Nyast först'], ['titel', 'Titel A–Ö']]} />
      <div className="grid stagger">
        {sorted.map((n) => {
          const t = tests(n).find((x) => x.status === 'beslutat');
          return (
            <Link key={n.id} to={`/fall/${n.id}`} className="card card-link stack case-card ncard" style={tagStyle(n.theme) as CSSProperties}>
              <span className="row" style={{ gap: 6 }}><Origin n={n} /><Tag value={n.unit} /><Tag value={n.theme} />{prefs.interests.includes(n.theme) && <span className="chip chip-action"><Icon name="star" size={12} /> Ditt intresse</span>}</span>
              <h2 className="h2" style={{ fontSize: '1.2rem' }}>{n.title}</h2>
              <p className="small"><span className="muted">Först trodde de:</span> <i>{n.formulations[0]?.text}</i></p>
              <p className="small"><span className="muted">Sedan såg de:</span> {n.formulations.at(-1)?.text}</p>
              {t && <p className="small"><span className="muted">De testade:</span> {t.change}</p>}
              <p className="small" style={{ fontWeight: 600, color: 'var(--good-ink)' }}><Icon name="bulb" size={14} /> Lärdom: ”{n.assignment!.nextTimeAnswer}”</p>
            </Link>
          );
        })}
      </div>
      <p className="tertiary">Varje fall är märkt med sitt ursprung. Ett dokumenterat fall är granskat av verksamheten. Ett demoexempel är påhittat för att visa formatet. Alla fall i demonstrationen är demoexempel.</p>
    </div>
  );
}

function CaseView({ n }: { n: Need }) {
  const { me, person } = useStore();
  const a = n.assignment!;
  const done = tests(n).filter((t) => t.status === 'beslutat');
  const retro = n.decisions.find((d) => d.kind === 'aterblick');
  const infor = n.decisions.find((d) => d.kind === 'infor');
  const lead = a.localLeadId;
  const owner = n.participants.find((p) => p.role === 'helhetsagare')?.personId;
  const selfShown = [...Object.entries(a.capabilityStatus ?? {}).filter(([, v]) => v.state === 'sjalva').map(([, v]) => v.evidence ?? ''), ...a.observations].filter(Boolean);
  return (
    <div className="page page-narrow stack-lg">
      <LearnNav />
      <BackButton fallback="/fall" />
      <div>
        <div className="row" style={{ gap: 6 }}><Origin n={n} /><p className="eyebrow">{n.unit} · {n.theme} · avslutat för stödets del</p></div>
        <h1 className="h1" style={{ marginTop: 6 }}>{n.title}</h1>
      </div>

      <CaseEvidenceCard n={n} />
      <CaseReviewPanel n={n} />

      <ol className="case-story">
        <li>
          <h2 className="h2" style={{ fontSize: 18 }}>Första problembilden</h2>
          <p>{n.formulations[0]?.text}</p>
        </li>
        <li>
          <h2 className="h2" style={{ fontSize: 18 }}>Det som ändrade bilden</h2>
          {n.formulations.slice(1).map((f, i) => <p key={i}>{f.reason} <strong>Ny bild:</strong> {f.text}</p>)}
          {retro?.otherExplanations && <p className="small muted">Andra förklaringar de prövade: {retro.otherExplanations}</p>}
        </li>
        <li>
          <h2 className="h2" style={{ fontSize: 18 }}>Det de prövade</h2>
          {done.length === 0 && <p className="muted">Inget test registrerat.</p>}
          {done.map((t) => (
            <div key={t.id} className="stack" style={{ gap: 8 }}>
              <p><strong>{t.change}.</strong> Förutsägelse: {t.prediction} <span className="muted">Säkerhet före {t.confidenceBefore} %, efter {t.confidenceAfter} %.</span></p>
              <RunChart t={t} />
              <p>{t.result}</p>
              <p className="small"><strong>Beslut:</strong> {DECISION_LABEL[t.decision!]}. {t.decisionText}</p>
            </div>
          ))}
          {infor && <p className="small"><strong>Införandebeslut:</strong> {infor.decision} <span className="muted">({infor.level === 'ledningen' ? 'ledningen' : 'inom eget mandat'}, {formatDate(infor.at)})</span></p>}
        </li>
        {n.caseInfo && (
          <li>
            <h2 className="h2" style={{ fontSize: 18 }}>Vad som ändrades i vardagen</h2>
            <p>{n.caseInfo.behaviourChange}</p>
            <p className="small"><strong>Så följer verksamheten upp det:</strong> {n.caseInfo.followUp}</p>
          </li>
        )}
        <li>
          <h2 className="h2" style={{ fontSize: 18 }}>Det verksamheten sedan kunde göra själv</h2>
          {selfShown.length ? <ul style={{ margin: 0, paddingLeft: 18 }}>{selfShown.map((x, i) => <li key={i}>{x}</li>)}</ul> : <p className="muted">Inte registrerat.</p>}
        </li>
        <li>
          <h2 className="h2" style={{ fontSize: 18 }}>Lärdomen</h2>
          <blockquote className="card card-tight lesson" style={{ fontSize: 18 }}>”{a.nextTimeAnswer}”</blockquote>
          {retro?.doubleLoop === 'ompröva' && <p className="small"><Icon name="spark" size={16} /> De omprövade ett antagande, inte bara arbetssättet: {retro.doubleLoopText}</p>}
        </li>
      </ol>

      <section className="card card-tint stack" aria-labelledby="prova">
        <h2 id="prova" className="h2" style={{ fontSize: 18 }}>Det här kan nästa team pröva</h2>
        {n.caseInfo && <p className="small"><strong>Undersök i er egen miljö:</strong> {n.caseInfo.investigate}</p>}
        {done.length > 0 && <UseAsTemplate n={n} />}
        <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
          {done.map((t) => <li key={t.id}>Samma test i er verksamhet: {t.change.charAt(0).toLowerCase() + t.change.slice(1)}. Mät {t.measure.toLowerCase()} i minst sex veckor före.</li>)}
          {retro?.canChange && <li>Bestäm i förväg vad som skulle ändra ert beslut. De bestämde: {retro.canChange.charAt(0).toLowerCase() + retro.canChange.slice(1)}</li>}
          <li>Börja med att pröva er egen problembild. Deras första formulering visade sig vara fel.</li>
        </ul>
      </section>

      <section className="card stack" aria-labelledby="kollega">
        <h2 id="kollega" className="h2" style={{ fontSize: 18 }}>Hitta en kollega</h2>
        {me ? (
          <>
            <p className="small">De här personerna ledde arbetet och kan berätta mer:</p>
            {[lead, owner].filter((x, i, arr) => x && arr.indexOf(x) === i).map((pid) => <p key={pid} className="small"><strong>{person(pid)?.name}</strong>, {person(pid)?.title}</p>)}
            <Link to={`/kollegor?q=${encodeURIComponent(n.title.split(' ')[0])}`} className="btn btn-small" style={{ alignSelf: 'flex-start' }}>Fråga dem via Hitta en kollega</Link>
            <p className="xs muted">Personerna väljer själva om de vill synas.</p>
          </>
        ) : <p className="small">Logga in för att se vem som ledde arbetet och kan berätta mer.</p>}
      </section>
    </div>
  );
}

/** Använd testupplägget som mall i ett eget behov. */
function UseAsTemplate({ n }: { n: Need }) {
  const { db, me } = useStore();
  const nav = useNavigate();
  const mine = me ? db.needs.filter((x) => x.id !== n.id && x.status === 'pagar' && ['helhetsagare', 'lokal', 'samordnare'].includes(roleOf(x, me.id) ?? '')) : [];
  const [target, setTarget] = useState(mine[0]?.id ?? '');
  if (!me) return <p className="small"><strong>Använd testupplägget som mall:</strong> logga in för att föra över det till ett eget behov.</p>;
  if (!mine.length) return <p className="small"><strong>Använd testupplägget som mall:</strong> du behöver ett pågående behov först. <Link to="/guide?ny=1">Beskriv ett behov</Link>.</p>;
  return (
    <div className="row" style={{ alignItems: 'flex-end' }}>
      <div className="field" style={{ flex: '1 1 260px' }}>
        <label htmlFor="mall-till">Använd testupplägget som mall i</label>
        <select id="mall-till" className="input" value={target} onChange={(e) => setTarget(e.target.value)}>{mine.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}</select>
      </div>
      <button className="btn btn-primary" onClick={() => nav(`/behov/${target}?till=tester&mall=${n.id}`)}>Använd som mall</button>
    </div>
  );
}

function Origin({ n }: { n: Need }) {
  const r = n.caseInfo?.review;
  if (r?.status === 'verifierat') return <span className="chip chip-good" title="Granskat och godkänt av verksamheten"><Icon name="check" size={12} /> Verifierat fall</span>;
  if (r?.status === 'granskas') return <span className="chip chip-wait" title="Verksamheten granskar fallet">Granskas</span>;
  const doc = n.caseInfo?.origin === 'dokumenterat';
  return <span className={`chip ${doc ? 'chip-good' : ''}`} title={doc ? 'Granskat av verksamheten' : 'Påhittat för att visa formatet'}>{doc ? 'Dokumenterat fall' : 'Demoexempel'}</span>;
}

/** Granskning: den ansvariga chefen och den lokala ledaren godkänner innan fallet märks verifierat och publiceras som öppna data. */
function CaseReviewPanel({ n }: { n: Need }) {
  const { me, person, caseReview } = useStore();
  const [checks, setChecks] = useState({ facts: false, noPersonalData: false, openData: false });
  const [note, setNote] = useState('');
  if (!me) return null;
  const r = n.caseInfo?.review;
  const involved = n.participants.some((p) => p.personId === me.id) || me.isCoordinator;
  if (!involved && !r) return null;
  if (r?.status === 'verifierat') {
    return <section className="card card-good stack" style={{ gap: 6 }} aria-label="Verifiering"><b><Icon name="check" size={16} /> Verifierat {formatDate(r.verifiedAt)}</b><span className="small">Godkänt av {r.approvals.map((a) => person(a.by)?.name).join(' och ')}. Fallet får publiceras som öppna data enligt CC0.</span></section>;
  }
  if (!r || r.status === 'atervisat') {
    return involved ? (
      <section className="card stack" aria-label="Verifiering">
        <span className="eyebrow"><Icon name="shield" size={14} /> {r ? 'Återvisat' : 'Demoexempel'}</span>
        {r?.returned && <p className="small"><b>{person(r.returned.by)?.name}:</b> <i>{r.returned.note}</i></p>}
        <p className="small">Ett fall märks som verifierat först när den ansvariga chefen och den lokala ledaren har bekräftat att fakta stämmer, att texten saknar person- och patientuppgifter och att det får publiceras som öppna data.</p>
        <button className="btn btn-primary" style={{ alignSelf: 'flex-start' }} onClick={() => caseReview(n.id, { type: 'begar' })}>Be verksamheten granska fallet</button>
      </section>
    ) : null;
  }
  const mine = r.reviewers.includes(me.id) && !r.approvals.some((a) => a.by === me.id);
  return (
    <section className={`card stack ${mine ? 'card-accent' : 'card-wait'}`} aria-labelledby="gr-h">
      <span id="gr-h" className="eyebrow"><Icon name="shield" size={14} /> Granskas</span>
      <p className="small">Begärd av {person(r.requestedBy)?.name} {formatDate(r.requestedAt)}. Granskare: {r.reviewers.map((id) => `${person(id)?.name}${r.approvals.some((a) => a.by === id) ? ' (godkänt)' : ''}`).join(', ')}.</p>
      {mine && (
        <div className="stack">
          {([['facts', 'Fakta i fallet stämmer'], ['noPersonalData', 'Texten saknar person- och patientuppgifter'], ['openData', 'Fallet får publiceras som öppna data (CC0)']] as const).map(([k, l]) => (
            <label key={k} className={`checkbox ${checks[k] ? 'checked' : ''}`}><input type="checkbox" checked={checks[k]} onChange={(e) => setChecks({ ...checks, [k]: e.target.checked })} /><span>{l}</span></label>
          ))}
          <div className="field"><label htmlFor="gr-not">Kommentar (krävs om du återvisar)</label><input id="gr-not" type="text" value={note} onChange={(e) => setNote(e.target.value)} /></div>
          <div className="row">
            <button className="btn btn-primary" disabled={!checks.facts || !checks.noPersonalData || !checks.openData} onClick={() => caseReview(n.id, { type: 'godkann', ...checks, note })}>Godkänn fallet</button>
            <button className="btn btn-ghost" onClick={() => caseReview(n.id, { type: 'atervisa', note })}>Återvisa med kommentar</button>
          </div>
        </div>
      )}
    </section>
  );
}

/** Vad förändringen gav: utgångsläge, mätperiod, resultat, beslut och uppföljning. Den som deltog fyller i, och utan det kan fallet inte verifieras. */
function CaseEvidenceCard({ n }: { n: Need }) {
  const { me, person, caseReview, db } = useStore();
  const e = n.caseInfo?.evidence;
  const canEdit = !!me && n.participants.some((p) => p.personId === me.id) && n.caseInfo?.review?.status !== 'verifierat';
  const [edit, setEdit] = useState(false);
  const [f, setF] = useState<CaseEvidence>(e ?? { baseline: '', period: '', result: '', decision: '', outcome: 'infort', followUpBy: me?.id ?? '', followUpAt: '' });
  const miss = missingEvidence(e);
  if (edit) {
    return (
      <section className="card stack" aria-labelledby="ev-h">
        <h2 id="ev-h" className="h2">Vad förändringen gav</h2>
        {([['baseline', 'Utgångsläge', 'Till exempel: 40 samtal per förmiddag, mätt i två veckor'], ['period', 'Mätperiod', 'Till exempel: fyra veckor i september'], ['result', 'Resultat', 'Vad ni mätte efter förändringen'], ['decision', 'Beslut', 'Vad som beslutades utifrån resultatet']] as [keyof CaseEvidence, string, string][]).map(([k, l, ph]) => (
          <div key={k} className="field"><label htmlFor={`ev-${k}`}>{l}</label><input id={`ev-${k}`} type="text" value={String(f[k] ?? '')} placeholder={ph} onChange={(x) => setF({ ...f, [k]: x.target.value })} /></div>
        ))}
        <div className="row">
          <div className="field" style={{ flex: '1 1 200px' }}><label htmlFor="ev-utfall">Utfall</label><select id="ev-utfall" className="input" value={f.outcome} onChange={(x) => setF({ ...f, outcome: x.target.value as CaseEvidence['outcome'] })}>{Object.entries(OUTCOME_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
          <div className="field" style={{ flex: '1 1 200px' }}><label htmlFor="ev-vem">Följer upp</label><select id="ev-vem" className="input" value={f.followUpBy} onChange={(x) => setF({ ...f, followUpBy: x.target.value })}><option value="">Välj …</option>{n.participants.map((p) => <option key={p.personId} value={p.personId}>{db.people.find((x) => x.id === p.personId)?.name}</option>)}</select></div>
          <div className="field" style={{ flex: '1 1 160px' }}><label htmlFor="ev-nar">Följs upp</label><input id="ev-nar" type="date" value={f.followUpAt} onChange={(x) => setF({ ...f, followUpAt: x.target.value })} /></div>
        </div>
        <p className="xs muted">Ett försök som avslutades är också ett fall. Skriv varför, så slipper nästa team göra samma sak.</p>
        <div className="row"><button className="btn btn-primary" onClick={() => { caseReview(n.id, { type: 'underlag', evidence: f }); setEdit(false); }}>Spara underlaget</button><button className="btn" onClick={() => setEdit(false)}>Avbryt</button></div>
      </section>
    );
  }
  return (
    <section className="card stack" aria-labelledby="ev-h">
      <div className="row between"><h2 id="ev-h" className="h2">Vad förändringen gav</h2>{canEdit && <button className="btn btn-small" onClick={() => setEdit(true)}>{e ? 'Ändra underlaget' : 'Fyll i underlaget'}</button>}</div>
      {e ? (
        <dl className="check-list">
          <div><dt>Utgångsläge</dt><dd>{e.baseline}</dd></div>
          <div><dt>Mätperiod</dt><dd>{e.period}</dd></div>
          <div><dt>Resultat</dt><dd>{e.result}</dd></div>
          <div><dt>Beslut</dt><dd>{e.decision} <span className="chip">{OUTCOME_LABEL[e.outcome]}</span></dd></div>
          <div><dt>Uppföljning</dt><dd>{person(e.followUpBy)?.name ?? 'Ingen vald'}, {formatDate(e.followUpAt)}{e.held ? `. Höll förändringen: ${e.held}` : ''}</dd></div>
        </dl>
      ) : <p className="small muted">Underlaget saknas: {miss.join(', ')}. Utan det kan fallet inte verifieras.</p>}
    </section>
  );
}
