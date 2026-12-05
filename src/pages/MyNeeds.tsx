import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../store/StoreContext';
import { accessTo, searchableText } from '../domain/access';
import { situation } from '../domain/situation';
import { Empty } from '../components/ui';

/** Behov: allt personen har tillgång till, med sökning som följer samma åtkomstregler som behovssidan. */
export default function MyNeeds() {
  const { db, me, person, deviceDrafts } = useStore();
  const [q, setQ] = useState('');
  if (!me) {
    return (
      <div className="page page-narrow stack">
        <h1 className="h1">Behov</h1>
        <p className="lead">Logga in för att se dina behov. Du kan också <Link to="/guide">beskriva ett behov</Link> utan att logga in. Det sparas då bara på den här enheten.</p>
      </div>
    );
  }
  const rows = db.needs.map((n) => ({ n, a: accessTo(n, me.id, { isReception: me.isCoordinator }) })).filter(({ a }) => a.kind !== 'ingen');
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const hit = (id: string) => { const n = db.needs.find((x) => x.id === id)!; const text = `${n.title} ${searchableText(n, me.id)}`.toLowerCase(); return words.every((w) => text.includes(w)); };
  const shown = rows.filter(({ n }) => !words.length || hit(n.id));
  const groups: [string, typeof shown][] = [
    ['Pågår', shown.filter(({ n }) => ['pagar', 'besked', 'inskickat', 'pausad'].includes(n.status))],
    ['Utkast', shown.filter(({ n }) => n.status === 'utkast')],
    ['Avslutade', shown.filter(({ n }) => n.status === 'avslutad')],
  ];
  return (
    <div className="page stack-lg">
      <div className="row between" style={{ alignItems: 'flex-end' }}>
        <div>
          <h1 className="h1">Behov</h1>
          <p className="lead" style={{ marginTop: 6 }}>De behov du deltar i, har skrivit eller har fått en fråga från.</p>
        </div>
        <Link to="/guide?ny=1" className="btn btn-primary">Beskriv ett nytt behov</Link>
      </div>
      <div className="field" style={{ maxWidth: 520 }}>
        <label htmlFor="sok">Sök i dina behov</label>
        <input id="sok" type="search" className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Till exempel kallelse eller byte" />
        <span className="xs muted">Sökningen visar bara det du har rätt att se. I ett behov där du bara har fått en fråga söker du bara i frågan.</span>
      </div>
      {shown.length === 0 && deviceDrafts.length === 0 && <Empty>{words.length ? 'Inga behov matchar sökningen.' : 'Du har inga behov ännu.'}</Empty>}
      {groups.filter(([, list]) => list.length > 0).map(([label, list]) => (
        <section key={label} className="stack" aria-label={label}>
          <h2 className="h2">{label}</h2>
          <div className="grid">
            {list.map(({ n, a }) => (
              <Link key={n.id} to={n.status === 'utkast' ? `/guide/${n.id}` : `/behov/${n.id}`} className="card card-tight card-link" style={n.status === 'utkast' ? { borderStyle: 'dashed' } : undefined}>
                <p className="eyebrow">{a.kind === 'mottagare' ? 'En fråga till dig' : a.kind === 'mottagning' ? 'Väntar på besked från mottagningen' : situation(n)}</p>
                <p style={{ fontWeight: 600, marginTop: 6 }}>{a.kind === 'mottagare' ? a.handovers[0].question : n.title}</p>
                <p className="small muted" style={{ marginTop: 6 }}>{n.status === 'utkast' ? (n.authorId === me.id ? 'Bara du ser det här' : `Delat med dig av ${person(n.authorId)?.name}`) : n.unit}</p>
              </Link>
            ))}
          </div>
        </section>
      ))}
      {deviceDrafts.length > 0 && (
        <section className="stack" aria-label="Utkast på den här enheten">
          <h2 className="h2">Utkast på den här enheten</h2>
          <div className="grid">{deviceDrafts.map((n) => <Link key={n.id} to={`/guide/${n.id}`} className="card card-tight card-link" style={{ borderStyle: 'dashed' }}><p style={{ fontWeight: 600 }}>{n.title || 'Nytt behov'}</p><p className="small muted">Öppna för att flytta det till ditt konto</p></Link>)}</div>
        </section>
      )}
    </div>
  );
}
