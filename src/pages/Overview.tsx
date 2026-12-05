import { CoordinationNav } from '../components/SubNav';
import { useState, type ReactNode } from 'react';
import { beskedDue } from '../domain/actions';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useStore } from '../store/StoreContext';
import { metrics, signals, visibleInOverview, waitingBySupport, weeklySeries, type Signal } from '../domain/insights';
import { Landscape, MetricTiles, RepToggle, Tabs, WaitBars, WeekBars, useRepresentation } from '../components/viz';
import { Icon } from '../components/ui';
import { networkGoal } from '../domain/engagement';
import { OBSTACLE_STATUS, canDecideObstacle, obstacleDecider } from '../domain/coordination';
import { canSeeOverview } from '../domain/org';
import type { Obstacle } from '../domain/types';
import { formatDate } from '../domain/util';
import { tests } from '../domain/stage2';
import { DECISION_LABEL } from './Stage2';
import type { TestDecision } from '../domain/types';

type Tab = 'beslut' | 'landskap' | 'vantar' | 'signaler' | 'hinder' | 'matning' | 'paverkan';

const SIGNAL_LABEL: Record<Signal['kind'], string> = { liknande: 'Liknande behov', flaskhals: 'Väntar hos stödet', tema: 'Återkommande tema', larande: 'Lärdom att dela' };

