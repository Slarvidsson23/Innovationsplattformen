// Visualiseringar. Varje bild har en textversion med samma innehåll,
// och färg bär aldrig ensam en betydelse.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { Need, Person } from '../domain/types';
import { STAGES, stageOf, visibleInOverview, type Metric, type WaitRow } from '../domain/insights';
import { risksFor } from '../domain/risks';
import { formatDate, todayISO } from '../domain/util';
import { useStore } from '../store/StoreContext';
import { rememberChoice, representation } from '../domain/adapt';

/** Växlar mellan bild och text, och låter verktyget lära sig vad personen föredrar. */
export function useRepresentation(): ['visuell' | 'text', (r: 'visuell' | 'text') => void] {
  const { prefs, setPrefs, me } = useStore();
  const [local, setLocal] = useState<'visuell' | 'text' | null>(null);
  const current = local ?? representation(prefs);
  return [current, (r) => { setLocal(r); if (me) setPrefs(rememberChoice(prefs, 'representation', r)); }];
}

export function RepToggle({ value, onChange }: { value: 'visuell' | 'text'; onChange: (r: 'visuell' | 'text') => void }) {
  return (
    <div className="seg" role="group" aria-label="Visa som">
      <button aria-pressed={value === 'visuell'} onClick={() => onChange('visuell')}>Bild</button>
      <button aria-pressed={value === 'text'} onClick={() => onChange('text')}>Text</button>
    </div>
  );
}

type Tone = 'risk' | 'active' | 'done' | 'paused';
function toneOf(n: Need): Tone {
  if (n.status === 'avslutad') return 'done';
  if (n.status === 'pausad') return 'paused';
  return risksFor(n).length ? 'risk' : 'active';
}
const TONE_TEXT: Record<Tone, string> = { risk: 'Något behöver besked', active: 'Rullar på', done: 'Avslutat', paused: 'Pausat' };

/** Portföljlandskapet: verksamheter på rader, var i arbetet på kolumner. */
export function Landscape({ needs, me, rep }: { needs: Need[]; me: Person | null; rep: 'visuell' | 'text' }) {
  const units = [...new Set(needs.map((n) => n.unit))].sort();
  const hidden = needs.filter((n) => !visibleInOverview(n, me)).length;
  if (rep === 'text') {
    return (
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Var i arbetet</th><th>Behov</th><th>Verksamhet</th><th>Läge</th></tr></thead>
          <tbody>
            {STAGES.flatMap((st) => needs.filter((n) => stageOf(n) === st.id).map((n) => (
              <tr key={n.id}>
                <td>{st.label}</td>
                <td>{visibleInOverview(n, me) ? <Link to={`/behov/${n.id}`}>{n.title}</Link> : <span className="muted">Ett behov du inte deltar i</span>}</td>
                <td>{n.unit}</td>
                <td>{TONE_TEXT[toneOf(n)]}</td>
              </tr>
            )))}
          </tbody>
        </table>
      </div>
    );
  }
  return (
    <div className="stack">
      <div className="landscape" style={{ gridTemplateColumns: `minmax(120px, 170px) repeat(${STAGES.length}, minmax(92px, 1fr))` }}>
        <div className="ls-corner" />
        {STAGES.map((s) => <div key={s.id} className="ls-head"><b>{s.label}</b><span>{s.hint}</span></div>)}
        {units.map((u) => (
          <div key={u} className="ls-row" style={{ display: 'contents' }}>
            <div className="ls-unit">{u}</div>
            {STAGES.map((s) => (
              <div key={s.id} className={`ls-cell ls-${s.id}`}>
                {needs.filter((n) => n.unit === u && stageOf(n) === s.id).map((n) => {
                  const vis = visibleInOverview(n, me);
                  const t = toneOf(n);
                  const size = 22 + Math.min(4, n.participants.length) * 5;
                  const dot = <span className={`dot dot-${t}`} style={{ width: size, height: size }} aria-hidden="true">{t === 'risk' ? '!' : t === 'done' ? '✓' : ''}</span>;
                  return vis ? (
                    <Link key={n.id} to={`/behov/${n.id}`} className="ls-need" title={`${n.title} · ${TONE_TEXT[t]}`}>
                      {dot}<span className="ls-label">{n.title}</span>
                    </Link>
                  ) : (
                    <span key={n.id} className="ls-need ls-anon" title="Ett behov du inte deltar i">{dot}<span className="sr-only">Ett behov du inte deltar i</span></span>
                  );
                })}
              </div>
            ))}
          </div>
        ))}
      </div>
      <div className="row xs muted legend">
        <span><span className="dot dot-active" />Rullar på</span>
        <span><span className="dot dot-risk">!</span>Något behöver besked</span>
        <span><span className="dot dot-paused" />Pausat</span>
        <span><span className="dot dot-done">✓</span>Avslutat</span>
        <span>Större prick = fler som deltar.</span>
        {hidden > 0 && <span>{hidden} behov visas utan namn eftersom du inte deltar i dem.</span>}
      </div>
    </div>
  );
}

