// Redaktion: metodkort, tips och stödkatalog ändras här, utan att koden ändras.
import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useStore } from '../store/StoreContext';
import { BASE_METHOD_LIST, PHASES } from '../content/methods';
import { METHOD_FIELDS, SUPPORT_FIELDS, baseMethod, canEditContent, currentValue, slug, supportCatalog, type FieldDef } from '../domain/content';
import type { ContentEdit } from '../domain/types';
import { formatDate } from '../domain/util';
import { Icon } from '../components/ui';
import { LearnNav } from '../components/SubNav';
import { PageHeader } from '../components/kit';

type Kind = ContentEdit['kind'];

export default function EditorPage() {
  const { tab = 'metoder', id } = useParams();
  const nav = useNavigate();
  const { db, me, person } = useStore();
  const kind: Kind = tab === 'stod' ? 'support' : 'method';
  const [q, setQ] = useState('');
  if (!canEditContent(me)) {
    return (
      <div className="page page-narrow stack">
        <h1 className="h1">Redaktion</h1>
        <p className="lead">Här ändrar redaktörer metodkort, tips och stödkatalog. En administratör ger rollen redaktör under Administration.</p>
      </div>
    );
  }
  const edits = db.contentEdits ?? [];
  const editOf = (k: Kind, t: string) => edits.find((e) => e.id === `${k}:${t}`);
  const methodIds = [...BASE_METHOD_LIST.map((m) => m.id), ...edits.filter((e) => e.kind === 'method' && e.isNew).map((e) => e.targetId)];
  const items = kind === 'method'
    ? methodIds.map((mid) => ({ id: mid, name: String(currentValue(db, 'method', mid, 'action') ?? mid), sub: String(currentValue(db, 'method', mid, 'tip') ?? '') }))
    : supportCatalog(db, true).map((a) => ({ id: a.id, name: a.name, sub: a.helpsWith }));
  const shown = items.filter((x) => !q || `${x.name} ${x.sub}`.toLowerCase().includes(q.toLowerCase()));
  const changed = edits.filter((e) => e.kind === kind).length;

  return (
    <div className="page stack-lg">
      <LearnNav />
      <PageHeader eyebrow="Redaktion" icon="pen" title="Metodkort, tips och stödkatalog" lead="Ändringar syns direkt för alla. Grundinnehållet finns kvar, så att en ändring alltid kan återställas. Varje ändring loggas." />
      <div role="tablist" aria-label="Vad du redigerar" className="lens-tabs">
        <button role="tab" aria-selected={kind === 'method'} className="lens-tab" onClick={() => nav('/redaktion/metoder')}>Metodkort och tips</button>
        <button role="tab" aria-selected={kind === 'support'} className="lens-tab" onClick={() => nav('/redaktion/stod')}>Stödkatalogen</button>
      </div>
      <div className="editor">
        <aside className="editor-list stack" style={{ alignContent: 'start' }} aria-label={kind === 'method' ? 'Metodkort' : 'Stödfunktioner'}>
          <div className="field"><label htmlFor="red-sok" className="sr-only">Sök</label><input id="red-sok" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Sök bland korten" /></div>
          <p className="xs muted">{items.length} st · {changed} ändrade</p>
          <ul className="editor-items">
            {shown.map((x) => { const e = editOf(kind, x.id); return (
              <li key={x.id}>
                <Link to={`/redaktion/${tab}/${x.id}`} className={`editor-item ${id === x.id ? 'on' : ''}`} aria-current={id === x.id ? 'page' : undefined}>
                  <span className="small" style={{ fontWeight: 600 }}>{x.name || 'Utan namn'}</span>
                  <span className="xs muted">{e?.hidden ? 'Dold · ' : ''}{e?.isNew ? 'Ny · ' : e && Object.keys(e.fields).length ? 'Ändrad · ' : ''}{x.sub.slice(0, 70)}</span>
                </Link>
              </li>
            ); })}
          </ul>
          <NewItem kind={kind} />
        </aside>
        <section className="editor-main">
          {id ? <EditForm key={`${kind}:${id}`} kind={kind} targetId={id} /> : (
            <div className="card stack">
              <h2 className="h2">Välj något att redigera</h2>
              <p className="small">{kind === 'method' ? 'Ett metodkort har ett tips som visas i arbetet, en förklaring, steg och en mall. Fas och tidpunkt styr var kortet visas i upptäcktskartan.' : 'Stödkatalogen visar vem som hjälper med vad, hur lång tid det tar och vad man behöver ha med sig. Taket styr kapaciteten i samordningen.'}</p>
              {edits.filter((e) => e.kind === kind).slice(-5).reverse().map((e) => <p key={e.id} className="xs muted">{person(e.by)?.name} ändrade {e.targetId}, {formatDate(e.at)}</p>)}
            </div>
          )}
        </section>
      </div>
      <p className="xs muted">Det öppna API:t för metoder byggs vid varje publicering och visar grundinnehållet. Ändringar här syns i verktyget direkt.</p>
    </div>
  );
}

