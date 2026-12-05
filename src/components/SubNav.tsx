import { NavLink } from 'react-router-dom';
import { useStore } from '../store/StoreContext';
import { canSeeOverview } from '../domain/org';
import { canEditContent } from '../domain/content';
import { Icon } from './ui';

/** Undermeny för Lära: ett namn per sak, samma på alla sidor. */
export function LearnNav() {
  const { me } = useStore();
  if (!me) return null;
  return (
    <nav className="subnav" aria-label="Lära">
      <NavLink to="/larande"><Icon name="compass" size={16} />Mitt lärande</NavLink>
      <NavLink to="/kurser"><Icon name="star" size={16} />Kurser</NavLink>
      <NavLink to="/verktyg"><Icon name="grid" size={16} />Verktyg</NavLink>
      <NavLink to="/medaljer"><Icon name="medal" size={16} />Medaljer</NavLink>
      <NavLink to="/fall"><Icon name="map" size={16} />Fall</NavLink>
      <NavLink to="/stod" className={({ isActive }) => (isActive || location.hash.includes('/metod') ? 'active' : '')}><Icon name="book" size={16} />Stöd och metoder</NavLink>
      <NavLink to="/stodformer"><Icon name="flag" size={16} />Stödformer och begrepp</NavLink>
      <NavLink to="/kollegor"><Icon name="users" size={16} />Hitta en kollega</NavLink>
      <NavLink to="/process"><Icon name="route" size={16} />Processen</NavLink>
      <NavLink to="/framsyn" className={() => (location.hash.includes('/framsyn') ? 'active' : '')}><Icon name="bulb" size={16} />Idékraft och framsyn</NavLink>
      {canEditContent(me) && <NavLink to="/redaktion" className={() => (location.hash.includes('/redaktion') ? 'active' : '')}><Icon name="pen" size={16} />Redaktion</NavLink>}
    </nav>
  );
}

/** Undermeny för stödteamet och ledningen: det egna arbetet och sammanställningarna. */
export function CoordinationNav() {
  const { me } = useStore();
  if (!canSeeOverview(me)) return null;
  return (
    <nav className="subnav" aria-label={me?.isCoordinator ? 'Samordning' : 'Översikt'}>
      {me?.isCoordinator && <NavLink to="/samordning"><Icon name="inbox" size={16} />Inflöde och uppdrag</NavLink>}
      <NavLink to="/oversikt" className={() => (location.hash.includes('/oversikt') ? 'active' : '')}><Icon name="chart" size={16} />Översikt</NavLink>
      <NavLink to="/matt"><Icon name="target" size={16} />Mål och mått</NavLink>
      <NavLink to="/framsyn" className={() => (location.hash.includes('/framsyn') ? 'active' : '')}><Icon name="bulb" size={16} />Framsyn</NavLink>
      <NavLink to="/diarium"><Icon name="save" size={16} />Diarium</NavLink>
      <NavLink to="/styrdokument"><Icon name="doc" size={16} />Styrdokument</NavLink>
      {me?.isAdmin && <NavLink to="/admin"><Icon name="shield" size={16} />Administration</NavLink>}
    </nav>
  );
}

/** Undermeny för Idag: inkorg, kalender och tidslinje. */
export function TodayNav() {
  const { me, db } = useStore();
  if (!me) return null;
  const unread = db.events.filter((e) => e.notify.includes(me.id) && !e.read.includes(me.id)).length;
  return (
    <nav className="subnav" aria-label="Idag">
      <NavLink to="/idag" end><Icon name="home" size={16} />Idag</NavLink>
      <NavLink to="/inkorg"><Icon name="inbox" size={16} />Inkorg{unread > 0 && <span className="badge" aria-label={`${unread} olästa`}>{unread}</span>}</NavLink>
      <NavLink to="/kalender"><Icon name="clock" size={16} />Kalender</NavLink>
      <NavLink to="/tidslinje"><Icon name="board" size={16} />Tidslinje</NavLink>
    </nav>
  );
}
