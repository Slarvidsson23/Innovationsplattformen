import { useCallback, useMemo, useState, type CSSProperties } from 'react';
import { statusLine } from '../domain/statusLine';
import { LoginHint } from '../components/hint';
import { Link } from 'react-router-dom';
import { useStore } from '../store/StoreContext';
import { accessTo, roleOf, searchableText, type Access } from '../domain/access';
import { situation } from '../domain/situation';
import { allActions } from '../domain/actions';
import { formatDate } from '../domain/util';
import { Empty, Icon } from '../components/ui';
import { FilterBar, PageHeader, ProcessMap, Tag, useFacets, useViewState } from '../components/kit';
import { STEPS, processStepOf, step, type ProcessStep } from '../content/process';
import { tagStyle } from '../content/tags';
import type { Need } from '../domain/types';

const ROLE: Record<string, string> = { helhetsagare: 'Jag äger helheten', lokal: 'Jag leder lokalt', samordnare: 'Jag samordnar', bidrag: 'Jag bidrar', forfattare: 'Jag har skrivit', mottagare: 'En fråga till mig', mottagning: 'Mottagningen', portfolj: 'I portföljen' };

interface Row { n: Need; a: Access; step: ProcessStep; role: string; mine: boolean; last: string; next?: string }

/** Behov: allt personen har tillgång till. Filter, sortering, gruppering och vy klarar en stor portfölj. */
export default function MyNeeds() {
  const { db, me, person, deviceDrafts } = useStore();
  const [state, set] = useViewState('behov', { q: '', sel: {}, sort: 'senast', group: 'ingen', view: 'kort' });
  const actions = useMemo(() => (me ? allActions(db, me.id) : []), [db, me]);
  // Pågående och avslutade hålls isär. Avslutade kan öppnas, följas upp och väckas igen.
  const [closed, setClosed] = useState(false);
  const allRows: Row[] = useMemo(() => {
    if (!me) return [];
    return db.needs.map((n) => {
      const a = accessTo(n, me.id, { isReception: me.isCoordinator });
      const inPortfolio = me.isCoordinator && n.status !== 'utkast';
      if (a.kind === 'ingen' && !inPortfolio) return null;
      const r = roleOf(n, me.id);
      const role = r ?? (a.kind === 'ingen' ? 'portfolj' : a.kind);
      const dates = [n.createdAt, n.submittedAt, ...n.formulations.map((f) => f.at), ...n.decisions.map((d) => d.at), ...n.milestones.map((m) => m.at), ...db.events.filter((e) => e.needId === n.id).map((e) => e.at)].filter(Boolean) as string[];
      const next = actions.filter((x) => x.needId === n.id && x.due).map((x) => x.due!).sort()[0];
      return { n, a, step: processStepOf(n), role, mine: actions.some((x) => x.needId === n.id), last: dates.sort().at(-1) ?? n.createdAt, next };
    }).filter(Boolean) as Row[];
  }, [db, me, actions]);
  const rows = useMemo(() => allRows.filter((r) => (r.n.status === 'avslutad') === closed), [allRows, closed]);
  const closedCount = allRows.filter((r) => r.n.status === 'avslutad').length;

  const defs = useMemo(() => [
    { id: 'steg', label: 'Steg', icon: 'route' as const, get: (r: Row) => [r.step], labelOf: (v: string) => step(v as ProcessStep).label, order: STEPS.map((s) => s.id), color: true },
    { id: 'forv', label: 'Förvaltning', icon: 'building' as const, get: (r: Row) => [r.n.unit], color: true },
    { id: 'tema', label: 'Tema', icon: 'tag' as const, get: (r: Row) => [r.n.theme], color: true },
    { id: 'roll', label: 'Min roll', icon: 'user' as const, get: (r: Row) => [r.role], labelOf: (v: string) => ROLE[v] ?? v },
    { id: 'att', label: 'Väntar på mig', icon: 'bell' as const, get: (r: Row) => [r.mine ? 'ja' : 'nej'], labelOf: (v: string) => (v === 'ja' ? 'Något väntar på mig' : 'Inget väntar på mig'), order: ['ja', 'nej'] },
  ], []);
  const text = useCallback((r: Row) => `${r.n.title} ${r.n.unit} ${r.n.theme} ${me ? searchableText(r.n, me.id) : ''}`, [me]);
  const { shown, facets } = useFacets(rows, state, defs, text);

  if (!me) {
    return (
      <div className="page page-narrow stack">
        <PageHeader eyebrow="Mina behov" icon="layers" title="Här följer du dina behov" lead={<><LoginHint /> för att se dina behov, besked och det som väntar på dig. Du kan också <Link to="/guide">beskriva ett behov</Link> utan att logga in, eller <Link to="/epost">mejla in det</Link>.</>} />
        {deviceDrafts.length > 0 && <div className="card card-tight stack"><p className="eyebrow">Utkast i den här webbläsaren</p>{deviceDrafts.map((d) => <Link key={d.id} to={`/guide/${d.id}`}>{d.title || 'Nytt behov'}</Link>)}</div>}
      </div>
    );
  }

  const sorted = [...shown].sort((a, b) => {
    switch (state.sort) {
      case 'titel': return a.n.title.localeCompare(b.n.title, 'sv');
      case 'forv': return a.n.unit.localeCompare(b.n.unit, 'sv') || a.n.title.localeCompare(b.n.title, 'sv');
      case 'datum': return (a.next ?? '9999').localeCompare(b.next ?? '9999');
      case 'steg': return STEPS.findIndex((s) => s.id === a.step) - STEPS.findIndex((s) => s.id === b.step);
      default: return b.last.localeCompare(a.last);
    }
  });
  const groupKey = (r: Row) => state.group === 'steg' ? r.step : state.group === 'forv' ? r.n.unit : state.group === 'tema' ? r.n.theme : state.group === 'roll' ? r.role : '';
  const groupLabel = (k: string) => state.group === 'steg' ? step(k as ProcessStep).label : state.group === 'roll' ? (ROLE[k] ?? k) : k;
  const groups: [string, Row[]][] = state.group === 'ingen' ? [['', sorted]] : [...sorted.reduce((m, r) => m.set(groupKey(r), [...(m.get(groupKey(r)) ?? []), r]), new Map<string, Row[]>())]
    .sort((a, b) => state.group === 'steg' ? STEPS.findIndex((s) => s.id === a[0]) - STEPS.findIndex((s) => s.id === b[0]) : a[0].localeCompare(b[0], 'sv'));
  const counts = rows.reduce<Partial<Record<ProcessStep, number>>>((m, r) => ({ ...m, [r.step]: (m[r.step] ?? 0) + 1 }), {});
  const href = (n: Need) => (n.status === 'utkast' ? `/guide/${n.id}` : `/behov/${n.id}`);
  const title = (r: Row) => (r.a.kind === 'mottagare' ? r.a.handovers[0].question : r.n.title || `Behov i ${r.n.unit}`);
  const waitingCount = rows.filter((r) => r.mine).length;

  return (
    <div className="page stack-lg">
      <PageHeader eyebrow={me.isCoordinator ? 'Portföljen' : 'Behov'} icon="layers" title={me.isCoordinator ? 'Alla behov i portföljen' : 'Dina behov'}
        lead={waitingCount ? <><b>{waitingCount}</b> av {rows.length} behov har något som väntar på dig.</> : 'De behov du deltar i, har skrivit eller har fått en fråga från.'}
        primary={<Link to="/guide?ny=1" className="btn btn-primary"><Icon name="plus" size={18} /> Beskriv ett nytt behov</Link>}
        secondary={waitingCount > 0 && !(state.sel.att ?? []).includes('ja') ? <button className="btn" onClick={() => set({ sel: { ...state.sel, att: ['ja'] } })}><Icon name="bell" size={18} /> Visa det som väntar på mig</button> : undefined} />

      <div className="seg" role="tablist" aria-label="Pågående eller avslutade behov">
        <button role="tab" aria-selected={!closed} className="seg-btn" onClick={() => setClosed(false)}>Pågående <span className="count">{allRows.length - closedCount}</span></button>
        <button role="tab" aria-selected={closed} className="seg-btn" onClick={() => setClosed(true)}>Avslutade <span className="count">{closedCount}</span></button>
      </div>
      {closed && <p className="small muted" style={{ marginTop: -12 }}>Avslutade behov finns kvar här. Öppna ett för att se beskedet, följa upp hur stödet fungerade eller väcka det igen.</p>}

      {!closed && rows.length > 0 && <section className="card stack" aria-label="Var behoven är i processen">
        <div className="section-h"><span className="eyebrow"><Icon name="route" size={16} /> Var i processen</span><Link to="/process" className="link-tertiary">Om processen <Icon name="arrow" size={14} /></Link></div>
        <ProcessMap compact counts={counts} selected={(state.sel.steg ?? [])[0] as ProcessStep | undefined} label="Filtrera på steg i processen"
          onSelect={(s) => set({ sel: { ...state.sel, steg: (state.sel.steg ?? []).includes(s) ? [] : [s] } })} />
        {(state.sel.steg ?? [])[0] && <p className="small card card-tight card-tint row between"><span>Visar bara behov i steget <b>{STEPS.find((x) => x.id === state.sel.steg[0])?.label}</b>.</span><button className="btn btn-small" onClick={() => set({ sel: { ...state.sel, steg: [] } })}>Visa alla steg</button></p>}
      </section>}

 {(rows.length > 5 || !!state.q || Object.values(state.sel).some((v) => v?.length)) && <FilterBar label="Sök och filtrera behov" saveKey="behov" state={state} set={set} facets={facets} total={rows.length} shown={shown.length}
        placeholder="Sök på titel, förvaltning, tema eller innehåll"
        sorts={[['senast', 'Senast ändrad'], ['datum', 'Närmaste datum för mig'], ['steg', 'Steg i processen'], ['titel', 'Titel A–Ö'], ['forv', 'Förvaltning']]}
        groups={[['ingen', 'Ingen gruppering'], ['steg', 'Steg'], ['forv', 'Förvaltning'], ['tema', 'Tema'], ['roll', 'Min roll']]}
        views={[['kort', 'Kort', 'grid'], ['lista', 'Lista', 'list'], ['tavla', 'Tavla', 'board']]} />}

      {shown.length === 0 && <Empty>{rows.length ? 'Inga behov matchar sökningen eller filtren.' : closed ? 'Du har inga avslutade behov.' : 'Du har inga pågående behov.'}</Empty>}

      {state.view === 'tavla' && shown.length > 0 && (
        <div className="board" aria-label="Behoven som tavla per steg">
          {STEPS.map((s) => {
            const col = sorted.filter((r) => r.step === s.id);
            return (
              <section key={s.id} className="board-col" style={tagStyle(s.id) as CSSProperties} aria-label={`${s.label}, ${col.length} behov`}>
                <h3><span className="row" style={{ gap: 6 }}><Icon name={s.icon} size={16} />{s.label}</span><span className="chip">{col.length}</span></h3>
                {col.map((r) => (
                  <Link key={r.n.id} to={href(r.n)} className="board-card">
                    <b>{title(r)}</b>
                    <span className="row" style={{ gap: 4 }}><Tag value={r.n.unit} /><Tag value={r.n.theme} /></span>
                    {r.mine && <span className="xs" style={{ color: 'var(--lilja)', fontWeight: 700 }}><Icon name="bell" size={12} /> Väntar på dig{r.next ? ` · ${formatDate(r.next)}` : ''}</span>}
                  </Link>
                ))}
              </section>
            );
          })}
        </div>
      )}

      {state.view !== 'tavla' && groups.map(([g, list]) => (
        <section key={g || 'alla'} className="stack" aria-label={g ? groupLabel(g) : 'Behov'}>
          {g && <div className="group-h"><Tag value={g} label={groupLabel(g)} large /><span className="count">{list.length}</span></div>}
          {state.view === 'lista' ? (
            <div className="table-wrap">
              <table className="ntable table-cards">
                <thead><tr><th>Behov</th><th>Steg</th><th>Förvaltning och tema</th><th>Min roll</th><th>Nästa datum för mig</th></tr></thead>
                <tbody>
                  {list.map((r) => (
                    <tr key={r.n.id}>
                      <td data-label="Behov" className="t-title"><Link to={href(r.n)}>{title(r)}</Link><div className="xs muted">{situation(r.n)}</div></td>
                      <td data-label="Steg"><Tag value={r.step} label={step(r.step).label} /></td>
                      <td data-label="Förvaltning och tema"><span className="row" style={{ gap: 4 }}><Tag value={r.n.unit} /><Tag value={r.n.theme} /></span></td>
                      <td data-label="Min roll" className="small">{ROLE[r.role] ?? r.role}</td>
                      <td data-label="Nästa datum för mig" className="small tabular">{r.next ? formatDate(r.next, true) : <span className="muted">–</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="grid stagger">
              {list.map((r) => (
                <Link key={r.n.id} to={href(r.n)} className="card card-tight card-link ncard" style={{ ...(tagStyle(r.step) as CSSProperties), ...(r.n.status === 'utkast' ? { borderStyle: 'dashed' } : {}) }}>
                  <span className="row between" style={{ gap: 6 }}><span className="eyebrow" style={{ color: 'var(--tag-ink)' }}><Icon name={step(r.step).icon} size={14} />{step(r.step).label}</span>{r.mine && <span className="chip chip-action"><Icon name="bell" size={12} /> Din tur</span>}</span>
                  <span className="ntitle">{title(r)}</span>
                  {r.a.kind !== 'mottagare' && r.n.status !== 'utkast' && <span className="xs status-mini">{statusLine(db, r.n, me.id).text}</span>}
                  <span className="small muted">{r.a.kind === 'mottagare' ? `I behovet ${r.n.title}` : situation(r.n)}</span>
                  <span className="row" style={{ gap: 4 }}><Tag value={r.n.unit} /><Tag value={r.n.theme} /></span>
                  <span className="nfoot xs muted"><span>{ROLE[r.role] ?? r.role}</span><span>{r.n.status === 'utkast' ? (r.n.authorId === me.id ? 'Bara du ser det' : `Delat av ${person(r.n.authorId)?.name}`) : `Ändrat ${formatDate(r.last)}`}</span></span>
                </Link>
              ))}
            </div>
          )}
        </section>
      ))}

      {deviceDrafts.length > 0 && (
        <section className="stack" aria-label="Utkast på den här enheten">
          <h2 className="h3">Utkast på den här enheten</h2>
          <div className="grid">{deviceDrafts.map((n) => <Link key={n.id} to={`/guide/${n.id}`} className="card card-tight card-link" style={{ borderStyle: 'dashed' }}><p style={{ fontWeight: 600 }}>{n.title || 'Nytt behov'}</p><p className="small muted">Öppna för att flytta det till ditt konto</p></Link>)}</div>
        </section>
      )}
    </div>
  );
}
