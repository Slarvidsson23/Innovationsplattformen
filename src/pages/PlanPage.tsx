// Kalender och tidslinje (GANTT): datum från behoven, för den enskilda och för hela portföljen.
import { useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useStore } from '../store/StoreContext';
import { KIND_LABEL, datedItems, ganttRows, toICS, type DatedItem, type ItemKind } from '../domain/planning';
import { addDays, formatDate, longDate, todayISO } from '../domain/util';
import { Icon } from '../components/ui';
import { TodayNav } from '../components/SubNav';
import { saveFile } from '../components/share';

const KINDS = Object.keys(KIND_LABEL) as ItemKind[];
const MONTHS = ['januari', 'februari', 'mars', 'april', 'maj', 'juni', 'juli', 'augusti', 'september', 'oktober', 'november', 'december'];
const WD = ['mån', 'tis', 'ons', 'tor', 'fre', 'lör', 'sön'];

export default function PlanPage() {
  const { pathname } = useLocation();
  const { db, me, toast } = useStore();
  const view = pathname.startsWith('/tidslinje') ? 'tidslinje' : 'kalender';
  const [scope, setScope] = useState<'mina' | 'alla'>('mina');
  const [kinds, setKinds] = useState<ItemKind[]>(KINDS);
  if (!me) return <div className="page page-narrow"><h1 className="h1">Kalender</h1><p className="lead">Logga in för att se dina datum.</p></div>;
  const items = datedItems(db, me.id, scope).filter((x) => kinds.includes(x.kind));
  return (
    <div className="page stack-lg">
      <TodayNav />
      <div className="row between" style={{ alignItems: 'flex-end' }}>
        <div>
          <p className="eyebrow"><Icon name={view === 'kalender' ? 'clock' : 'board'} size={16} /> Planering</p>
          <h1 className="h1" style={{ marginTop: 4 }}>{view === 'kalender' ? 'Kalender' : 'Tidslinje'}</h1>
          <p className="lead" style={{ marginTop: 4 }}>{view === 'kalender' ? 'Åtaganden, frågor, besked, beslut, tester och slutdatum, på dagen de ska vara klara.' : 'Stöd, tester och pauser som staplar över tid, med åtaganden och frågor som markeringar.'}</p>
        </div>
        <div className="row">
          {me.isCoordinator && (
            <div className="seg2" role="group" aria-label="Vilka behov">
              <button type="button" aria-pressed={scope === 'mina'} onClick={() => setScope('mina')}>Mina</button>
              <button type="button" aria-pressed={scope === 'alla'} onClick={() => setScope('alla')}>Hela portföljen</button>
            </div>
          )}
          <button className="btn" onClick={async () => { const r = await saveFile('innovationsplattformen.ics', toICS(items, window.location.origin + window.location.pathname), 'text/calendar'); if (r === 'saved') toast('Kalenderfilen är sparad. Öppna den för att lägga in datumen i Outlook.'); }}><Icon name="down" size={16} /> Till Outlook (.ics)</button>
        </div>
      </div>
      <fieldset className="kind-filter" aria-label="Visa">
        {KINDS.map((k) => <label key={k} className={`kind-chip kind-${k} ${kinds.includes(k) ? 'on' : ''}`}><input type="checkbox" checked={kinds.includes(k)} onChange={() => setKinds(kinds.includes(k) ? kinds.filter((x) => x !== k) : [...kinds, k])} /> {KIND_LABEL[k]}</label>)}
      </fieldset>
      {view === 'kalender' ? <Calendar items={items} /> : <Timeline scope={scope} kinds={kinds} />}
    </div>
  );
}

