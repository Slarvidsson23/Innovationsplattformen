// Metodbanken: alla metodkort på ett ställe, sorterade efter var i arbetet de hjälper.
import { useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { LearnNav } from '../components/SubNav';
import { FilterBar, PageHeader, useFacets, useViewState } from '../components/kit';
import { Icon } from '../components/ui';
import { METHODS, METHOD_PHASE, PHASES, type Method } from '../content/methods';
import { TOOLS } from '../content/tools';

const ROLE: Record<string, string> = { medarbetare: 'Medarbetare', ledare: 'Arbetsledare', chef: 'Chef', samordnare: 'Innovationsenheten', specialist: 'Specialist' };

export default function MethodsPage() {
  const [state, set] = useViewState('metoder', { q: '', sel: {}, sort: 'fas', group: 'fas', view: '' });
  const defs = useMemo(() => [
    { id: 'fas', label: 'Del av arbetet', icon: 'route' as const, get: (m: Method) => [PHASES.find((p) => p.id === METHOD_PHASE[m.id]?.phase)?.label ?? 'Övrigt'], order: [...PHASES.map((p) => p.label), 'Övrigt'] },
    { id: 'roll', label: 'För', icon: 'user' as const, get: (m: Method) => m.for.map((r) => ROLE[r] ?? r) },
    { id: 'niva', label: 'Nivå', icon: 'star' as const, get: (m: Method) => [m.level ?? 'Grund'] },
    { id: 'verktyg', label: 'Verktyg', icon: 'grid' as const, get: (m: Method) => [TOOLS.some((t) => t.method === m.id) ? 'Har ett verktyg' : 'Inget verktyg'] },
  ], []);
  const text = useCallback((m: Method) => `${m.action} ${m.answers} ${m.tip} ${(m.steps ?? []).map((s) => s.title).join(' ')}`, []);
  const { shown, facets } = useFacets(METHODS, state, defs, text);
  const groups = state.group === 'fas'
    ? [...PHASES.map((p) => ({ label: p.label, question: p.question, list: shown.filter((m) => METHOD_PHASE[m.id]?.phase === p.id) })), { label: 'Övrigt', question: '', list: shown.filter((m) => !METHOD_PHASE[m.id]) }].filter((g) => g.list.length)
    : [{ label: '', question: '', list: [...shown].sort((a, b) => a.action.localeCompare(b.action, 'sv')) }];
  return (
    <div className="page stack-lg">
      <LearnNav />
      <PageHeader eyebrow="Metodbanken" icon="book" title="Metoder för varje del av arbetet"
        lead={`${METHODS.length} metodkort med steg, frågor att ställa, exempel och vanliga fallgropar. Flera har ett verktyg att fylla i direkt.`} />
      <FilterBar label="Sök och filtrera metoder" saveKey="metoder" state={state} set={set} facets={facets} total={METHODS.length} shown={shown.length}
        placeholder="Sök, till exempel intervju, test eller prioritera" groups={[['fas', 'Efter del av arbetet'], ['ingen', 'A–Ö']]} />
      {groups.map((g) => (
        <section key={g.label || 'alla'} className="stack" aria-label={g.label || 'Alla metoder'}>
          {g.label && <div><h2 className="h2">{g.label}</h2>{g.question && <p className="small muted">{g.question}</p>}</div>}
          <div className="grid">
            {g.list.map((m) => {
              const tool = TOOLS.find((t) => t.method === m.id);
              return (
                <Link key={m.id} to={`/metod/${m.id}`} className="card card-link stack method-card" style={{ gap: 6 }}>
                  <b style={{ fontSize: '1.08rem' }}>{m.action}</b>
                  <span className="small">{m.answers}</span>
                  <span className="row xs muted" style={{ gap: 10 }}>
                    {m.duration && <span><Icon name="clock" size={12} /> {m.duration}</span>}
                    {m.people && <span><Icon name="users" size={12} /> {m.people}</span>}
                    {tool && <span><Icon name="grid" size={12} /> Verktyg: {tool.name}</span>}
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