export default function Overview() {
  const { db, me } = useStore();
  const { tab = 'beslut' } = useParams();
  const nav = useNavigate();
  const [rep, setRep] = useRepresentation();
  const live = db.needs.filter((n) => n.status !== 'utkast');
  const { prefs } = useStore();
  const sigs = signals(db).sort((a, b) => {
    const hit = (x: Signal) => x.needIds.some((id) => prefs.interests.includes(db.needs.find((n) => n.id === id)?.theme ?? ''));
    return Number(hit(b)) - Number(hit(a));
  });
  const t = (['beslut', 'landskap', 'vantar', 'signaler', 'hinder', 'matning', 'paverkan'].includes(tab) ? tab : 'beslut') as Tab;
  const [theme, setTheme] = useState('');
  const [unit, setUnit] = useState('');
  const shown = live.filter((n) => (!theme || n.theme === theme) && (!unit || n.unit === unit));

  if (!canSeeOverview(me)) {
    return (
      <div className="page page-narrow stack">
        <h1 className="h1">Översikt</h1>
        <p className="lead">Sammanställningar över många behov är till för stödteamet och ledningen, från verksamhetschef och uppåt.</p>
        <p>Dina egna behov och det som väntar på dig finns under <Link to="/behov">Behov</Link> och <Link to="/idag">Idag</Link>. {me ? <>Om du är chef kan du ändra din nivå i <Link to="/profil">Min profil</Link>.</> : 'Logga in för att se dina behov.'}</p>
      </div>
    );
  }

  return (
    <div className="page stack-lg">
      <CoordinationNav />
      <div className="row between" style={{ alignItems: 'flex-end' }}>
        <div>
          <h1 className="h1">Översikt</h1>
          <p className="lead" style={{ marginTop: 6 }}>Var behoven befinner sig, var det väntar och vad vi lär oss. Måtten gäller flödet, aldrig enskilda medarbetare.</p>
        </div>
        <RepToggle value={rep} onChange={setRep} />
      </div>
      <Tabs<Tab> label="Översiktens delar" value={t} onChange={(v) => nav(`/oversikt/${v}`)} options={[
        ['beslut', <><Icon name="target" size={18} /> Tre frågor</>],
        ['landskap', <><Icon name="map" size={18} /> Landskap</>],
        ['vantar', <><Icon name="hub" size={18} /> Var det väntar</>],
        ['signaler', <><Icon name="spark" size={18} /> Signaler {sigs.length > 0 && <span className="badge">{sigs.length}</span>}</>],
        ['hinder', <><Icon name="x" size={18} /> Hinder {(db.obstacles ?? []).filter((o) => o.status !== 'lost').length > 0 && <span className="badge">{(db.obstacles ?? []).filter((o) => o.status !== 'lost').length}</span>}</>],
        ['matning', <><Icon name="chart" size={18} /> Mätning</>],
        ['paverkan', <><Icon name="flag" size={18} /> Påverkan</>],
      ]} />

      {t === 'beslut' && <ThreeQuestions />}

      {t === 'landskap' && (
        <section className="card stack" aria-labelledby="ls">
          <div>
            <h2 id="ls" className="h2">Portföljlandskapet</h2>
            <p className="small muted">Varje prick är ett behov. Den flyttar åt höger när arbetet går framåt. {me?.isCoordinator ? 'Som samordnare ser du alla behov.' : 'Du ser namnet på de behov du deltar i.'}</p>
          </div>
          <div className="row">
            <div className="field" style={{ flex: '0 1 220px' }}><label htmlFor="f-tema">Tema</label><select id="f-tema" className="input" value={theme} onChange={(e) => setTheme(e.target.value)}><option value="">Alla teman</option>{[...new Set(live.map((n) => n.theme))].sort().map((x) => <option key={x}>{x}</option>)}</select></div>
            <div className="field" style={{ flex: '0 1 240px' }}><label htmlFor="f-forv">Verksamhet</label><select id="f-forv" className="input" value={unit} onChange={(e) => setUnit(e.target.value)}><option value="">Alla verksamheter</option>{[...new Set(live.map((n) => n.unit))].sort().map((x) => <option key={x}>{x}</option>)}</select></div>
            {(theme || unit) && <button className="btn btn-small btn-ghost" style={{ alignSelf: 'flex-end' }} onClick={() => { setTheme(''); setUnit(''); }}>Visa alla</button>}
          </div>
          <Landscape needs={shown} me={me} rep={rep} />
        </section>
      )}

      {t === 'vantar' && (
        <section className="card stack" aria-labelledby="vt">
          <div>
            <h2 id="vt" className="h2">Var det väntar</h2>
            <p className="small muted">Öppna frågor per stödfunktion. Orange del har passerat svarsfristen. Det visar kapacitet, inte vem som är långsam.</p>
          </div>
          {rep === 'visuell' ? <WaitBars rows={waitingBySupport(db)} /> : (
            <table className="table"><thead><tr><th>Var</th><th>Öppna</th><th>Efter fristen</th><th>Äldsta, dagar</th></tr></thead>
              <tbody>{waitingBySupport(db).map((r) => <tr key={r.id}><td>{r.label}</td><td>{r.open}</td><td>{r.overdue}</td><td>{r.oldestDays}</td></tr>)}</tbody></table>
          )}
          <p className="small">Ett ärligt <b>”inte nu, tidigast i mars”</b> är bättre än tystnad. Då kan den ansvariga chefen välja en annan väg.</p>
          {(() => { const g = networkGoal(db); return <div className={`card card-tight ${g.met ? 'card-good' : 'card-wait'}`}><p className="small"><b>Stödnätverkets gemensamma mål:</b> {g.text.toLowerCase()}. {g.met ? 'Uppfyllt just nu.' : `Just nu står ${g.late} av ${g.open} över tiden.`} Målet gäller nätverket tillsammans och visar inte vem som ligger efter.</p></div>; })()}
        </section>
      )}

      {t === 'signaler' && (
        <section className="stack" aria-labelledby="sg">
          <div>
            <h2 id="sg" className="h2">Signaler</h2>
            <p className="small muted">Mönster som verktyget ser i behoven. En signal är ett förslag att titta närmare, inte en slutsats.</p>
          </div>
          <ThemeWatch />
          {sigs.length === 0 && <p className="muted">Inga signaler just nu.</p>}
          <div className="grid">
            {sigs.map((s) => (
              <article key={s.id} className={`card stack signal signal-${s.kind}`}>
                <span className="eyebrow">{SIGNAL_LABEL[s.kind]}</span>
                <h3 className="h2" style={{ fontSize: 18 }}>{s.title}</h3>
                <p className="small"><b>Det vi ser:</b> {s.seen}</p>
                <p className="small"><b>Varför det spelar roll:</b> {s.why}</p>
                <p className="small"><b>Förslag:</b> {s.suggestion}</p>
                <Watch signalId={s.id} />
                <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
                  {s.needIds.map((id) => { const n = db.needs.find((x) => x.id === id)!; return <li key={id}>{visibleInOverview(n, me) ? <Link to={`/behov/${id}`}>{n.title}</Link> : <span className="muted">Ett behov i {n.unit}</span>}</li>; })}
                </ul>
              </article>
            ))}
          </div>
        </section>
      )}

      {t === 'signaler' && (
        <Link to="/framsyn/signaler" className="card card-tight card-link row">
          <Icon name="compass" size={22} color="var(--action)" />
          <span style={{ flex: '1 1 300px' }}><b>Signaler utifrån finns under Idékraft och framsyn</b><br /><span className="small muted">{(db.externalSignals ?? []).length} signalkort, {(db.challenges ?? []).filter((c) => c.status === 'oppen').length} öppna utmaningsfrågor från ledningen och {(db.scenarios ?? []).length} scenarier.</span></span>
          <span className="small">Öppna →</span>
        </Link>
      )}
      {t === 'hinder' && <Obstacles />}
      {t === 'matning' && <Measures />}
      {t === 'paverkan' && <Impact />}
    </div>
  );
}