export function WaitBars({ rows }: { rows: WaitRow[] }) {
  const max = Math.max(1, ...rows.map((r) => r.open));
  if (!rows.length) return <p className="muted">Inget väntar just nu.</p>;
  return (
    <div className="stack" role="list">
      {rows.map((r) => (
        <div key={r.id} className="bar-row" role="listitem">
          <div className="bar-label"><b>{r.label}</b><span className="xs muted">{r.oldestDays ? `äldsta ${r.oldestDays} dagar` : ''}</span></div>
          <div className="bar-track" aria-hidden="true">
            <span className="bar-fill" style={{ width: `${((r.open - r.overdue) / max) * 100}%` }} />
            <span className="bar-fill bar-over" style={{ width: `${(r.overdue / max) * 100}%` }} />
          </div>
          <div className="bar-num">{r.open} öppna{r.overdue ? <span className="chip chip-wait" style={{ marginLeft: 6 }}>{r.overdue} efter fristen</span> : null}</div>
        </div>
      ))}
    </div>
  );
}

export function MetricTiles({ items }: { items: Metric[] }) {
  return (
    <div className="grid">
      {items.map((m) => (
        <div key={m.id} className="card card-tight stack" style={{ gap: 6 }}>
          <p className="small" style={{ fontWeight: 600 }}>{m.label}</p>
          <p className="metric">{m.value}</p>
          {m.share !== undefined && <div className="meter" aria-hidden="true"><span style={{ width: `${Math.round(Math.max(0, Math.min(1, m.share)) * 100)}%` }} /></div>}
          <p className="xs muted">{m.detail}</p>
        </div>
      ))}
    </div>
  );
}

export function WeekBars({ title, values, tone = 'action' }: { title: string; values: number[]; tone?: 'action' | 'progress' | 'good' }) {
  const max = Math.max(1, ...values);
  const total = values.reduce((a, b) => a + b, 0);
  return (
    <figure className="card card-tight" style={{ margin: 0 }}>
      <figcaption className="row between"><b className="small">{title}</b><span className="xs muted">{total} på {values.length} veckor</span></figcaption>
      <div className="weekbars" role="img" aria-label={`${title}: ${values.join(', ')} per vecka, äldst först`}>
        {values.map((v, i) => <span key={i} className={`wb wb-${tone}`} style={{ height: `${(v / max) * 100}%` }} title={`${v}`} />)}
      </div>
      <div className="row between xs muted"><span>{values.length} veckor sedan</span><span>Denna vecka</span></div>
    </figure>
  );
}

