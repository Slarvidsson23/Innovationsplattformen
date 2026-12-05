// Inkorgen: det som behöver svar från dig först, sedan notiserna. Filtrera och läsmarkera.
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../store/StoreContext';
import { inbox, type InboxItem } from '../domain/planning';
import { formatDateTime } from '../domain/util';
import { Icon, type IconName } from '../components/ui';
import { TodayNav } from '../components/SubNav';

const KIND: Record<InboxItem['kind'], { label: string; icon: IconName }> = {
  fraga: { label: 'Fråga till dig', icon: 'link' }, kollega: { label: 'Kollegafråga', icon: 'users' }, forslag: { label: 'Föreslaget åtagande', icon: 'check' },
  besked: { label: 'Besked att ta emot', icon: 'flag' }, notis: { label: 'Notis', icon: 'bell' },
};

export default function InboxPage() {
  const { db, me, markRead } = useStore();
  const [filter, setFilter] = useState<'alla' | 'svar' | 'olasta'>('alla');
  const [q, setQ] = useState('');
  const all = useMemo(() => (me ? inbox(db, me.id) : []), [db, me]);
  if (!me) return <div className="page page-narrow"><h1 className="h1">Inkorg</h1><p className="lead">Logga in för att se din inkorg.</p></div>;
  const shown = all.filter((x) => (filter === 'svar' ? x.kind !== 'notis' : filter === 'olasta' ? x.unread : true) && (!q || `${x.title} ${x.detail}`.toLowerCase().includes(q.toLowerCase())));
  const needsAnswer = all.filter((x) => x.kind !== 'notis').length;
  const unread = all.filter((x) => x.kind === 'notis' && x.unread);
  return (
    <div className="page stack-lg">
      <TodayNav />
      <div className="row between" style={{ alignItems: 'flex-end' }}>
        <div><p className="eyebrow"><Icon name="inbox" size={16} /> Inkorg</p><h1 className="h1" style={{ marginTop: 4 }}>Allt som har kommit till dig</h1>
          <p className="lead" style={{ marginTop: 4 }}>{needsAnswer ? `${needsAnswer} behöver svar från dig.` : 'Inget väntar på svar från dig.'} {unread.length ? `${unread.length} olästa notiser.` : ''}</p></div>
        {unread.length > 0 && <button className="btn" onClick={() => markRead()}>Markera alla notiser som lästa</button>}
      </div>
      <div className="row">
        <div className="seg2" role="group" aria-label="Visa">
          <button type="button" aria-pressed={filter === 'alla'} onClick={() => setFilter('alla')}>Allt ({all.length})</button>
          <button type="button" aria-pressed={filter === 'svar'} onClick={() => setFilter('svar')}>Behöver svar ({needsAnswer})</button>
          <button type="button" aria-pressed={filter === 'olasta'} onClick={() => setFilter('olasta')}>Olästa</button>
        </div>
        <div className="field" style={{ flex: '1 1 240px' }}><label htmlFor="ink-sok" className="sr-only">Sök i inkorgen</label><input id="ink-sok" type="search" placeholder="Sök i inkorgen" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      </div>
      {shown.length === 0 ? <p className="muted">Inget här.</p> : (
        <ul className="inbox">
          {shown.slice(0, 150).map((x) => (
            <li key={x.id} className={`inbox-item ${x.unread ? 'unread' : ''} ${x.kind !== 'notis' ? 'act' : ''}`}>
              <span className="inbox-icon" aria-hidden="true"><Icon name={KIND[x.kind].icon} size={18} /></span>
              <Link to={x.href} className="inbox-main" onClick={() => x.eventId && x.unread && markRead([x.eventId])}>
                <span className="xs muted">{KIND[x.kind].label} · {formatDateTime(x.at)}{x.unread ? ' · ny' : ''}</span>
                <span className="small" style={{ fontWeight: x.unread ? 700 : 400 }}>{x.title}</span>
                {x.kind !== 'notis' && <span className="xs">{x.detail}</span>}
              </Link>
              {x.eventId && x.unread && <button className="btn btn-small btn-ghost" onClick={() => markRead([x.eventId!])} aria-label={`Markera som läst: ${x.title}`}>Läst</button>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