/** Bevakning: från signal till vem som bevakar, vad som skulle få oss att agera och vilket beslut den kan påverka. */
function Watch({ signalId }: { signalId: string }) {
  const { db, me, person, watchSignal } = useStore();
  const w = db.signalWatches?.[signalId];
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ trigger: '', decision: '' });
  if (w) {
    return (
      <div className="card card-tight stack" style={{ background: 'var(--sunk)', gap: 4 }}>
        <p className="xs" style={{ fontWeight: 700 }}>Bevakas av {person(w.ownerId)?.name}</p>
        <p className="small"><b>Vi agerar om:</b> {w.trigger}</p>
        <p className="small"><b>Kan påverka beslutet:</b> {w.decision}</p>
        {me?.id === w.ownerId && <button className="btn btn-small btn-ghost" style={{ alignSelf: 'flex-start', padding: 0 }} onClick={() => watchSignal(signalId, null)}>Sluta bevaka</button>}
      </div>
    );
  }
  if (!me) return null;
  return open ? (
    <div className="card card-tight stack" style={{ background: 'var(--sunk)' }}>
      <div className="field"><label htmlFor={`trig-${signalId}`}>Vad skulle få oss att agera?</label><input id={`trig-${signalId}`} type="text" value={f.trigger} onChange={(e) => setF({ ...f, trigger: e.target.value })} placeholder="Till exempel: ett fjärde behov om samma sak" /></div>
      <div className="field"><label htmlFor={`dec-${signalId}`}>Vilket beslut kan signalen påverka?</label><input id={`dec-${signalId}`} type="text" value={f.decision} onChange={(e) => setF({ ...f, decision: e.target.value })} placeholder="Till exempel: om temat blir ett strategiskt uppdrag" /></div>
      <div className="row"><button className="btn btn-small btn-primary" onClick={() => { watchSignal(signalId, f); if (f.trigger.trim() && f.decision.trim()) setOpen(false); }}>Bevaka</button><button className="btn btn-small btn-ghost" onClick={() => setOpen(false)}>Avbryt</button></div>
    </div>
  ) : <button className="btn btn-small" style={{ alignSelf: 'flex-start' }} onClick={() => setOpen(true)}>Bevaka signalen</button>;
}

