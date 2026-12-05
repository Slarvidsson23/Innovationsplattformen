import { useCallback, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useStore } from '../store/StoreContext';
import { CoordinationNav } from '../components/SubNav';
import { FilterBar, PageHeader, Tag, useFacets, useViewState } from '../components/kit';
import { Icon } from '../components/ui';
import { Tabs } from '../components/viz';
import { DEFAULT_GALLRING, HANDLING_LABEL, TABELL_LABEL } from '../domain/audit';
import { formatDateTime } from '../domain/util';
import type { AuditEntry, Person } from '../domain/types';

type Tab = 'roller' | 'logg' | 'gallring';

/** Administration: roller, logg över ändringar och gallring. Registratorn ser loggen. */
export default function AdminPage() {
  const { me } = useStore();
  const { tab } = useParams();
  const nav = useNavigate();
  const archivist = me?.stodrollId === 'arkivarie';
  if (!me?.isAdmin && !archivist) {
    return <div className="page page-narrow"><PageHeader eyebrow="Administration" icon="shield" title="För administratörer" lead="Här ger administratörer roller, följer loggen över ändringar och styr gallringen. Be en administratör om du behöver rollen mottagning." /></div>;
  }
  const tabs: [Tab, React.ReactNode][] = me?.isAdmin
    ? [['roller', <><Icon name="users" size={18} /> Roller</>], ['logg', <><Icon name="list" size={18} /> Logg</>], ['gallring', <><Icon name="clock" size={18} /> Gallring</>]]
    : [['logg', <><Icon name="list" size={18} /> Logg</>]];
  const t = (tabs.some(([k]) => k === tab) ? tab : tabs[0][0]) as Tab;
  return (
    <div className="page stack-lg">
      <CoordinationNav />
      <PageHeader eyebrow="Administration" icon="shield" title={t === 'roller' ? 'Roller' : t === 'logg' ? 'Logg över ändringar' : 'Gallring'}
        lead={t === 'roller' ? 'Ge och ta bort rollerna mottagning och administratör. Varje ändring loggas.' : t === 'logg' ? 'Vem gjorde vad och när. Loggen visar vilka fält som ändrades, inte innehållet, och går inte att ändra.' : 'Hur länge utkast, notiser och loggrader sparas. Diarieförda handlingar gallras enligt regionens dokumenthanteringsplan.'} />
      {tabs.length > 1 && <Tabs<Tab> label="Administrationens delar" value={t} onChange={(v) => nav(`/admin/${v}`)} options={tabs} />}
      {t === 'roller' && <Roles />}
      {t === 'logg' && <AuditLog />}
      {t === 'gallring' && <GallringPanel />}
    </div>
  );
}

