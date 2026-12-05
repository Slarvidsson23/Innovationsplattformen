// Korta kurser: lektioner om 3–6 minuter, en fråga eller något att göra, och ett kursintyg.
import { BackButton } from '../components/navigation';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useStore } from '../store/StoreContext';
import { COURSES, courseById, type Course } from '../content/courses';
import { methodById } from '../content/methods';
import { Icon } from '../components/ui';
import { PageHeader } from '../components/kit';
import { LearnNav } from '../components/SubNav';
import { ShareActions } from '../components/share';
import { longDate } from '../domain/util';

export default function CoursesPage() {
  const { id, lesson } = useParams();
  const c = id ? courseById(id) : undefined;
  if (c) return <CourseView key={c.id} c={c} lessonId={lesson} />;
  return <CourseList />;
}

function useProgress() {
  const { prefs, setPrefs, me } = useStore();
  const all = prefs.courses ?? {};
  const mark = (courseId: string, lessonId: string, total: number) => {
    if (!me) return;
    const cur = all[courseId] ?? { done: [] };
    const done = [...new Set([...cur.done, lessonId])];
    setPrefs({ courses: { ...all, [courseId]: { done, completedAt: cur.completedAt ?? (done.length >= total ? new Date().toISOString() : undefined) } } });
  };
  return { all, mark };
}