/** Påverkan: linsen för ledningen. Sammanställda resultat, mönster och hinder över många behov. */
function Impact() {
  const { db, me, toast } = useStore();
  const [showBrief, setShowBrief] = useState(false);
  const [brief, setBrief] = useState('');
  const live = db.needs.filter((n) => n.status !== 'utkast');
  const decided = live.flatMap((n) => tests(n).filter((t) => t.status === 'beslutat'));
  const byDecision = (['fortsatt', 'justera', 'avsluta', 'infor'] as TestDecision[]).map((d) => ({ d, n: decided.filter((t) => t.decision === d).length }));
  const max = Math.max(1, ...byDecision.map((x) => x.n));
  const infor = live.flatMap((n) => n.decisions.filter((d) => d.kind === 'infor').map((d) => ({ n, d })));
  const reframed = live.flatMap((n) => n.decisions.filter((d) => d.doubleLoop === 'ompröva').map((d) => ({ n, d })));
  const barriers = live.flatMap((n) => n.handovers.filter((h) => h.status === 'inte_nu' || h.status === 'inte_vi' || (h.status === 'tillbakalamnad' && (h.notNowUntil || h.suggestion))).map((h) => ({ n, h, actor: db.supportActors.find((a) => a.id === db.people.find((p) => p.id === h.toId)?.supportActorId)?.name ?? 'Övriga' })));
  const sigs = signals(db).filter((s) => s.kind === 'liknande' || s.kind === 'tema');
  const vis = (id: string) => visibleInOverview(db.needs.find((x) => x.id === id)!, me);
  return (
    <div className="stack-lg">
      <div className="row between">
        <p className="lead" style={{ maxWidth: 760 }}>Linsen för ledningen: vad stödet har lett till, vilka antaganden som omprövats och vilka hinder som går över en enskild verksamhet.</p>
        <button className="btn" onClick={() => {
          const ob = (db.obstacles ?? []).filter((o) => o.status !== 'lost');
          const text = ['Ledningsunderlag från Innovationsplattformen', '',
            'Hinder som behöver beslut:', ...ob.map((o) => `- ${o.description} Ägs av: ${o.owningFunction}. Nivå: ${o.level === 'regionledning' ? 'regionledningen' : 'förvaltningen'}. ${o.needIds.length} behov berörs.`), '',
            'Beslut efter test:', ...byDecision.map((x) => `- ${DECISION_LABEL[x.d]}: ${x.n}`), '',
            'Införandebeslut:', ...infor.map(({ n, d }) => `- ${n.unit}: ${d.decision}`), '',
            'Antaganden som omprövats:', ...reframed.map(({ n, d }) => `- ${d.doubleLoopText} (${n.unit})`), '',
            'Mönster:', ...sigs.map((x) => `- ${x.title}. ${x.seen}`)].join('\n');
          try { navigator.clipboard?.writeText(text).then(() => toast('Ledningsunderlaget är kopierat.'), () => toast('Kunde inte kopiera. Markera texten under Visa underlaget.', 'fel')); } catch { /* visas nedan */ }
          setShowBrief(!showBrief); setBrief(text);
        }}>Kopiera som ledningsunderlag</button>
      </div>
      {showBrief && <pre className="export" aria-label="Ledningsunderlaget som text">{brief}</pre>}
      {(db.obstacles ?? []).filter((o) => o.status !== 'lost').length > 0 && (
        <section className="card card-wait stack">
          <h2 className="h2" style={{ fontSize: 18 }}>Hinder som behöver beslut</h2>
          {(db.obstacles ?? []).filter((o) => o.status !== 'lost').map((o) => <p key={o.id} className="small"><b>{o.owningFunction}</b> · {o.level === 'regionledning' ? 'regionledningen' : 'förvaltningen'} beslutar · {o.needIds.length} behov: {o.description}{o.decision ? <> <span className="chip chip-good">Beslut: {o.decision.text}</span></> : null}</p>)}
          <Link to="/oversikt/hinder" className="small">Till hindren</Link>
        </section>
      )}
      <section className="grid">
        <div className="card stack">
          <h2 className="h2" style={{ fontSize: 18 }}>Beslut efter test</h2>
          <p className="xs muted">{decided.length} tester har lett till ett beslut. Ett välgrundat beslut att avsluta räknas också som ett resultat.</p>
          {byDecision.map((x) => <div key={x.d} className="bar-row" style={{ gridTemplateColumns: 'minmax(120px, 200px) minmax(0,1fr) auto' }}><span className="small">{DECISION_LABEL[x.d]}</span><div className="bar-track"><span className="bar-fill" style={{ width: `${(x.n / max) * 100}%` }} /></div><span className="bar-num">{x.n}</span></div>)}
        </div>
        <div className="card stack">
          <h2 className="h2" style={{ fontSize: 18 }}>Införandebeslut</h2>
          {infor.length === 0 ? <p className="small muted">Inga ännu.</p> : infor.map(({ n, d }) => <p key={d.id} className="small"><b>{vis(n.id) ? <Link to={`/behov/${n.id}`}>{n.title}</Link> : n.unit}:</b> {d.decision} <span className="xs muted">({d.level === 'ledningen' ? 'lämnat till ledningen' : 'inom eget mandat'})</span></p>)}
        </div>
      </section>
      <section className="card stack">
        <h2 className="h2" style={{ fontSize: 18 }}>Antaganden och regler som omprövats</h2>
        <p className="xs muted">Dubbelloopsfrågan i återblickarna. Här syns regler och mål som kan behöva ändras på en högre nivå.</p>
        {reframed.length === 0 ? <p className="small muted">Inga ännu.</p> : reframed.map(({ n, d }) => <p key={d.id} className="small">{d.doubleLoopText} <span className="xs muted">· {n.unit}</span></p>)}
      </section>
      <section className="grid">
        <div className="card stack">
          <h2 className="h2" style={{ fontSize: 18 }}>Hinder som stoppat arbete</h2>
          <p className="xs muted">Frågor som fått ”inte nu” eller ”inte vi”. Om samma stödfunktion återkommer kan det vara ett hinder som behöver lösas över förvaltningsgränsen.</p>
          {barriers.length === 0 ? <p className="small muted">Inga just nu.</p> : barriers.map(({ n, h, actor }) => <p key={h.id} className="small"><b>{actor}:</b> {h.question} <span className="xs muted">· {n.unit}</span></p>)}
        </div>
        <div className="card stack">
          <h2 className="h2" style={{ fontSize: 18 }}>Mönster</h2>
          {sigs.length === 0 ? <p className="small muted">Inga just nu.</p> : sigs.map((s) => <p key={s.id} className="small"><b>{s.title}.</b> {s.seen}</p>)}
          <Link to="/oversikt/signaler" className="small">Alla signaler</Link>
        </div>
      </section>
    </div>
  );
}