function NewItem({ kind }: { kind: Kind }) {
  const { db, editContent } = useStore();
  const nav = useNavigate();
  const [name, setName] = useState('');
  const [open, setOpen] = useState(false);
  if (!open) return <button className="btn btn-small" onClick={() => setOpen(true)}><Icon name="plus" size={14} /> {kind === 'method' ? 'Nytt metodkort' : 'Ny stödfunktion'}</button>;
  const create = () => {
    const base = slug(name);
    const taken = new Set([...BASE_METHOD_LIST.map((m) => m.id), ...db.supportActors.map((a) => a.id), ...(db.contentEdits ?? []).map((e) => e.targetId)]);
    let tid = base; let i = 2; while (taken.has(tid)) tid = `${base}-${i++}`;
    const values: Record<string, string> = kind === 'method' ? { action: name, answers: 'Fylls i av redaktören.', tip: 'Fylls i av redaktören.', phase: 'forsta', moment: '' } : { name, helpsWith: 'Fylls i av redaktören.' };
    if (editContent({ type: 'spara', kind, targetId: tid, values, isNew: true })) { setOpen(false); setName(''); nav(`/redaktion/${kind === 'method' ? 'metoder' : 'stod'}/${tid}`); }
  };
  return (
    <div className="card card-tight stack">
      <div className="field"><label htmlFor="ny-namn">{kind === 'method' ? 'Vad gör man?' : 'Funktionens namn'}</label><input id="ny-namn" type="text" value={name} onChange={(e) => setName(e.target.value)} /></div>
      <div className="row"><button className="btn btn-small btn-primary" disabled={name.trim().length < 3} onClick={create}>Skapa</button><button className="btn btn-small btn-ghost" onClick={() => setOpen(false)}>Avbryt</button></div>
    </div>
  );
}

const toText = (v: unknown) => (Array.isArray(v) ? v.join('\n') : v === undefined || v === null ? '' : String(v));