function Calendar({ items }: { items: DatedItem[] }) {
  const today = todayISO();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [picked, setPicked] = useState<string | null>(today);
  const [mode, setMode] = useState<'manad' | 'lista'>('manad');
  const byDay = useMemo(() => { const m = new Map<string, DatedItem[]>(); for (const x of items) m.set(x.date, [...(m.get(x.date) ?? []), x]); return m; }, [items]);
  const [y, mo] = month.split('-').map(Number);
  const first = `${month}-01`;
  const offset = (new Date(`${first}T12:00:00`).getDay() + 6) % 7;
  const days = Array.from({ length: 42 }, (_, i) => addDays(first, i - offset));
  const shift = (n: number) => { const d = new Date(Date.UTC(y, mo - 1 + n, 1)); setMonth(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`); };
  const late = items.filter((x) => x.late);
  const upcoming = items.filter((x) => x.date >= today && x.date <= addDays(today, 30));
  return (
    <section className="stack" aria-label="Kalender">
      <div className="row between">
        <div className="row">
          <button className="btn btn-small" onClick={() => shift(-1)} aria-label="Föregående månad">←</button>
          <h2 className="h2" style={{ fontSize: 20, minWidth: 170, textAlign: 'center' }}>{MONTHS[mo - 1]} {y}</h2>
          <button className="btn btn-small" onClick={() => shift(1)} aria-label="Nästa månad">→</button>
          <button className="btn btn-small btn-ghost" onClick={() => { setMonth(today.slice(0, 7)); setPicked(today); }}>I dag</button>
        </div>
        <div className="seg2" role="group" aria-label="Visa som">
          <button type="button" aria-pressed={mode === 'manad'} onClick={() => setMode('manad')}><Icon name="grid" size={16} /><span>Månad</span></button>
          <button type="button" aria-pressed={mode === 'lista'} onClick={() => setMode('lista')}><Icon name="list" size={16} /><span>Lista</span></button>
        </div>
      </div>
      {late.length > 0 && <p className="small card card-tight card-wait">{late.length} datum har passerat utan att vara klara. De står i rött.</p>}
      {mode === 'manad' ? (
        <>
          <div className="cal" role="group" aria-label={`${MONTHS[mo - 1]} ${y}`}>
            {WD.map((w) => <div key={w} aria-hidden="true" className="cal-wd">{w}</div>)}
            {days.map((d) => {
              const xs = byDay.get(d) ?? [];
              return (
                <button key={d} className={`cal-day ${d.slice(0, 7) !== month ? 'out' : ''} ${d === today ? 'today' : ''} ${picked === d ? 'picked' : ''}`} aria-label={`${longDate(d)}, ${xs.length} datum`} onClick={() => setPicked(d)}>
                  <span className="cal-n">{Number(d.slice(8))}</span>
                  {xs.slice(0, 3).map((x) => <span key={x.id} className={`cal-chip kind-${x.kind} ${x.late ? 'late' : ''} ${x.mine ? 'mine' : ''}`}>{x.title}</span>)}
                  {xs.length > 3 && <span className="xs muted">+{xs.length - 3} till</span>}
                </button>
              );
            })}
          </div>
          {picked && <DayList title={longDate(picked)} items={byDay.get(picked) ?? []} empty="Inga datum den här dagen." />}
        </>
      ) : (
        <>
          {late.length > 0 && <DayList title="Passerade" items={late} empty="" />}
          <DayList title="De kommande 30 dagarna" items={upcoming} empty="Inga datum de kommande 30 dagarna." />
        </>
      )}
    </section>
  );
}

function DayList({ title, items, empty }: { title: string; items: DatedItem[]; empty: string }) {
  const { person } = useStore();
  return (
    <section className="stack" aria-label={title}>
      <h3 className="h3">{title}</h3>
      {items.length === 0 ? <p className="small muted">{empty}</p> : items.map((x) => (
        <Link key={x.id} to={`/behov/${x.need.id}`} className={`card card-tight card-link row cal-item kind-${x.kind} ${x.late ? 'late' : ''}`}>
          <span className="chip">{KIND_LABEL[x.kind]}</span>
          <span style={{ flex: '1 1 260px' }}><b className="small">{x.title}</b><br /><span className="xs muted">{x.need.title}{x.personId ? ` · ${person(x.personId)?.name ?? ''}` : ''} · {formatDate(x.date, true)}{x.late ? ' · passerat' : ''}</span></span>
        </Link>
      ))}
    </section>
  );
}

function Timeline({ scope, kinds }: { scope: 'mina' | 'alla'; kinds: ItemKind[] }) {
  const { db, me } = useStore();
  const today = todayISO();
  const [start, setStart] = useState(addDays(today, -45));
  const span = 150;
  const end = addDays(start, span);
  const pos = (d: string) => Math.max(0, Math.min(100, ((Date.parse(d) - Date.parse(start)) / (span * 86400000)) * 100));
  const rows = ganttRows(db, me!.id, scope).map((r) => ({ ...r, marks: r.marks.filter((m) => kinds.includes(m.kind)) }))
    .filter((r) => r.bars.some((b) => b.end >= start && b.start <= end) || r.marks.some((m) => m.date >= start && m.date <= end));
  const months: string[] = []; for (let d = start.slice(0, 7) + '-01'; d <= end; d = addDays(d, 32).slice(0, 7) + '-01') months.push(d);
  return (
    <section className="stack" aria-label="Tidslinje">
      <div className="row">
        <button className="btn btn-small" onClick={() => setStart(addDays(start, -30))} aria-label="Tidigare">←</button>
        <span className="small">{longDate(start)} – {longDate(end)}</span>
        <button className="btn btn-small" onClick={() => setStart(addDays(start, 30))} aria-label="Senare">→</button>
        <button className="btn btn-small btn-ghost" onClick={() => setStart(addDays(today, -45))}>I dag</button>
      </div>
      <div className="gantt-legend xs"><span className="gl gl-stod" /> Stöd <span className="gl gl-test" /> Test <span className="gl gl-paus" /> Paus <span className="gl-mark" /> Åtagande eller fråga <span className="gl-mark late" /> Passerat</div>
      {rows.length === 0 ? <p className="muted">Inget att visa under perioden.</p> : (
        <div className="gantt" role="table" aria-label="Behov över tid">
          <div className="g-row g-head" role="row">
            <div role="columnheader" className="g-label xs">Behov</div>
            <div role="columnheader" className="g-track">
              {months.map((m) => <span key={m} className="g-month xs" style={{ left: `${pos(m)}%` }}>{MONTHS[Number(m.slice(5, 7)) - 1].slice(0, 3)}</span>)}
              <span className="g-today" style={{ left: `${pos(today)}%` }} aria-hidden="true" />
            </div>
          </div>
          {rows.slice(0, 80).map((r) => (
            <div key={r.need.id} className="g-row" role="row">
              <div role="rowheader" className="g-label"><Link to={`/behov/${r.need.id}`} className="small">{r.need.title}</Link><span className="xs muted">{r.need.unit}</span></div>
              <div role="cell" className="g-track">
                <span className="g-today" style={{ left: `${pos(today)}%` }} aria-hidden="true" />
                {r.bars.filter((b) => b.end >= start && b.start <= end).map((b, i) => (
                  <span key={i} className={`g-bar g-${b.kind}`} style={{ left: `${pos(b.start)}%`, width: `${Math.max(0.8, pos(b.end) - pos(b.start))}%` }} title={`${b.label}: ${longDate(b.start)} – ${longDate(b.end)}`}>
                    <span className="sr-only">{b.label}, {longDate(b.start)} till {longDate(b.end)}</span>
                  </span>
                ))}
                {r.marks.filter((m) => m.date >= start && m.date <= end).map((m) => (
                  <span key={m.id} className={`g-mark ${m.late ? 'late' : ''}`} style={{ left: `${pos(m.date)}%` }} title={`${KIND_LABEL[m.kind]}: ${m.title}, ${longDate(m.date)}${m.late ? ', passerat' : ''}`}>
                    <span className="sr-only">{KIND_LABEL[m.kind]}: {m.title}, {longDate(m.date)}{m.late ? ', passerat' : ''}</span>
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
      {rows.length > 80 && <p className="xs muted">Visar 80 av {rows.length} behov.</p>}
    </section>
  );
}