function ThemeWatch() {
  const { db, me, watchTheme } = useStore();
  if (!me) return null;
  const themes = [...new Set(db.needs.filter((n) => n.status !== 'utkast').map((n) => n.theme))].sort();
  return (
    <div className="card card-tight stack">
      <p className="small"><b>Bevaka ett tema.</b> Du får en notis när ett nytt behov inom temat kommer in. Du ser vad det gäller först om du deltar i behovet.</p>
      <div className="row">{themes.map((t) => { const on = (db.themeWatches?.[t] ?? []).includes(me.id); return <button key={t} className={`btn btn-small ${on ? 'btn-primary' : ''}`} aria-pressed={on} onClick={() => watchTheme(t, !on)}>{on ? '✓ ' : ''}{t}</button>; })}</div>
    </div>
  );
}

/** Hinder: något som stoppar arbete i flera behov och som en ansvarig funktion behöver lösa. */
function Obstacles() {
  const { db, me, person, obstacle } = useStore();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState<{ description: string; owningFunction: string; level: Obstacle['level']; needIds: string[] }>({ description: '', owningFunction: '', level: 'forvaltning', needIds: [] });
  const [dec, setDec] = useState<Record<string, string>>({});
  const [link, setLink] = useState<Record<string, string>>({});
  const visible = db.needs.filter((n) => n.status !== 'utkast' && visibleInOverview(n, me));
  const [req, setReq] = useState<Record<string, { kind: 'komplettering' | 'skicka'; text: string } | undefined>>({});
  const list = db.obstacles ?? [];
  return (
    <section className="stack" aria-labelledby="hinder-h">
      <div className="row between">
        <div><h2 id="hinder-h" className="h2">Hinder</h2><p className="small muted">Det som stoppar arbete i flera behov och som en ansvarig funktion eller ledningen behöver lösa. Ett hinder har en ägande funktion och en nivå som beslutar.</p></div>
        {me && !open && <button className="btn" onClick={() => setOpen(true)}>Registrera ett hinder</button>}
      </div>
      {open && (
        <div className="card stack">
          <div className="field"><label htmlFor="h-besk">Vad stoppar arbetet?</label><textarea id="h-besk" rows={2} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></div>
          <div className="row">
            <div className="field" style={{ flex: '1 1 260px' }}><label htmlFor="h-funk">Vilken funktion äger frågan?</label><input id="h-funk" type="text" value={f.owningFunction} onChange={(e) => setF({ ...f, owningFunction: e.target.value })} placeholder="Till exempel: Systemförvaltningen för vårdens tidbok" /></div>
            <div className="field" style={{ flex: '1 1 200px' }}><label htmlFor="h-niva">Vem behöver besluta?</label><select id="h-niva" className="input" value={f.level} onChange={(e) => setF({ ...f, level: e.target.value as Obstacle['level'] })}><option value="forvaltning">Förvaltningen</option><option value="regionledning">Regionledningen</option></select></div>
          </div>
          <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}><legend style={{ fontSize: 14, fontWeight: 600 }}>Vilka behov stoppas?</legend>
            <div className="row">{visible.map((n) => <label key={n.id} className={`checkbox ${f.needIds.includes(n.id) ? 'checked' : ''}`} style={{ flex: '1 1 240px' }}><input type="checkbox" checked={f.needIds.includes(n.id)} onChange={(e) => setF({ ...f, needIds: e.target.checked ? [...f.needIds, n.id] : f.needIds.filter((x) => x !== n.id) })} /> <span className="small">{n.title}</span></label>)}</div>
          </fieldset>
          <div className="row"><button className="btn btn-primary" onClick={() => { obstacle({ type: 'skapa', ...f }); if (f.description.trim().length >= 10 && f.owningFunction.trim() && f.needIds.length) { setOpen(false); setF({ description: '', owningFunction: '', level: 'forvaltning', needIds: [] }); } }}>Registrera</button><button className="btn btn-ghost" onClick={() => setOpen(false)}>Avbryt</button></div>
        </div>
      )}
      {list.length === 0 && <p className="muted">Inga hinder registrerade.</p>}
      {list.map((o) => (
        <article key={o.id} className="card stack">
          <div className="row between"><span className={`chip ${o.status === 'lost' ? 'chip-good' : o.status === 'nytt' ? 'chip-wait' : 'chip-action'}`}>{OBSTACLE_STATUS[o.status]}</span><span className="xs muted">Registrerat av {person(o.createdBy)?.name}, {formatDate(o.at)}</span></div>
          <p style={{ fontWeight: 600 }}>{o.description}</p>
          <p className="small"><b>Ägs av:</b> {o.owningFunction}{o.ownerId ? `, ${person(o.ownerId)?.name}` : ''} · <b>Beslutas av:</b> {obstacleDecider(db, o).label}{canDecideObstacle(db, o, me?.id) && <span className="chip chip-action" style={{ marginLeft: 6 }}>Du har mandat</span>}</p>
          {(o.requests ?? []).map((r, i) => <p key={i} className="xs muted">{r.kind === 'skickad' ? 'Skickad för beslut' : 'Komplettering begärd'} av {person(r.by)?.name}, {formatDate(r.at)}: {r.text}</p>)}
          <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>{o.needIds.map((id) => { const n = db.needs.find((x) => x.id === id); return n ? <li key={id}>{visibleInOverview(n, me) ? <Link to={`/behov/${id}`}>{n.title}</Link> : `Ett behov i ${n.unit}`}</li> : null; })}</ul>
          {o.decision && <p className="small card card-tight card-good"><b>Beslut:</b> {o.decision.text} <span className="xs muted">· {person(o.decision.by)?.name}, {formatDate(o.decision.at)}</span></p>}
          {me?.isCoordinator && o.status !== 'lost' && (
            <div className="row">
              {(['agt', 'pagar', 'lost'] as Obstacle['status'][]).filter((x) => x !== o.status).map((x) => <button key={x} className="btn btn-small" onClick={() => obstacle({ type: 'status', id: o.id, status: x })}>Markera: {OBSTACLE_STATUS[x].toLowerCase()}</button>)}
            </div>
          )}
          {me && o.status !== 'lost' && (
            <div className="row" style={{ alignItems: 'flex-end' }}>
              <div className="field" style={{ flex: '1 1 240px' }}><label htmlFor={`hk-${o.id}`}>Koppla ett behov till</label><select id={`hk-${o.id}`} className="input" value={link[o.id] ?? ''} onChange={(e) => setLink({ ...link, [o.id]: e.target.value })}><option value="">Välj</option>{visible.filter((n) => !o.needIds.includes(n.id)).map((n) => <option key={n.id} value={n.id}>{n.title}</option>)}</select></div>
              <button className="btn btn-small" disabled={!link[o.id]} onClick={() => obstacle({ type: 'koppla', id: o.id, needId: link[o.id] })}>Koppla</button>
            </div>
          )}
          {me && !o.decision && o.status !== 'lost' && !canDecideObstacle(db, o, me.id) && (
            <div className="stack" style={{ gap: 8 }}>
              <p className="xs muted">Du kan följa hindret och läsa underlaget i behoven ovan. Beslutet fattas av {obstacleDecider(db, o).label}.</p>
              <div className="row" style={{ gap: 6 }}>
                <button className="btn btn-small" aria-pressed={req[o.id]?.kind === 'komplettering'} onClick={() => setReq({ ...req, [o.id]: req[o.id]?.kind === 'komplettering' ? undefined : { kind: 'komplettering', text: '' } })}>Begär komplettering</button>
                {(me.isCoordinator || o.createdBy === me.id || o.ownerId === me.id) && obstacleDecider(db, o).personIds.length > 0 && <button className="btn btn-small" aria-pressed={req[o.id]?.kind === 'skicka'} onClick={() => setReq({ ...req, [o.id]: req[o.id]?.kind === 'skicka' ? undefined : { kind: 'skicka', text: '' } })}>Skicka till den som beslutar</button>}
              </div>
              {req[o.id] && (
                <div className="row" style={{ alignItems: 'flex-end' }}>
                  <div className="field" style={{ flex: '1 1 300px' }}><label htmlFor={`hr-${o.id}`}>{req[o.id]!.kind === 'komplettering' ? 'Vad behöver du veta mer om?' : 'Vad ska beslutet gälla?'}</label><input id={`hr-${o.id}`} type="text" value={req[o.id]!.text} onChange={(e) => setReq({ ...req, [o.id]: { ...req[o.id]!, text: e.target.value } })} /></div>
                  <button className="btn btn-small btn-primary" onClick={() => { obstacle({ type: req[o.id]!.kind, id: o.id, text: req[o.id]!.text }); setReq({ ...req, [o.id]: undefined }); }}>Skicka</button>
                </div>
              )}
            </div>
          )}
          {canDecideObstacle(db, o, me?.id) && !o.decision && o.status !== 'lost' && (
            <div className="row" style={{ alignItems: 'flex-end' }}>
              <div className="field" style={{ flex: '1 1 300px' }}><label htmlFor={`hb-${o.id}`}>Beslut i {o.level === 'regionledning' ? 'regionledningen' : 'förvaltningen'}</label><input id={`hb-${o.id}`} type="text" value={dec[o.id] ?? ''} onChange={(e) => setDec({ ...dec, [o.id]: e.target.value })} /></div>
              <button className="btn btn-small btn-primary" onClick={() => obstacle({ type: 'besluta', id: o.id, text: dec[o.id] ?? '' })}>Spara beslutet</button>
            </div>
          )}
        </article>
      ))}
    </section>
  );
}

