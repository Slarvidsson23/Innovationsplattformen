import { NavLink } from 'react-router-dom';
import { useStore } from '../store/StoreContext';

/** Undermeny för Lära: ett namn per sak, samma på alla sidor. */
export function LearnNav() {
  const { me } = useStore();
  if (!me) return null;
  return (
    <nav className="subnav" aria-label="Lära">
      <NavLink to="/larande">Mitt lärande</NavLink>
      <NavLink to="/fall">Fall</NavLink>
      <NavLink to="/stod" className={({ isActive }) => (isActive || location.hash.includes('/metod') ? 'active' : '')}>Stöd och metoder</NavLink>
      <NavLink to="/kollegor">Hitta en kollega</NavLink>
    </nav>
  );
}

/** Undermeny för stödteamet: det egna arbetet och sammanställningarna. */
export function CoordinationNav() {
  const { me } = useStore();
  if (!me?.isCoordinator) return null;
  return (
    <nav className="subnav" aria-label="Samordning">
      <NavLink to="/samordning">Inflöde och uppdrag</NavLink>
      <NavLink to="/oversikt" className={() => (location.hash.includes('/oversikt') ? 'active' : '')}>Översikt</NavLink>
    </nav>
  );
}