function EditForm({ kind, targetId }: { kind: Kind; targetId: string }) {
  const { db, person, editContent } = useStore();
  const defs = kind === 'method' ? METHOD_FIELDS : SUPPORT_FIELDS;
  const edit = (db.contentEdits ?? []).find((e) => e.id === `${kind}:${targetId}`);
  const base: Record<string, unknown> | undefined = kind === 'method' ? (baseMethod(targetId) as unknown as Record<string, unknown> | undefined) : (db.supportActors.find((a) => a.id === targetId) as unknown as Record<string, unknown> | undefined);
  const initial = useMemo(() => Object.fromEntries(defs.map((d) => [d.id, toText(currentValue(db, kind, targetId, d.id))])), [db, kind, targetId, defs]);
  const [v, setV] = useState<Record<string, string>>(initial);
  if (!base && !edit) return <div className="card"><p>Det finns inget med det namnet.</p></div>;
  const dirty = defs.some((d) => v[d.id] !== initial[d.id]);
  const save = () => {
    const values: Record<string, string | string[] | number> = {};
    for (const d of defs) values[d.id] = d.type === 'lines' ? v[d.id].split('\n').map((x) => x.trim()).filter(Boolean) : d.type === 'number' ? (v[d.id].trim() ? Number(v[d.id]) : '') : v[d.id];
    editContent({ type: 'spara', kind, targetId, values });
  };
  const changedFromBase = (d: FieldDef) => !!edit && d.id in edit.fields;
  return (
    <div className="card stack">
      <div className="row between">
        <div>
          <p className="eyebrow">{kind === 'method' ? 'Metodkort' : 'Stödfunktion'}{edit?.isNew ? ' · nytt' : ''}{edit?.hidden ? ' · dolt för alla' : ''}</p>
          <h2 className="h2" style={{ marginTop: 4 }}>{v[kind === 'method' ? 'action' : 'name'] || 'Utan namn'}</h2>
        </div>
        {kind === 'method' && !edit?.hidden && <Link className="btn btn-small btn-ghost" to={`/metod/${targetId}`}>Visa kortet</Link>}
      </div>
      {defs.map((d) => (
        <div key={d.id} className={`field ${changedFromBase(d) && !edit?.isNew ? 'field-changed' : ''}`}>
          <label htmlFor={`ed-${d.id}`}>{d.label}{changedFromBase(d) && !edit?.isNew && <span className="chip chip-action" style={{ marginLeft: 8 }}>Ändrat</span>}</label>
          {d.type === 'phase'
            ? <select id={`ed-${d.id}`} className="input" value={v[d.id]} onChange={(e) => setV({ ...v, [d.id]: e.target.value })}><option value="">Ingen fas</option>{PHASES.map((p) => <option key={p.id} value={p.id}>{p.label}: {p.question}</option>)}</select>
            : d.type === 'long' || d.type === 'lines'
              ? <textarea id={`ed-${d.id}`} rows={d.type === 'lines' ? 4 : 3} value={v[d.id]} onChange={(e) => setV({ ...v, [d.id]: e.target.value })} />
              : <input id={`ed-${d.id}`} type={d.type === 'number' ? 'number' : 'text'} min={d.type === 'number' ? 0 : undefined} value={v[d.id]} onChange={(e) => setV({ ...v, [d.id]: e.target.value })} />}
          {d.help && <span className="hint">{d.help}</span>}
          {changedFromBase(d) && base && !edit?.isNew && <span className="hint">Grundtext: {toText(base[d.id]).slice(0, 200) || 'tom'}</span>}
        </div>
      ))}
      {kind === 'method' && v.tip && (
        <div className="tip-preview" aria-label="Så visas tipset">
          <p className="xs muted">Så visas tipset i arbetet</p>
          <div className="card card-tight card-tint row"><Icon name="bulb" size={18} color="var(--action)" /><span className="small"><b>Tips:</b> {v.tip}</span></div>
        </div>
      )}
      <div className="row">
        <button className="btn btn-primary" disabled={!dirty} onClick={save}>Spara</button>
        {dirty && <button className="btn btn-ghost" onClick={() => setV(initial)}>Ångra</button>}
        <span style={{ flex: 1 }} />
        <button className="btn btn-small" onClick={() => editContent({ type: 'dolj', kind, targetId, hidden: !edit?.hidden })}>{edit?.hidden ? 'Visa igen' : 'Dölj för alla'}</button>
        {edit && <button className="btn btn-small btn-ghost" onClick={() => { if (editContent({ type: 'aterstall', id: edit.id })) setV(Object.fromEntries(defs.map((d) => [d.id, toText(base?.[d.id])]))); }}>{edit.isNew ? 'Ta bort' : 'Återställ grundinnehållet'}</button>}
      </div>
      {edit && edit.history.length > 0 && (
        <details className="fold"><summary>Ändringar ({edit.history.length}) <span className="chev" aria-hidden="true">›</span></summary>
          <div className="fold-body stack">{[...edit.history].reverse().map((h, i) => <p key={i} className="xs">{formatDate(h.at)}: {person(h.by)?.name ?? 'Borttagen användare'} ändrade {h.falt.map((f) => defs.find((d) => d.id === f)?.label.toLowerCase() ?? f).join(', ') || 'inget'}</p>)}</div>
        </details>
      )}
    </div>
  );
}