function Measures() {
  const { db } = useStore();
  const all = metrics(db);
  const w = weeklySeries(db);
  return (
    <div className="stack-lg">
      <section className="stack" aria-labelledby="fl">
        <h2 id="fl" className="h2">Flödet: kommer saker vidare?</h2>
        <MetricTiles items={all.filter((m) => m.group === 'flode')} />
      </section>
      <section className="stack" aria-labelledby="lr">
        <h2 id="lr" className="h2">Lärandet: blir vi bättre?</h2>
        <MetricTiles items={all.filter((m) => m.group === 'larande')} />
      </section>
      <section className="stack" aria-labelledby="tr">
        <h2 id="tr" className="h2">Över tid</h2>
        <div className="grid">
          <WeekBars title="Inskickade behov" values={w.inkomna} />
          <WeekBars title="Lämnade besked" values={w.besked} tone="good" />
          <WeekBars title="Beslutsanteckningar och nya formuleringar" values={w.larande} tone="progress" />
        </div>
      </section>
      <section className="card card-tint stack">
        <h2 className="h2" style={{ fontSize: 18 }}>Så används måtten</h2>
        <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
          <li>Måtten diskuteras i veckans genomgång och vid uppföljning med ledningen. De rangordnar aldrig personer eller enheter.</li>
          <li>Ett högt värde är inte alltid bra. Många avslut utan lärdom är sämre än få avslut med lärdom.</li>
          <li>Följ måtten över tid. En enskild vecka säger lite.</li>
        </ul>
      </section>
    </div>
  );
}

