import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useStore } from '../store/StoreContext';
import { metrics, signals, visibleInOverview, waitingBySupport, weeklySeries, type Signal } from '../domain/insights';
import { Landscape, MetricTiles, RepToggle, Tabs, WaitBars, WeekBars, useRepresentation } from '../components/viz';
import { Icon } from '../components/ui';

type Tab = 'landskap' | 'vantar' | 'signaler' | 'matning';

const SIGNAL_LABEL: Record<Signal['kind'], string> = { liknande: 'Liknande behov', flaskhals: 'Väntar hos stödet', tema: 'Återkommande tema', larande: 'Lärdom att dela' };

export default function Overview() {
  const { db, me } = useStore();
  const { tab = 'landskap' } = useParams();
  const nav = useNavigate();
  const [rep, setRep] = useRepresentation();
  const live = db.needs.filter((n) => n.status !== 'utkast');
  const sigs = signals(db);
  const t = (['landskap', 'vantar', 'signaler', 'matning'].includes(tab) ? tab : 'landskap') as Tab;

  return (
    <div className="page stack-lg">
      <div className="row between" style={{ alignItems: 'flex-end' }}>
        <div>
          <h1 className="h1">Översikt</h1>
          <p className="lead" style={{ marginTop: 6 }}>Var behoven befinner sig, var det väntar och vad vi lär oss. Måtten gäller flödet, aldrig enskilda medarbetare.</p>
        </div>
        <RepToggle value={rep} onChange={setRep} />
      </div>
      <Tabs<Tab> label="Översiktens delar" value={t} onChange={(v) => nav(`/oversikt/${v}`)} options={[
        ['landskap', <><Icon name="map" size={18} /> Landskap</>],
        ['vantar', <><Icon name="hub" size={18} /> Var det väntar</>],
        ['signaler', <><Icon name="spark" size={18} /> Signaler {sigs.length > 0 && <span className="badge">{sigs.length}</span>}</>],
        ['matning', <><Icon name="chart" size={18} /> Mätning</>],
      ]} />

      {t === 'landskap' && (
        <section className="card stack" aria-labelledby="ls">
          <div>
            <h2 id="ls" className="h2">Portföljlandskapet</h2>
            <p className="small muted">Varje prick är ett behov. Den flyttar åt höger när arbetet går framåt. {me?.isCoordinator ? 'Som stödsamordnare ser du alla behov.' : 'Du ser namnet på de behov du deltar i.'}</p>
          </div>
          <Landscape needs={live} me={me} rep={rep} />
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
          <p className="small">Ett ärligt <b>”inte nu, tidigast i mars”</b> är bättre än tystnad. Då kan helhetsägaren välja en annan väg.</p>
        </section>
      )}

      {t === 'signaler' && (
        <section className="stack" aria-labelledby="sg">
          <div>
            <h2 id="sg" className="h2">Signaler</h2>
            <p className="small muted">Mönster som verktyget ser i behoven. En signal är ett förslag att titta närmare, inte en slutsats.</p>
          </div>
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

      {t === 'matning' && <Measures />}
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
