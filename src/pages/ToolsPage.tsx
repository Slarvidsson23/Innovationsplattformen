// Verktyg: interaktiva mallar som ger en bild och en text. Utkastet sparas automatiskt, och resultatet kan sparas i ett behov.
import { BackButton } from '../components/navigation';
import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useStore } from '../store/StoreContext';
import { TOOLS, benefit, matrixScores, toolById, toolLines, toolRows, toolText, type ToolData, type ToolDef, type ToolField } from '../content/tools';
import { methodById } from '../content/methods';
import { roleOf } from '../domain/access';
import { Icon } from '../components/ui';
import { PageHeader } from '../components/kit';
import { LearnNav } from '../components/SubNav';
import { ShareActions } from '../components/share';
import { AiButton } from '../components/ai';

export default function ToolsPage() {
  const { id } = useParams();
  const t = id ? toolById(id) : undefined;
  if (t) return <ToolRunner key={t.id} t={t} />;
  return (
    <div className="page stack-lg">
      <LearnNav />
      <PageHeader eyebrow="Lära" icon="grid" title="Verktyg" lead="Mallar som ni fyller i tillsammans. Ni får en bild och en text som går att kopiera, skriva ut eller spara i ett behov. Utkastet sparas medan ni skriver." />
      <div className="grid grid-wide">
        {TOOLS.map((x) => (
          <Link key={x.id} to={`/verktyg/${x.id}`} className="card card-link stack tool-card">
            <span className="row" style={{ gap: 10 }}><span className="icon-box tool-icon"><Icon name={x.icon} size={22} /></span><b style={{ fontSize: '1.1rem' }}>{x.name}</b></span>
            <span className="small">{x.short}</span>
            <span className="xs muted"><Icon name="clock" size={12} /> {x.minutes} minuter{x.method && methodById(x.method) ? ` · metodkort: ${methodById(x.method)!.action}` : ''}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

function ToolRunner({ t }: { t: ToolDef }) {
  const { prefs, setPrefs, me, db, toast, saveToolResult } = useStore();
  const [d, setD] = useState<ToolData>(() => ({ ...defaults(t), ...((prefs.toolDrafts?.[t.id] as ToolData) ?? {}) }));
  const [need, setNeed] = useState('');
  // Utkastet sparas en kort stund efter att man slutat skriva.
  useEffect(() => { const h = window.setTimeout(() => { if (me) setPrefs({ toolDrafts: { ...(prefs.toolDrafts ?? {}), [t.id]: d } }); }, 700); return () => window.clearTimeout(h); }, [d]); // eslint-disable-line react-hooks/exhaustive-deps
  const text = useMemo(() => toolText(t, d), [t, d]);
  const mine = me ? db.needs.filter((n) => n.status !== 'utkast' && n.status !== 'avslutad' && roleOf(n, me.id)) : [];
  const m = t.method ? methodById(t.method) : undefined;
  return (
    <div className="page stack-lg">
      <LearnNav />
      <BackButton fallback="/verktyg" />
      <PageHeader eyebrow="Verktyg" icon={t.icon} title={t.name} lead={t.short}
        secondary={m ? <Link className="btn" to={`/metod/${m.id}`}><Icon name="book" size={18} /> Metodkortet</Link> : undefined} />
      <div className="tool-layout">
        <section className="card stack" aria-label="Fyll i">
          {t.fields.map((f) => <FieldInput key={f.id} f={f} value={d[f.id]} onChange={(v) => setD({ ...d, [f.id]: v })} />)}
          <div className="row">
            {t.ai && <AiButton label={t.ai} task={t.view === 'interview' ? 'foljdfragor' : 'problemformulering'} input={text} onResult={(r) => setD(t.view === 'interview' ? { ...d, fragor: [...toolLines(d.fragor), ...r.split('\n').map((x) => x.replace(/^[-•\d.\s]+/, '').trim()).filter(Boolean)] } : { ...d, vetinte: `${String(d.vetinte ?? '')}\n\nAI-förslag: ${r}`.trim() })} />}
            <button className="btn btn-ghost" onClick={() => { setD(defaults(t)); toast('Verktyget är tömt.'); }}>Börja om</button>
          </div>
          {me ? <p className="xs muted">Utkastet sparas i ditt konto medan du skriver.</p> : <p className="xs muted">Logga in för att utkastet ska sparas.</p>}
        </section>
        <section className="stack" aria-label="Resultat">
          <div className="card stack tool-result"><p className="eyebrow">Resultat</p><ToolVisual t={t} d={d} /></div>
          <div className="card card-tight stack">
            <ShareActions title={t.name} text={text} filename={`${t.name}.txt`} onMessage={(x, k) => toast(x, k)} compact />
            {mine.length > 0 && (
              <div className="row" style={{ alignItems: 'flex-end' }}>
                <div className="field" style={{ flex: '1 1 220px' }}><label htmlFor="till-behov">Spara i ett av dina behov</label>
                  <select id="till-behov" className="input" value={need} onChange={(e) => setNeed(e.target.value)}><option value="">Välj behov …</option>{mine.map((n) => <option key={n.id} value={n.id}>{n.title}</option>)}</select></div>
                <button className="btn btn-primary" disabled={!need} onClick={() => saveToolResult(need, { tool: t.id, title: t.name, text, data: d })}>Spara</button>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

function defaults(t: ToolDef): ToolData {
  const d: ToolData = {};
  for (const f of t.fields) {
    if (f.kind === 'rows') d[f.id] = [Array(f.cols!.length).fill(''), Array(f.cols!.length).fill('')].map((r, i) => r.map((_, j) => (f.cols![j].kind === 'select' ? f.cols![j].options![Math.min(i, f.cols![j].options!.length - 1)] : '')));
    else if (f.kind === 'lines') d[f.id] = f.preset ? [...f.preset] : [''];
    else if (f.kind === 'number') d[f.id] = f.id === 'veckor' ? 44 : 0;
    else d[f.id] = '';
  }
  return d;
}

function FieldInput({ f, value, onChange }: { f: ToolField; value: unknown; onChange: (v: string | number | string[] | string[][]) => void }) {
  const id = `tf-${f.id}`;
  if (f.kind === 'rows') {
    const rs = (Array.isArray(value) ? value : []) as string[][];
    const set = (i: number, j: number, v: string) => onChange(rs.map((r, a) => (a === i ? r.map((x, b) => (b === j ? v : x)) : r)));
    return (
      <fieldset className="tool-rows"><legend className="small" style={{ fontWeight: 700 }}>{f.label}</legend>
        {rs.map((r, i) => (
          <div key={i} className="tool-row">
            {f.cols!.map((c, j) => c.kind === 'select'
              ? <select key={c.id} className="input input-small" aria-label={`${c.label}, rad ${i + 1}`} value={r[j] ?? ''} onChange={(e) => set(i, j, e.target.value)}>{c.options!.map((o) => <option key={o}>{o}</option>)}</select>
              : <input key={c.id} type="text" aria-label={`${c.label}, rad ${i + 1}`} placeholder={c.label} value={r[j] ?? ''} onChange={(e) => set(i, j, e.target.value)} />)}
            <button type="button" className="btn btn-small btn-ghost" aria-label={`Ta bort rad ${i + 1}`} onClick={() => onChange(rs.filter((_, a) => a !== i))}>✕</button>
          </div>
        ))}
        <button type="button" className="btn btn-small" onClick={() => onChange([...rs, f.cols!.map((c) => (c.kind === 'select' ? c.options![0] : ''))])}>+ Lägg till rad</button>
      </fieldset>
    );
  }
  if (f.kind === 'lines') {
    const ls = (Array.isArray(value) ? value : [String(value ?? '')]) as string[];
    return <div className="field"><label htmlFor={id}>{f.label}</label><textarea id={id} rows={Math.max(3, ls.length + 1)} value={ls.join('\n')} onChange={(e) => onChange(e.target.value.split('\n'))} />{f.help && <span className="hint">{f.help}</span>}</div>;
  }
  if (f.kind === 'number') return <div className="field"><label htmlFor={id}>{f.label}{f.unit ? ` (${f.unit})` : ''}</label><input id={id} type="number" min={0} value={Number(value ?? 0)} onChange={(e) => onChange(Number(e.target.value))} />{f.help && <span className="hint">{f.help}</span>}</div>;
  if (f.kind === 'long') return <div className="field"><label htmlFor={id}>{f.label}</label><textarea id={id} rows={3} value={String(value ?? '')} placeholder={f.placeholder} onChange={(e) => onChange(e.target.value)} />{f.help && <span className="hint">{f.help}</span>}</div>;
  return <div className="field"><label htmlFor={id}>{f.label}</label><input id={id} type="text" value={String(value ?? '')} placeholder={f.placeholder} onChange={(e) => onChange(e.target.value)} />{f.help && <span className="hint">{f.help}</span>}</div>;
}

const SOLUTION_WORDS = ['app', 'system', 'digital', 'ny tjänst', 'plattform', 'ai', 'robot', 'skärm', 'portal'];

export function ToolVisual({ t, d }: { t: ToolDef; d: ToolData }) {
  const s = (k: string) => String(d[k] ?? '').trim();
  switch (t.view) {
    case 'problem': {
      const warn = SOLUTION_WORDS.filter((w) => `${s('behov')} ${s('vem')}`.toLowerCase().includes(w));
      return (
        <div className="stack">
          <p className="problem-statement"><b>{s('vem') || 'Vem'}</b> behöver <b>{s('behov') || 'vad'}</b> när <b>{s('situation') || 'i vilken situation'}</b>.</p>
          {s('foljd') && <p className="small"><b>I dag:</b> {s('foljd')}</p>}
          {s('vetinte') && <p className="small" style={{ whiteSpace: 'pre-wrap' }}><b>Vi vet inte ännu:</b> {s('vetinte')}</p>}
          {s('losning') && <p className="small muted">Lösningen ni först tänkte på, <i>{s('losning')}</i>, är en möjlighet bland flera.</p>}
          {warn.length > 0 && <p className="small card card-tight card-wait">Behovet innehåller ett lösningsord ({warn.join(', ')}). Försök beskriva vad personen behöver kunna göra, inte hur.</p>}
        </div>
      );
    }
    case 'stakeholders': {
      const rs = toolRows(d.rader);
      const box = (p: string, i: string, title: string, how: string) => (
        <div className={`quad ${p === 'Hög' && i === 'Hög' ? 'quad-hot' : ''}`}><p className="xs" style={{ fontWeight: 700 }}>{title}</p><p className="xs muted">{how}</p>
          <ul>{rs.filter((r) => r[2] === p && r[3] === i).map((r, k) => <li key={k}>{r[0] || 'Utan namn'}</li>)}</ul></div>
      );
      return <div className="quad-grid" aria-label="Påverkan uppåt, intresse åt höger">{box('Hög', 'Låg', 'Hög påverkan, lågt intresse', 'Håll nöjda')}{box('Hög', 'Hög', 'Hög påverkan, högt intresse', 'Arbeta nära')}{box('Låg', 'Låg', 'Låg påverkan, lågt intresse', 'Följ')}{box('Låg', 'Hög', 'Låg påverkan, högt intresse', 'Håll informerade')}</div>;
    }
    case 'whys': return (
      <ol className="whys">
        <li className="whys-problem">{s('problem') || 'Problemet'}</li>
        {toolLines(d.varfor).map((x, i) => <li key={i}><span className="xs muted">Varför {i + 1}</span>{x}</li>)}
        {s('atgard') && <li className="whys-fix"><span className="xs">Det vi kan ändra</span>{s('atgard')}</li>}
      </ol>
    );
    case 'fishbone': return (
      <div className="fish">
        <div className="fish-bones">{t.fields.slice(1).map((f) => (
          <div key={f.id} className="fish-bone"><p className="xs" style={{ fontWeight: 700 }}>{f.label}</p><ul>{toolLines(d[f.id]).map((x, i) => <li key={i} className={/belägg/i.test(x) ? 'evidence' : ''}>{x}</li>)}</ul></div>
        ))}</div>
        <div className="fish-head">{s('problem') || 'Problemet'}</div>
      </div>
    );
    case 'priority': {
      const rs = toolRows(d.rader); const L = ['Liten', 'Mellan', 'Stor'];
      return (
        <div className="prio" role="group" aria-label="Nytta uppåt, insats åt höger">
          {[...L].reverse().map((n) => L.map((ins) => (
            <div key={n + ins} role="group" aria-label={`Nytta ${n.toLowerCase()}, insats ${ins.toLowerCase()}`} className={`prio-cell ${n === 'Stor' && ins === 'Liten' ? 'prio-start' : ''}`}>
              {n === 'Stor' && ins === 'Liten' && <span className="xs" style={{ fontWeight: 700 }}>Börja här</span>}
              {rs.filter((r) => r[1] === n && r[2] === ins).map((r, i) => <span key={i} className="prio-chip">{r[0] || 'Idé'}</span>)}
            </div>
          )))}
          <span className="prio-y xs muted">Nytta ↑</span><span className="prio-x xs muted">Insats →</span>
        </div>
      );
    }
    case 'journey': {
      const rs = toolRows(d.rader);
      return (
        <div className="stack"><p className="small"><b>{s('person') || 'Personen'}</b></p>
          <ol className="journey">{rs.map((r, i) => <li key={i} className={`mood-${r[2] === 'Svårt' ? 'bad' : r[2] === 'Bra' ? 'good' : 'ok'}`}><span className="j-dot" aria-hidden="true" /><b className="small">{r[0] || `Steg ${i + 1}`}</b><span className="xs">{r[1]}</span><span className="xs muted">{r[3]}</span><span className="xs">{r[2]}</span></li>)}</ol></div>
      );
    }
    case 'premortem': {
      const order = ['Mycket', 'Ganska', 'Lite'];
      const rs = [...toolRows(d.rader)].sort((a, b) => order.indexOf(a[1]) - order.indexOf(b[1]));
      return <div className="stack"><p className="small"><b>Testet:</b> {s('test') || '–'}</p>{rs.map((r, i) => <div key={i} className={`card card-tight ${r[1] === 'Mycket' ? 'card-wait' : ''}`}><p className="small"><b>{r[0]}</b> <span className="chip">{r[1]} troligt</span></p><p className="xs">Det gör vi nu: {r[2] || <span className="muted">inget ännu</span>}</p></div>)}</div>;
    }
    case 'benefit': {
      const b = benefit(d); const kr = (x: number) => `${Math.round(x).toLocaleString('sv-SE')} kr`;
      return (
        <div className="stack">
          <div className="benefit-grid">
            <div><b>{Math.round(b.hoursYear).toLocaleString('sv-SE')}</b><span className="xs muted">timmar per år</span></div>
            <div><b>{kr(b.kronorYear)}</b><span className="xs muted">värde per år</span></div>
            <div><b>{kr(b.net)}</b><span className="xs muted">netto per år</span></div>
            <div><b>{Number.isFinite(b.payback) ? `${b.payback.toFixed(1)} år` : '–'}</b><span className="xs muted">återbetalningstid</span></div>
          </div>
          <p className="xs muted">Frigjord tid är inte samma sak som sparade pengar. Skriv vad tiden ska användas till.</p>
          {s('annat') && <p className="small"><b>Annan nytta:</b> {s('annat')}</p>}
        </div>
      );
    }
    case 'interview': return <div className="stack"><p className="small"><b>Syfte:</b> {s('syfte') || '–'} · <b>Vi pratar med:</b> {s('vem') || '–'}</p><ol className="small" style={{ margin: 0, paddingLeft: 20 }}>{toolLines(d.fragor).map((q, i) => <li key={i}>{q}</li>)}</ol></div>;
    case 'pdsa': return (
      <div className="pdsa" aria-label="Planera, gör, studera, agera">
        <div className="pdsa-q pdsa-p"><p className="xs" style={{ fontWeight: 700 }}>Planera</p><p className="small"><b>{s('forandring') || 'Förändringen'}</b></p><p className="xs">Tror: {s('forutsagelse') || '–'}</p><p className="xs">Mäter: {s('matt') || '–'} · Utgångsläge: {s('baslinje') || '–'}</p></div>
        <div className="pdsa-q pdsa-d"><p className="xs" style={{ fontWeight: 700 }}>Gör</p><p className="small">{s('period') || 'Hur länge och var'}</p></div>
        <div className="pdsa-q pdsa-a"><p className="xs" style={{ fontWeight: 700 }}>Agera</p><p className="small">{s('agera') || 'Fortsätta, justera eller avsluta'}</p><p className="xs">Beslutar: {s('beslutar') || '–'}</p></div>
        <div className="pdsa-q pdsa-s"><p className="xs" style={{ fontWeight: 700 }}>Studera</p><p className="small">{s('studera') || 'Fylls i efter testet. Jämför med förutsägelsen.'}</p></div>
      </div>
    );
    case 'empathy': return (
      <div className="empathy">
        {([['Säger', d.sager], ['Tänker', d.tanker], ['Gör', d.gor], ['Känner', d.kanner]] as [string, unknown][]).map(([h, v]) => <div key={h} className="quad"><p className="xs" style={{ fontWeight: 700 }}>{h}</p><ul>{toolLines(v).map((x, i) => <li key={i}>{x}</li>)}</ul></div>)}
        <div className="empathy-person"><b className="small">{s('person') || 'Personen'}</b>{s('behov') && <span className="xs">Behöver: {s('behov')}</span>}</div>
      </div>
    );
    case 'matrix': {
      const sc = matrixScores(d); const top = sc[0]?.total ?? 0;
      return (
        <div className="stack">
          {s('fraga') && <p className="small"><b>{s('fraga')}</b></p>}
          <div className="table-wrap"><table className="table"><thead><tr><th>Alternativ</th><th>Nytta</th><th>Låg kostnad</th><th>Går att göra</th><th>Låg risk</th><th>Summa</th></tr></thead>
            <tbody>{sc.map((r) => <tr key={r.alt} className={r.total === top && top > 0 ? 'matrix-top' : ''}><td><b>{r.alt}</b></td>{r.parts.map((p, i) => <td key={i} className="tabular">{p || '–'}</td>)}<td className="tabular"><b>{r.total}</b></td></tr>)}</tbody></table></div>
          <p className="xs muted">Summan är ett stöd för samtalet. Fråga varför alternativet med högst poäng ändå kan vara fel val.</p>
        </div>
      );
    }
    case 'risk': {
      const rs = toolRows(d.rader); const P = ['Hög', 'Mellan', 'Låg']; const K = ['Liten', 'Mellan', 'Stor'];
      const heat = (p: string, k: string) => P.indexOf(p) <= 0 && K.indexOf(k) >= 1 ? 'risk-hot' : P.indexOf(p) <= 1 && K.indexOf(k) >= 1 ? 'risk-warm' : '';
      return (
        <div className="stack">
          <div className="prio" role="group" aria-label="Sannolikhet uppåt, konsekvens åt höger">
            {P.map((p) => K.map((k) => (
              <div key={p + k} role="group" aria-label={`Sannolikhet ${p.toLowerCase()}, konsekvens ${k.toLowerCase()}`} className={`prio-cell ${heat(p, k)}`}>
                {rs.filter((r) => r[1] === p && r[2] === k).map((r, i) => <span key={i} className="prio-chip">{r[0] || 'Risk'}</span>)}
              </div>
            )))}
            <span className="prio-y xs muted">Sannolikhet ↑</span><span className="prio-x xs muted">Konsekvens →</span>
          </div>
          {rs.filter((r) => r[3]).map((r, i) => <p key={i} className="xs"><b>{r[0]}:</b> {r[3]}{r[4] ? ` (${r[4]})` : ''}</p>)}
        </div>
      );
    }
    case 'comms': return (
      <ol className="journey">{toolRows(d.rader).map((r, i) => <li key={i} className="mood-ok"><span className="j-dot" aria-hidden="true" /><b className="small">{r[0] || `Steg ${i + 1}`} · {r[1] || 'Målgrupp'}</b><span className="xs">{r[2]}</span><span className="xs muted">{[r[3], r[4]].filter(Boolean).join(' · ')}</span></li>)}</ol>
    );
    case 'agenda': {
      const rs = toolRows(d.rader); const total = rs.reduce((a, r) => a + (Number(r[0]) || 0), 0); let at = 0;
      return (
        <div className="stack">
          <p className="small"><b>{s('syfte') || 'Syftet'}</b> · {s('deltagare') || 'Deltagare'} · <b>{total} minuter</b></p>
          <div className="agenda">{rs.map((r, i) => { const start = at; at += Number(r[0]) || 0; return (
            <div key={i} className="agenda-row" style={{ '--w': `${Math.max(8, ((Number(r[0]) || 0) / Math.max(total, 1)) * 100)}%` } as CSSProperties}>
              <span className="xs tabular muted">{start}–{at} min</span><span className="agenda-bar"><b className="xs">{r[1] || 'Moment'}</b></span><span className="xs">{r[2]}{r[3] ? ` · ${r[3]}` : ''}</span>
            </div>); })}</div>
        </div>
      );
    }
    case 'driver': {
      const rs = toolRows(d.rader); const prim = [...new Set(rs.map((r) => r[0]).filter(Boolean))];
      return (
        <div className="driver">
          <div className="driver-goal"><p className="xs" style={{ fontWeight: 700 }}>Mål</p><p className="small"><b>{s('mal') || 'Målet'}</b></p></div>
          <div className="driver-tree">{prim.map((p) => (
            <div key={p} className="driver-branch"><span className="change-chip">{p}</span>
              <div className="stack" style={{ gap: 4 }}>{rs.filter((r) => r[0] === p).map((r, i) => <span key={i} className="xs">{r[1] || '–'} → <b>{r[2] || 'idé'}</b></span>)}</div>
            </div>
          ))}</div>
        </div>
      );
    }
    case 'change': return (
      <div className="change-chain">
        {[['Mål', [s('mal')]], ['Drivkrafter', toolLines(d.drivkrafter)], ['Idéer', toolLines(d.ideer)], ['Antaganden', toolLines(d.antaganden)], ['Mått', toolLines(d.matt)]].map(([h, xs]) => (
          <div key={h as string} className="change-col"><p className="xs" style={{ fontWeight: 700 }}>{h as string}</p>{(xs as string[]).filter(Boolean).map((x, i) => <span key={i} className="change-chip">{x}</span>)}</div>
        ))}
      </div>
    );
  }
}
