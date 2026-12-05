import { useMemo, type CSSProperties } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useStore } from '../store/StoreContext';
import { PageHeader, ProcessMap, SectionHead, Tag } from '../components/kit';
import { Icon } from '../components/ui';
import { INVOLVEMENT_LABEL, LANE_LABEL, STEPS, processStepOf, step, type Lane, type ProcessStep } from '../content/process';
import { STYRDOKUMENT } from '../content/styrdokument';
import { methodById } from '../content/methods';
import { visibleInOverview } from '../domain/insights';
import { accessTo } from '../domain/access';
import { situation } from '../domain/situation';

/** Processkartan: hela kedjan från behov till spridning. Varje steg är klickbart. */
export default function ProcessPage() {
  const { db, me } = useStore();
  const [params, setParams] = useSearchParams();
  const sel = (STEPS.some((s) => s.id === params.get('steg')) ? params.get('steg') : 'beskriv') as ProcessStep;
  const s = step(sel);
  const visible = useMemo(() => db.needs.filter((n) => n.status !== 'utkast' && (visibleInOverview(n, me) || (me && accessTo(n, me.id).kind !== 'ingen'))), [db, me]);
  const counts = visible.reduce<Partial<Record<ProcessStep, number>>>((m, n) => ({ ...m, [processStepOf(n)]: (m[processStepOf(n)] ?? 0) + 1 }), {});
  const here = visible.filter((n) => processStepOf(n) === sel);
  const choose = (id: ProcessStep) => setParams({ steg: id }, { replace: true });
  const lanes = Object.keys(LANE_LABEL) as Lane[];

  return (
    <div className="page stack-lg">
      <PageHeader eyebrow="Så fungerar tjänsten" icon="route" title="Från behov till förändring som håller"
        lead="Sju steg, och i varje steg är det tydligt vem som leder. Välj ett steg för att se vad som händer, vilka metoder som hjälper och hur det förankras i regionens styrdokument."
        primary={<Link to="/guide?ny=1" className="btn btn-primary"><Icon name="pen" size={18} /> Beskriv ett behov</Link>}
        secondary={<Link to="/styrdokument" className="btn"><Icon name="doc" size={18} /> Styrdokumenten</Link>} />

      <section className="card stack-lg" aria-label="Processkartan">
        <ProcessMap selected={sel} onSelect={choose} counts={me ? counts : undefined} legend={me ? 'Siffran på en cirkel är hur många av dina behov som är i steget just nu. Välj ett steg för att läsa vad som händer där och vem som leder.' : 'Välj ett steg för att läsa vad som händer där och vem som leder.'} />
        <div className="lanes" style={{ '--n': STEPS.length } as CSSProperties} role="table" aria-label="Vem leder i varje steg">
          <div style={{ display: 'contents' }} role="row">
          <div className="lane-h" role="columnheader">Vem</div>
          {STEPS.map((x) => <div key={x.id} role="columnheader" className={`xs ${x.id === sel ? 'col-sel' : ''}`} style={{ fontWeight: 700 }}>{x.n}</div>)}
          </div>
          {lanes.map((l) => (
            <div key={l} style={{ display: 'contents' }} role="row">
              <div className="lane-h" role="rowheader">{LANE_LABEL[l]}</div>
              {STEPS.map((x) => { const inv = x.lanes[l]; return <div key={x.id} role="cell" className={x.id === sel ? 'col-sel' : ''}>{inv ? <span className={`inv inv-${inv}`} title={`${LANE_LABEL[l]} ${INVOLVEMENT_LABEL[inv].toLowerCase()} i steget ${x.label.toLowerCase()}. ${inv === 'leder' ? 'Äger steget och tar besluten.' : inv === 'stodjer' ? 'Hjälper till, men äger inte steget.' : 'Kopplas in om frågan kräver det.'}`}>{INVOLVEMENT_LABEL[inv]}</span> : <span className="sr-only">Inte med</span>}</div>; })}
            </div>
          ))}
        </div>
      </section>

      <section className="split" aria-labelledby="steg-h" key={sel}>
        <div className="main stack-lg page" style={{ padding: 0 }}>
          <div className="stack" style={{ gap: 6 }}>
            <span className="eyebrow"><Icon name={s.icon} size={16} /> Steg {s.n} av {STEPS.length}</span>
            <h2 id="steg-h" className="h1" style={{ fontSize: '1.9rem' }}>{s.label}</h2>
            <p className="lead quote">{s.question}</p>
          </div>
          <div className="grid">
            <div className="card stack"><span className="eyebrow">Det här händer</span><p>{s.what}</p></div>
            <div className="card stack card-good"><span className="eyebrow" style={{ color: 'var(--good-ink)' }}><Icon name="check" size={16} /> Klart när</span><p>{s.done}</p></div>
          </div>
          <div className="stack">
            <SectionHead icon="users" title="Vem gör vad" />
            <div className="row">{lanes.filter((l) => s.lanes[l]).map((l) => <span key={l} className={`inv inv-${s.lanes[l]}`} style={{ fontSize: '.85rem', padding: '6px 12px' }}>{LANE_LABEL[l]}: {INVOLVEMENT_LABEL[s.lanes[l]!].toLowerCase()}</span>)}</div>
          </div>
          {s.methods.length > 0 && (
            <div className="stack">
              <SectionHead icon="book" title="Metoder som hjälper" />
              <div className="grid">
                {s.methods.map((id) => { const m = methodById(id); return m ? <Link key={id} to={`/metod/${id}`} className="card card-tight card-link stack" style={{ gap: 4 }}><b>{m.action}</b><span className="small muted">{m.answers}</span></Link> : null; })}
              </div>
            </div>
          )}
          <div className="stack">
            <SectionHead icon="doc" title="Förankring i styrdokumenten" />
            <ul className="stack" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
              {s.styr.map((x, i) => { const d = STYRDOKUMENT.find((y) => y.id === x.doc); return <li key={i} className="card card-tight row between"><span><span className="quote">{x.text}</span></span><Link to={`/styrdokument#${x.doc}`} className="link-tertiary">{d?.title.split(' för ')[0] ?? 'Styrdokument'} <Icon name="arrow" size={14} /></Link></li>; })}
            </ul>
          </div>
        </div>
        <aside className="side stack">
          <Link to={s.tool.to} className="card card-link first-action" style={{ padding: 20 }}>
            <span className="eyebrow">Gör det i verktyget</span>
            <span style={{ fontSize: '1.25rem', fontWeight: 700 }}>{s.tool.label}</span>
            <span className="btn btn-small" style={{ alignSelf: 'flex-start' }}>Öppna <Icon name="arrow" size={16} /></span>
          </Link>
          {s.id === 'besked' && <Link to="/stodformer" className="card card-tight card-link stack"><span className="eyebrow">Stödformerna</span><span className="small">Vad betyder vägledning, vägvisning, överlämning, utforskning, coachning, strategiskt uppdrag, paus och inget fortsatt stöd?</span></Link>}
          {me && (
            <section className="card card-tight stack" aria-label="Behov i steget">
              <span className="eyebrow">{here.length ? `${here.length} behov i steget` : 'Inga behov i steget just nu'}</span>
              {here.slice(0, 6).map((n) => <Link key={n.id} to={`/behov/${n.id}`} className="stack" style={{ gap: 2, textDecoration: 'none', color: 'inherit' }}><b className="small">{n.title}</b><span className="row" style={{ gap: 4 }}><Tag value={n.unit} /><span className="xs muted">{situation(n)}</span></span></Link>)}
              {here.length > 6 && <Link to="/behov" className="link-tertiary">Alla i Behov</Link>}
            </section>
          )}
        </aside>
      </section>
    </div>
  );
}
