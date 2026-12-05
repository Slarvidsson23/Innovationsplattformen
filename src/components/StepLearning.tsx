// Ett lärsteg vid uppgiften: en kort lektion, ett verktyg och ett metodkort för det steg behovet står i.
import { Link } from 'react-router-dom';
import { useStore } from '../store/StoreContext';
import { LEARN_BY_STEP, processStepOf, step as stepOf } from '../content/process';
import type { Need } from '../domain/types';
import { Icon } from './ui';

export function StepLearning({ need, compact }: { need: Need; compact?: boolean }) {
  const { prefs } = useStore();
  const s = processStepOf(need);
  const l = LEARN_BY_STEP[s];
  if (!l) return null;
  const done = !!prefs.courses?.[l.lesson[0]]?.done?.includes(l.lesson[1]);
  if (compact) return <Link to={`/kurser/${l.lesson[0]}/${l.lesson[1]}`} className="xs step-learn-link"><Icon name="book" size={14} /> {done ? 'Repetera' : 'Lär dig steget'}: {l.lessonTitle}</Link>;
  return (
    <section className="card card-tight stack step-learn" aria-labelledby="lar-steg">
      <p id="lar-steg" className="eyebrow"><Icon name="book" size={14} /> Lär dig steget · {stepOf(s).label}</p>
      <p className="small">{l.why}</p>
      <div className="row" style={{ gap: 8 }}>
        <Link className="btn btn-small" to={`/kurser/${l.lesson[0]}/${l.lesson[1]}`}>{done ? '✓ ' : ''}Lektion: {l.lessonTitle}</Link>
        {l.tool && <Link className="btn btn-small" to={`/verktyg/${l.tool}`}>Verktyg: {l.toolName}</Link>}
        <Link className="btn btn-small btn-ghost" to={`/metod/${l.method}`}>Metodkort: {l.methodName}</Link>
      </div>
    </section>
  );
}