/** Ledningens beslutsunderlag i tre frågor. Varje svar visar period, källa och antal bakom siffran. Landskapet är en fördjupning. */
function ThreeQuestions() {
  const { db, me } = useStore();
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const in14 = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
  const wait = waitingBySupport(db, now).sort((a, b) => b.overdue - a.overdue || b.open - a.open);
  const totalOpen = wait.reduce((s, r) => s + r.open, 0);
  const inflow = db.needs.filter((n) => n.status === 'inskickat');
  const lateInflow = inflow.filter((n) => (beskedDue(n) ?? '9999') < today).length;
  const obstacles = (db.obstacles ?? []).filter((o) => o.status !== 'lost' && !o.decision).sort((a, b) => b.needIds.length - a.needIds.length);
  const decisions = db.needs.filter((n) => n.nextDecision && n.nextDecision.due <= in14 && n.status !== 'avslutad');
  const roleOfPerson = (id: string) => { const p = db.people.find((x) => x.id === id); return p ? `${p.title.split(',')[0]}, ${p.unit}` : 'okänd'; };
  const byRole = [...decisions.reduce((m, n) => m.set(roleOfPerson(n.nextDecision!.byId), (m.get(roleOfPerson(n.nextDecision!.byId)) ?? 0) + 1), new Map<string, number>())].sort((a, b) => b[1] - a[1]);
  const Foot = ({ children }: { children: ReactNode }) => <p className="xs muted" style={{ borderTop: '1px solid var(--line)', paddingTop: 6, marginTop: 'auto' }}>{children}</p>;
  return (
    <section className="stack" aria-labelledby="tre-h">
      <div>
        <h2 id="tre-h" className="h2">Tre frågor för ledningen</h2>
        <p className="small muted">Det som går att besluta om nu. Siffrorna gäller flödet i plattformen, aldrig enskilda medarbetare. Under Landskap och Mätning finns fördjupningen.</p>
      </div>
      <div className="grid-3q">
        <section className="card stack" aria-labelledby="q-vantar">
          <h3 id="q-vantar" className="eyebrow">1. Var väntar arbetet?</h3>
          <p><b style={{ fontSize: 26 }}>{inflow.length}</b> behov väntar på besked, varav <b>{lateInflow}</b> efter fristen på sju dagar.</p>
          <p><b style={{ fontSize: 26 }}>{totalOpen}</b> frågor väntar hos stödfunktionerna. Mest hos:</p>
          <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>{wait.slice(0, 3).map((r) => <li key={r.id}>{r.label}: {r.open} öppna, {r.overdue} efter fristen, äldsta {r.oldestDays} dagar</li>)}</ul>
          <Link to="/oversikt/vantar" className="small">Var det väntar →</Link>
          <Foot>Period: just nu, {formatDate(today)}. Källa: behov och överlämningar i plattformen. Antal: {inflow.length} inskickade behov, {totalOpen} öppna frågor.</Foot>
        </section>
        <section className="card stack" aria-labelledby="q-hinder">
          <h3 id="q-hinder" className="eyebrow">2. Vilket hinder kan vi undanröja?</h3>
          {obstacles.length === 0 ? <p className="small">Inga öppna hinder utan beslut.</p> : obstacles.slice(0, 3).map((o) => (
            <div key={o.id} className="stack" style={{ gap: 2 }}>
              <span className="small"><b>{o.description}</b></span>
              <span className="xs">Stoppar {o.needIds.length} behov · beslutas av {obstacleDecider(db, o).label}{canDecideObstacle(db, o, me?.id) ? ' · du har mandat' : ''}</span>
            </div>
          ))}
          <Link to="/oversikt/hinder" className="small">Alla hinder →</Link>
          <Foot>Period: öppna hinder just nu. Källa: hinder som stödteamet och verksamheterna registrerat. Antal: {obstacles.length} utan beslut.</Foot>
        </section>
        <section className="card stack" aria-labelledby="q-beslut">
          <h3 id="q-beslut" className="eyebrow">3. Vem behöver fatta beslut?</h3>
          <p><b style={{ fontSize: 26 }}>{decisions.length}</b> beslut i behoven inom två veckor.</p>
          <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>{byRole.slice(0, 4).map(([r, c]) => <li key={r}>{r}: {c}</li>)}</ul>
          <p className="small">{obstacles.filter((o) => obstacleDecider(db, o).personIds.length).length} hinder väntar på beslut av en direktör.</p>
          <Foot>Period: {formatDate(today)} till {formatDate(in14)}. Källa: beslut som verksamheterna planerat i behoven. Antal: {decisions.length}.</Foot>
        </section>
      </div>
    </section>
  );
}