function Roles() {
  const { db, me, setRoles } = useStore();
  const [state, set] = useViewState('admin-roller', { q: '', sel: {}, sort: 'namn', group: 'ingen', view: 'lista' });
  const people = useMemo(() => db.people.filter((p) => p.name !== 'Borttagen användare'), [db.people]);
  const defs = useMemo(() => [
    { id: 'roll', label: 'Roll', icon: 'shield' as const, get: (p: Person) => [p.isAdmin ? 'Administratör' : '', p.isCoordinator ? 'Mottagning' : '', p.isEditor ? 'Redaktör' : '', !p.isAdmin && !p.isCoordinator && !p.isEditor ? 'Ingen särskild roll' : ''].filter(Boolean) },
    { id: 'forv', label: 'Förvaltning', icon: 'building' as const, get: (p: Person) => [p.unit], color: true },
  ], []);
  const text = useCallback((p: Person) => `${p.name} ${p.title} ${p.unit}`, []);
  const { shown, facets } = useFacets(people, state, defs, text);
  const sorted = [...shown].sort((a, b) => a.name.localeCompare(b.name, 'sv'));
  return (
    <section className="stack">
      <FilterBar label="Sök personer" state={state} set={set} facets={facets} total={people.length} shown={shown.length} placeholder="Sök på namn, titel eller förvaltning" />
      <div className="table-wrap">
        <table className="ntable table-cards">
          <thead><tr><th>Person</th><th>Förvaltning</th><th>Mottagning och stödsamordnare</th><th>Redaktör</th><th>Administratör</th></tr></thead>
          <tbody>
            {sorted.map((p) => (
              <tr key={p.id}>
                <td data-label="Person"><b>{p.name}</b><div className="xs muted">{p.title}</div></td>
                <td data-label="Förvaltning"><Tag value={p.unit} /></td>
                <td data-label="Mottagning"><label className="row" style={{ gap: 8 }}><input type="checkbox" checked={!!p.isCoordinator} onChange={(e) => setRoles(p.id, { isCoordinator: e.target.checked, isAdmin: !!p.isAdmin, isEditor: !!p.isEditor })} aria-label={`Mottagning för ${p.name}`} style={{ width: 20, height: 20, accentColor: 'var(--lilja)' }} /><span className="small">{p.isCoordinator ? 'Ja' : 'Nej'}</span></label></td>
                <td data-label="Redaktör"><label className="row" style={{ gap: 8 }}><input type="checkbox" checked={!!p.isEditor} onChange={(e) => setRoles(p.id, { isCoordinator: !!p.isCoordinator, isAdmin: !!p.isAdmin, isEditor: e.target.checked })} aria-label={`Redaktör för ${p.name}`} style={{ width: 20, height: 20, accentColor: 'var(--lilja)' }} /><span className="small">{p.isEditor ? 'Ja' : 'Nej'}</span></label></td>
                <td data-label="Administratör"><label className="row" style={{ gap: 8 }}><input type="checkbox" checked={!!p.isAdmin} onChange={(e) => setRoles(p.id, { isCoordinator: !!p.isCoordinator, isAdmin: e.target.checked, isEditor: !!p.isEditor })} aria-label={`Administratör för ${p.name}`} style={{ width: 20, height: 20, accentColor: 'var(--lilja)' }} /><span className="small">{p.isAdmin ? 'Ja' : 'Nej'}{p.id === me?.id ? ' (du)' : ''}</span></label></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="tertiary"><Icon name="shield" size={14} /> Personen väljer själv förvaltning, nivå och roll i en stödfunktion i Min profil. Rollerna mottagning, redaktör och administratör kan bara ges här. Redaktören ändrar metodkort, tips och stödkatalog. Det måste alltid finnas minst en administratör.</p>
    </section>
  );
}

function AuditLog() {
  const { db, person } = useStore();
  const rows = useMemo(() => [...(db.audit ?? [])].sort((a, b) => b.at.localeCompare(a.at)), [db.audit]);
  const [state, set] = useViewState('admin-logg', { q: '', sel: {}, sort: 'nyast', group: 'ingen', view: 'lista' });
  const nameOf = (id: string) => person(id)?.name ?? (id === 'system' ? 'Verktyget' : 'Okänd');
  const defs = useMemo(() => [
    { id: 'handling', label: 'Handling', icon: 'list' as const, get: (a: AuditEntry) => [a.handling], labelOf: (v: string) => HANDLING_LABEL[v as AuditEntry['handling']] ?? v },
    { id: 'tabell', label: 'Gäller', icon: 'layers' as const, get: (a: AuditEntry) => [a.tabell], labelOf: (v: string) => TABELL_LABEL[v] ?? v },
  ], []);
  const text = useCallback((a: AuditEntry) => `${a.rad} ${a.beskrivning} ${a.falt.join(' ')} ${person(a.actor)?.name ?? ''} ${db.needs.find((n) => n.id === a.rad)?.title ?? ''}`, [person, db.needs]);
  const { shown, facets } = useFacets(rows, state, defs, text);
  const what = (a: AuditEntry) => {
    if (a.tabell === 'needs') { const n = db.needs.find((x) => x.id === a.rad); return n ? <Link to={`/behov/${n.id}`}>{n.title || `Behov i ${n.unit}`}</Link> : <span className="muted">{a.rad}</span>; }
    if (a.tabell === 'profiles') return nameOf(a.rad);
    return a.rad;
  };
  return (
    <section className="stack">
      <FilterBar label="Sök i loggen" state={state} set={set} facets={facets} total={rows.length} shown={shown.length} placeholder="Sök på person, behov eller fält" />
      {shown.length === 0 ? <p className="tertiary">Ingenting loggat ännu. Varje ändring av behov, personer och delade poster hamnar här.</p> : (
        <div className="table-wrap">
          <table className="ntable table-cards">
            <thead><tr><th>När</th><th>Vem</th><th>Handling</th><th>Gäller</th><th>Ändrade fält</th></tr></thead>
            <tbody>
              {shown.slice(0, 300).map((a) => (
                <tr key={a.id}>
                  <td data-label="När" className="small tabular">{formatDateTime(a.at)}</td>
                  <td data-label="Vem" className="small">{nameOf(a.actor)}</td>
                  <td data-label="Handling" className="small"><b>{HANDLING_LABEL[a.handling]}</b>{a.beskrivning && <div className="xs muted">{a.beskrivning}</div>}</td>
                  <td data-label="Gäller" className="small">{TABELL_LABEL[a.tabell] ?? a.tabell}: {what(a)}</td>
                  <td data-label="Ändrade fält" className="xs muted">{a.falt.slice(0, 6).join(', ')}{a.falt.length > 6 ? ` och ${a.falt.length - 6} till` : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {shown.length > 300 && <p className="tertiary">Visar de 300 senaste. Använd sök och filter för att hitta äldre rader.</p>}
    </section>
  );
}

function GallringPanel() {
  const { db, setGallring, runGallring } = useStore();
  const g = db.gallring ?? DEFAULT_GALLRING;
  const [f, setF] = useState(g);
  const [busy, setBusy] = useState(false);
  const field = (k: keyof typeof f, label: string, help: string) => (
    <div className="field">
      <label htmlFor={`g-${k}`}>{label}</label>
      <input id={`g-${k}`} type="number" min={1} max={120} value={f[k]} onChange={(e) => setF({ ...f, [k]: Math.max(1, Number(e.target.value) || 1) })} className="input" style={{ maxWidth: 140 }} />
      <span className="xs muted">{help}</span>
    </div>
  );
  return (
    <section className="card stack" aria-label="Gallringsregler">
      <div className="form-grid">
        {field('utkastManader', 'Utkast, månader', 'Utkast som inte ändrats på så länge tas bort. Inskickade behov tas aldrig bort här.')}
        {field('notiserManader', 'Notiser och påminnelser, månader', 'Äldre notiser tas bort.')}
        {field('loggManader', 'Loggen över ändringar, månader', 'Stäm av med Regionarkivet.')}
      </div>
      <div className="row">
        <button className="btn btn-primary" disabled={JSON.stringify(f) === JSON.stringify(g)} onClick={() => setGallring(f)}>Spara reglerna</button>
        <button className="btn" disabled={busy} onClick={async () => { setBusy(true); await runGallring(); setBusy(false); }}><Icon name="clock" size={16} /> Gallra nu</button>
      </div>
      <p className="tertiary">Med server gallras det automatiskt varje natt. Diarieförda handlingar gallras enligt regionens dokumenthanteringsplan och hanteras av Regionarkivet, inte här.</p>
    </section>
  );
}
