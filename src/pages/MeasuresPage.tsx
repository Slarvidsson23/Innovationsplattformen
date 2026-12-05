import { Link } from 'react-router-dom';
import { useStore } from '../store/StoreContext';
import { CoordinationNav } from '../components/SubNav';
import { PageHeader, SectionHead, Tag } from '../components/kit';
import { Icon } from '../components/ui';
import { GOALS, MEASURES, evaluate, type Measure, type MeasureValue } from '../domain/measures';
import { canSeeOverview } from '../domain/org';

const pct = (x: number) => `${Math.round(x * 100)} %`;

function Spark({ series, unit }: { series: number[]; unit: Measure['unit'] }) {
  const max = unit === 'antal' ? Math.max(1, ...series) : 1;
  const pts = series.map((v, i) => `${(i / (series.length - 1)) * 100},${28 - (v / max) * 26}`).join(' ');
  return (
    <svg className="spark" width="100" height="30" viewBox="0 0 100 30" role="img" aria-label={`Utveckling sex månader: ${series.map((v) => (unit === 'antal' ? v : pct(v))).join(', ')}`}>
      <polyline points={pts} fill="none" stroke="var(--lilja)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx="100" cy={28 - (series[series.length - 1] / max) * 26} r="3" fill="var(--lilja)" />
    </svg>
  );
}

function Kpi({ m, v }: { m: Measure; v: MeasureValue }) {
  const shown = m.unit === 'antal' ? String(v.value) : pct(v.value);
  return (
    <div className="kpi">
      <div className="stack" style={{ gap: 4 }}>
        <div className="row" style={{ gap: 8 }}><b>{m.label}</b><Tag value={m.kind === 'ledande' ? 'Ledande' : 'Resultat'} label={m.kind === 'ledande' ? 'Ledande mått' : 'Resultatmått'} /></div>
        <span className="small">{m.definition}</span>
        <span className="xs muted"><i>{m.why}</i> Källa: {m.source}. Ansvar: {m.owner}.</span>
      </div>
      <div className="kpi-val stack" style={{ gap: 4, alignItems: 'flex-end' }}>
        <span className="num-big" style={{ fontSize: '1.9rem', color: v.met === false ? 'var(--progress-ink)' : 'var(--ink)' }}>{shown}</span>
        <span className="xs muted tabular">{m.unit === 'andel' ? `av ${v.n}` : 'hittills'}{m.target !== undefined ? ` · mål ${pct(m.target)}` : ''}</span>
        <span className="row" style={{ gap: 6 }}><Spark series={v.series} unit={m.unit} /><span className={`trend ${v.trend}`}>{v.trend === 'up' ? '↑' : v.trend === 'down' ? '↓' : '→'}<span className="sr-only">{v.trend === 'up' ? 'ökar' : v.trend === 'down' ? 'minskar' : 'oförändrat'}</span></span></span>
      </div>
      {m.unit === 'andel' && (
        <div className="kpi-bar" aria-hidden="true"><span style={{ width: `${Math.min(100, v.value * 100)}%`, background: v.met === false ? 'var(--progress)' : 'var(--lilja)' }} />{m.target !== undefined && <i className={m.target >= 0.8 ? 'r' : ''} style={{ left: `${m.target * 100}%` }} data-l={`mål ${pct(m.target)}`} />}</div>
      )}
    </div>
  );
}

/** Mål och mått: målträd från styrdokument till mått som räknas på verktygets data. */
export default function MeasuresPage() {
  const { db, me } = useStore();
  if (!canSeeOverview(me)) {
    return <div className="page page-narrow stack"><PageHeader eyebrow="Mål och mått" icon="target" title="För stödteamet och ledningen" lead="Mål och mått visar hur tjänsten fungerar över många behov. Det är till för stödteamet och ledningen, från verksamhetschef och uppåt." /></div>;
  }
  const values = new Map(MEASURES.map((m) => [m.id, evaluate(m, db)]));
  const withTarget = MEASURES.filter((m) => m.target !== undefined);
  const met = withTarget.filter((m) => values.get(m.id)!.met).length;
  return (
    <div className="page stack-lg">
      <CoordinationNav />
      <PageHeader eyebrow="Mål och mått" icon="target" title={<>{met} av {withTarget.length} mål nås just nu</>}
        lead="Fem mål från innovationsstrategin, och elva mått som räknas direkt på det som händer i verktyget. Måtten gäller flödet och aldrig enskilda personer."
        primary={<Link to="/oversikt/paverkan" className="btn btn-primary"><Icon name="flag" size={18} /> Ledningsunderlag</Link>}
        secondary={<Link to="/styrdokument#innovationsstrategi" className="btn"><Icon name="doc" size={18} /> Innovationsstrategin</Link>} />

      <div className="grid stagger" aria-label="Målen i korthet">
        {GOALS.map((g) => {
          const ms = MEASURES.filter((m) => m.goalId === g.id && m.target !== undefined);
          const ok = ms.filter((m) => values.get(m.id)!.met).length;
          return (
            <a key={g.id} href={`#mal-${g.id}`} onClick={(e) => { e.preventDefault(); document.getElementById(`mal-${g.id}`)?.scrollIntoView({ behavior: 'smooth' }); }} className="card card-tight card-link stack" style={{ gap: 6 }}>
              <span className="row between"><Icon name={g.icon} size={22} color="var(--lilja)" /><span className={`chip ${ok === ms.length ? 'chip-good' : 'chip-wait'}`}>{ok} av {ms.length}</span></span>
              <b>{g.title}</b>
            </a>
          );
        })}
      </div>

      {GOALS.map((g) => (
        <section key={g.id} id={`mal-${g.id}`} className="card goal stack" aria-labelledby={`h-${g.id}`} style={{ scrollMarginTop: 16 }}>
          <SectionHead icon={g.icon} id={`h-${g.id}`} title={g.title} sub={<>Från innovationsstrategin: <i>{g.from}</i></>} />
          <div>{MEASURES.filter((m) => m.goalId === g.id).map((m) => <Kpi key={m.id} m={m} v={values.get(m.id)!} />)}</div>
        </section>
      ))}

      <section className="card tertiary-box stack" aria-labelledby="hur-h">
        <h2 id="hur-h" className="h3">Så mäter vi, och vad vi inte mäter</h2>
        <ul className="small stack" style={{ margin: 0, paddingLeft: 20 }}>
          <li><b>Ledande mått</b> visar om arbetssättet följs nu. <b>Resultatmått</b> visar effekten efter några månader.</li>
          <li>Varje mått räknas på händelser som redan registreras när någon arbetar i verktyget. Ingen behöver rapportera särskilt.</li>
          <li>Antalet inskickade idéer och antalet inloggningar räknas inte som framgång. De säger lite om värde och belönar fel saker.</li>
          <li>Måtten redovisas aldrig per person. Ett mått utan en ansvarig ägare tas bort.</li>
          <li>Målen stäms av i den årliga sammanställning som Region Uppsala Innovation gör med förvaltningarna.</li>
        </ul>
      </section>
    </div>
  );
}