/** Behovets resa över tid: bilden av problemet, beslut, överlämningar, åtaganden och milstolpar. */
export function NeedJourney({ need: n }: { need: Need }) {
  const { person } = useStore();
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(720);
  useEffect(() => {
    if (!box.current) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(320, e.contentRect.width)));
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);
  const today = todayISO();
  const dates = [n.createdAt, today, n.assignment?.endDate, ...n.commitments.map((c) => c.due), ...n.handovers.map((h) => h.confirmedDue ?? h.due)].filter(Boolean).map((d) => d!.slice(0, 10)).sort();
  const t0 = new Date(dates[0] + 'T00:00:00').getTime();
  const t1 = new Date(dates.at(-1)! + 'T23:59:00').getTime() + 3 * 86400000;
  const L = w < 520 ? 78 : 120, R = 16;
  const x = (iso: string) => L + ((new Date(iso.slice(0, 10) + 'T12:00:00').getTime() - t0) / (t1 - t0)) * (w - L - R);
  type Mark = { at: string; end?: string; label: string; kind: 'f' | 'd' | 'h' | 'c' | 'm'; tone?: string };
  const tracks = ([
    { title: 'Bilden', marks: n.formulations.map((f, i) => ({ at: f.at, label: `${i === 0 ? 'Första formulering' : 'Ny formulering'}: ${f.text}`, kind: 'f' })) },
    { title: 'Beslut', marks: n.decisions.map((d) => ({ at: d.at, label: `Beslut: ${d.decision}`, kind: 'd' })) },
    { title: 'Överlämningar', marks: n.handovers.map((h) => {
      const sent = h.history.find((e) => e.action === 'skickad')?.at ?? h.due;
      const done = h.history.find((e) => e.action === 'besvara' || e.action === 'lamna_tillbaka')?.at;
      return { at: sent, end: done ?? (h.status === 'klar' ? sent : today), label: `${h.question} (${person(h.toId)?.name})`, kind: 'h', tone: done || h.status === 'klar' ? 'good' : 'wait' };
    }) },
    { title: 'Åtaganden', marks: n.commitments.filter((c) => c.due).map((c) => ({ at: c.due!, label: `${c.what}, senast ${formatDate(c.due)}`, kind: 'c', tone: c.status === 'klart' ? 'good' : !c.ownerId ? 'dashed' : c.due! < today ? 'wait' : 'action' })) },
    { title: 'Milstolpar', marks: n.milestones.map((m) => ({ at: m.at, label: m.text, kind: 'm' })) },
  ] as { title: string; marks: Mark[] }[]).filter((t) => t.marks.length);
  const rowH = 44, top = 28;
  const H = top + tracks.length * rowH + 10;
  const months: string[] = [];
  for (let d = new Date(t0), i = 0; i < 36; i++) {
    d = new Date(d.getFullYear(), d.getMonth() + 1, 1, 12);
    if (d.getTime() >= t1) break;
    months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`);
  }
  const [hover, setHover] = useState<string>('');
  return (
    <div className="stack">
      <div ref={box} className="journey" style={{ height: H }}>
        <svg width={w} height={H} role="img" aria-label={`Behovets resa från ${formatDate(n.createdAt)} till idag`}>
          {months.map((m) => <g key={m}><line x1={x(m)} x2={x(m)} y1={18} y2={H} stroke="var(--line)" /><text x={x(m) + 4} y={14} fontSize="11" fill="var(--muted)">{formatDate(m).split(' ')[1]}</text></g>)}
          <line x1={x(today)} x2={x(today)} y1={10} y2={H} stroke="var(--progress)" strokeWidth="2" />
          <text x={x(today) + 4} y={H - 4} fontSize="11" fontWeight="600" fill="var(--progress-ink)">idag</text>
          {tracks.map((t, i) => {
            const y = top + i * rowH + rowH / 2;
            return (
              <g key={t.title}>
                <text x={0} y={y + 4} fontSize="12" fontWeight="600" fill="var(--ink-2)">{t.title}</text>
                <line x1={L} x2={w - R} y1={y} y2={y} stroke="var(--line)" strokeDasharray="2 4" />
                {t.marks.map((m, j) => {
                  const cx = x(m.at);
                  const fill = m.tone === 'good' ? 'var(--good)' : m.tone === 'wait' ? 'var(--wait)' : m.tone === 'dashed' ? '#fff' : m.kind === 'f' ? 'var(--action)' : m.kind === 'd' ? 'var(--ink)' : m.kind === 'm' ? 'var(--progress)' : 'var(--action)';
                  const key = `${t.title}-${j}`;
                  return (
                    <g key={key} tabIndex={0} role="button" aria-label={m.label} onMouseEnter={() => setHover(m.label)} onFocus={() => setHover(m.label)} onMouseLeave={() => setHover('')} style={{ cursor: 'default', outline: 'none' }}>
                      {m.end && <rect x={cx} y={y - 5} width={Math.max(3, x(m.end) - cx)} height={10} rx={5} fill={fill} opacity={0.35} />}
                      {m.kind === 'm'
                        ? <path d={`M${cx} ${y - 9} L${cx + 9} ${y} L${cx} ${y + 9} L${cx - 9} ${y} Z`} fill={fill} />
                        : m.kind === 'd' ? <rect x={cx - 7} y={y - 7} width={14} height={14} rx={3} fill={fill} />
                        : <circle cx={cx} cy={y} r={m.kind === 'f' ? 8 : 7} fill={fill} stroke={m.tone === 'dashed' ? 'var(--muted)' : '#fff'} strokeWidth={2} strokeDasharray={m.tone === 'dashed' ? '3 2' : undefined} />}
                    </g>
                  );
                })}
              </g>
            );
          })}
        </svg>
      </div>
      <p className="small" aria-live="polite" style={{ minHeight: 22 }}>{hover || <span className="muted">Peka eller tabba till en markering för att se vad den gäller.</span>}</p>
    </div>
  );
}

export function Tabs<T extends string>({ value, options, onChange, label }: { value: T; options: [T, ReactNode][]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="tabs" role="tablist" aria-label={label}>
      {options.map(([k, l]) => <button key={k} role="tab" aria-selected={value === k} onClick={() => onChange(k)}>{l}</button>)}
    </div>
  );
}