function CourseList() {
  const { me } = useStore();
  const { all } = useProgress();
  return (
    <div className="page stack-lg">
      <LearnNav />
      <PageHeader eyebrow="Lära" icon="medal" title="Korta kurser" lead="Lär dig arbetssättet i korta lektioner, när det passar dig. Varje lektion tar några minuter och slutar med en fråga eller något att göra i ditt eget arbete." />
      {!me && <p className="card card-tight card-tint small">Logga in för att spara hur långt du har kommit och få kursintyg.</p>}
      <div className="grid grid-wide">
        {COURSES.map((c) => {
          const p = all[c.id]; const done = p?.done.length ?? 0;
          return (
            <Link key={c.id} to={`/kurser/${c.id}`} className="card card-link stack course-card">
              <span className="row between"><span className="eyebrow">{c.level} · {c.minutes} minuter</span>{p?.completedAt && <span className="chip chip-good"><Icon name="check" size={12} /> Klar</span>}</span>
              <b style={{ fontSize: '1.15rem' }}>{c.title}</b>
              <span className="small">{c.short}</span>
              <span className="xs muted">För: {c.for}</span>
              <span className="course-bar" aria-label={`${done} av ${c.lessons.length} lektioner klara`}><span style={{ width: `${(done / c.lessons.length) * 100}%` }} /></span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

function CourseView({ c, lessonId }: { c: Course; lessonId?: string }) {
  const { me, toast } = useStore();
  const nav = useNavigate();
  const { all, mark } = useProgress();
  const p = all[c.id];
  const idx = lessonId ? c.lessons.findIndex((l) => l.id === lessonId) : -1;
  const [answer, setAnswer] = useState<number | null>(null);
  const [reflection, setReflection] = useState('');

  if (idx < 0) {
    const next = c.lessons.find((l) => !p?.done.includes(l.id)) ?? c.lessons[0];
    return (
      <div className="page page-narrow stack-lg">
        <LearnNav />
        <BackButton fallback="/kurser" />
        <PageHeader eyebrow={`Kurs · ${c.minutes} minuter`} icon="medal" title={c.title} lead={c.short}
          primary={<Link className="btn btn-primary" to={`/kurser/${c.id}/${next.id}`}>{p?.done.length ? 'Fortsätt' : 'Börja kursen'} <Icon name="arrow" size={16} /></Link>} />
        <ol className="lesson-list">
          {c.lessons.map((l, i) => (
            <li key={l.id}><Link to={`/kurser/${c.id}/${l.id}`} className={`lesson-item ${p?.done.includes(l.id) ? 'done' : ''}`}>
              <span className="ms-n" aria-hidden="true">{p?.done.includes(l.id) ? '✓' : i + 1}</span>
              <span><b>{l.title}</b><br /><span className="xs muted">{l.minutes} minuter{p?.done.includes(l.id) ? ' · klar' : ''}</span></span>
            </Link></li>
          ))}
        </ol>
        {c.methods.length > 0 && <p className="small">Metodkort i kursen: {c.methods.map((m, i) => <span key={m}>{i ? ', ' : ''}<Link to={`/metod/${m}`}>{methodById(m)?.action}</Link></span>)}</p>}
        {p?.completedAt && me && (
          <section className="card stack certificate" aria-labelledby="intyg">
            <p className="eyebrow">Kursintyg</p>
            <h2 id="intyg" className="h2">{me.name} har gått kursen {c.title}</h2>
            <p className="small">Region Uppsala, Innovationsplattformen. Klar {longDate(p.completedAt)}. {c.lessons.length} lektioner, cirka {c.minutes} minuter.</p>
            <ShareActions title={`Kursintyg: ${c.title}`} text={`${me.name} har gått kursen ${c.title} på Innovationsplattformen, Region Uppsala, ${longDate(p.completedAt)}.\nLektioner: ${c.lessons.map((l) => l.title).join(', ')}.`} filename={`Kursintyg ${c.title}.txt`} onMessage={(t, k) => toast(t, k)} compact />
          </section>
        )}
      </div>
    );
  }

  const l = c.lessons[idx];
  const last = idx === c.lessons.length - 1;
  const finish = () => {
    mark(c.id, l.id, c.lessons.length);
    if (last) { toast(me ? `Kursen ${c.title} är klar. Kursintyget finns på kurssidan.` : 'Kursen är klar. Logga in för att spara den.'); nav(`/kurser/${c.id}`); }
    else { setAnswer(null); setReflection(''); nav(`/kurser/${c.id}/${c.lessons[idx + 1].id}`); }
  };
  return (
    <div className="page page-narrow stack-lg">
      <LearnNav />
      <BackButton fallback={`/kurser/${c.id}`} />
      <div className="dots" aria-hidden="true">{c.lessons.map((x, i) => <span key={x.id} className={i <= idx ? 'on' : ''} />)}</div>
      <div><p className="eyebrow">Lektion {idx + 1} av {c.lessons.length} · {l.minutes} minuter</p><h1 className="h1" style={{ marginTop: 6 }}>{l.title}</h1></div>
      <article className="stack lesson-text">{l.text.map((t, i) => <p key={i}>{t}</p>)}</article>
      <section className="card card-tint stack"><p className="eyebrow" style={{ color: 'var(--action-ink)' }}>Att komma ihåg</p><ul style={{ margin: 0, paddingLeft: 20 }}>{l.keyPoints.map((k) => <li key={k}>{k}</li>)}</ul></section>
      {l.quiz && (
        <section className="card stack" aria-labelledby={`q-${l.id}`}>
          <h2 id={`q-${l.id}`} className="h2" style={{ fontSize: 19 }}>{l.quiz.q}</h2>
          <div className="stack" role="radiogroup" aria-label={l.quiz.q}>
            {l.quiz.options.map((o, i) => <button key={o} role="radio" aria-checked={answer === i} className={`quiz-opt ${answer !== null ? (i === l.quiz!.correct ? 'right' : answer === i ? 'wrong' : '') : ''}`} onClick={() => setAnswer(i)}>{o}</button>)}
          </div>
          {answer !== null && <p className="small" role="status"><b>{answer === l.quiz.correct ? 'Rätt.' : 'Inte riktigt.'}</b> {l.quiz.explain}</p>}
        </section>
      )}
      {l.reflect && (
        <section className="card stack"><div className="field"><label htmlFor="reflektion">{l.reflect}</label><textarea id="reflektion" rows={3} value={reflection} onChange={(e) => setReflection(e.target.value)} /><span className="hint">Bara för dig. Svaret sparas inte.</span></div></section>
      )}
      {l.doIt && <Link to={l.doIt.to} className="card card-link row" style={{ gap: 12 }}><Icon name="arrow" size={20} color="var(--action)" /><span><b>{l.doIt.label}</b><br /><span className="small muted">{l.doIt.text}</span></span></Link>}
      <div className="row between">
        {idx > 0 ? <Link className="btn" to={`/kurser/${c.id}/${c.lessons[idx - 1].id}`}>← Föregående</Link> : <span />}
        <button className="btn btn-primary" disabled={!!l.quiz && answer === null} onClick={finish}>{last ? 'Klar med kursen' : 'Klar, nästa lektion'} <Icon name="arrow" size={16} /></button>
      </div>
      {l.quiz && answer === null && <p className="xs muted" style={{ textAlign: 'right' }}>Svara på frågan för att gå vidare.</p>}
    </div>
  );
}
