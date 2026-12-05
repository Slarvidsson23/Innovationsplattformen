import { LearnNav } from '../components/SubNav';
import { LoginHint } from '../components/hint';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../store/StoreContext';
import { answerExercise, INTERVALS, learningPaths, nextStep, pickExercise } from '../domain/learning';
import { lensFor } from '../domain/adapt';
import { actionHref, allActions, type Action } from '../domain/actions';
import { badgesOf } from '../domain/engagement';
import { METHODS, methodById } from '../content/methods';
import { formatDate } from '../domain/util';
import { Icon } from '../components/ui';

export default function Learning() {
  const { db, me, prefs } = useStore();
  if (!me) return <div className="page page-narrow"><h1 className="h1">Mitt lärande</h1><p className="lead"><LoginHint /> för att se din lärresa.</p></div>;
  const paths = learningPaths(db, me.id, prefs);
  const lens0 = lensFor(db, me.id, prefs);
  const next = nextStep(paths, lens0);
  const work = allActions(db, me.id)[0];
  const lessons = db.needs.filter((n) => n.assignment?.nextTimeAnswer).sort((a, b) => Number(prefs.interests.includes(b.theme)) - Number(prefs.interests.includes(a.theme)));
  const lens = lensFor(db, me.id, prefs);
  const forMe = METHODS.filter((m) => m.for.includes(lens));

  return (
    <div className="page stack-lg">
      <LearnNav />
      <div>
        <h1 className="h1">Mitt lärande</h1>
        <p className="lead" style={{ marginTop: 6 }}>Det du lär dig i arbetet, synligt för dig. Inga poäng, inga nivåer och inga topplistor.</p>
      </div>
      <div className="split">
        <div className="main stack-lg">
          {work ? (
            <section className="card card-dark stack" aria-labelledby="nasta">
              <p className="eyebrow">Ditt nästa steg i arbetet · {work.kind}</p>
              <h2 id="nasta" className="h2" style={{ fontSize: 22, color: '#fff' }}>{work.title}</h2>
              <p className="small" style={{ color: '#D5DEE8' }}>{work.needTitle}. {TOPIC_PATH[work.topic ?? ''] ? `Det bygger erfarenhet i ”${TOPIC_PATH[work.topic ?? '']}”.` : 'Lärresan nedan visar vad du har gjort hittills.'}</p>
              <Link to={actionHref(work)} className="btn" style={{ alignSelf: 'flex-start' }}>Gör det nu</Link>
            </section>
          ) : next && (
            <section className="card card-dark stack" aria-labelledby="nasta">
              <p className="eyebrow">Nästa steg i din lärresa · {next.path.title}</p>
              <h2 id="nasta" className="h2" style={{ fontSize: 22, color: '#fff' }}>{next.step.text}</h2>
              <p className="small" style={{ color: '#D5DEE8' }}>{next.step.how}</p>
              {next.step.link && <Link to={next.step.link} className="btn" style={{ alignSelf: 'flex-start' }}>Gör det nu</Link>}
            </section>
          )}
          <section className="stack" aria-labelledby="resa">
            <h2 id="resa" className="h2">Din lärresa</h2>
            <div className="grid">
              {paths.map((p) => {
                const done = p.steps.filter((s) => s.done).length;
                return (
                  <article key={p.id} className="card card-tight stack">
                    <div className="row between"><h3 className="h2" style={{ fontSize: 17 }}>{p.title}</h3><span className="xs muted">{done} av {p.steps.length}</span></div>
                    <div className="dots" aria-hidden="true">{p.steps.map((s) => <span key={s.id} className={s.done ? 'on' : ''} />)}</div>
                    <ul className="steps">
                      {p.steps.map((s) => (
                        <li key={s.id} className={s.done ? 'done' : ''}>
                          <span className="step-mark" aria-hidden="true">{s.done ? <Icon name="check" size={14} color="#fff" /> : ''}</span>
                          <span>{s.text}<span className="sr-only">{s.done ? ' (gjort)' : ' (inte gjort ännu)'}</span></span>
                        </li>
                      ))}
                    </ul>
                    <p className="xs muted">{p.why}</p>
                  </article>
                );
              })}
            </div>
            {!prefs.gamification && <p className="xs muted">Du har stängt av spelinslag i din profil. Lärresan visas ändå här, men inte i andra vyer.</p>}
          </section>

          {prefs.gamification && (() => {
            const badges = badgesOf(db, me);
            return (
              <section className="stack" aria-labelledby="marken">
                <h2 id="marken" className="h2">Dina lärandemärken</h2>
                <p className="small muted">Kopplade till verkligt arbete. Synliga för dig, och kan ligga till grund för en nominering till Idékraftspriset.</p>
                {badges.length === 0 ? <p className="small muted">Inga ännu. Det första kommer när du till exempel leder ett test eller gör en återblick.</p> : (
                  <div className="row">{badges.map((b) => <Link key={b.id} to={b.published ? `/fall/${b.needId}` : `/behov/${b.needId}`} className="badge-card"><Icon name="flag" size={18} /><span><b>{b.label}</b><span className="xs muted">{b.from}</span></span></Link>)}</div>
                )}
              </section>
            );
          })()}

          <section className="stack" aria-labelledby="lardomar">
            <h2 id="lardomar" className="h2">Lärdomar från avslutade behov</h2>
            <p className="small muted">Svaret på ”vad gör ni annorlunda nästa gång?”, delat när stödet avslutades.</p>
            {lessons.map((n) => (
              <blockquote key={n.id} className="card card-tight lesson">
                <p style={{ fontSize: 17 }}>”{n.assignment!.nextTimeAnswer}”</p>
                <footer className="xs muted" style={{ marginTop: 8 }}>{n.title} · {n.unit} · <Link to={`/fall/${n.id}`}>Läs hela fallet</Link></footer>
              </blockquote>
            ))}
          </section>
        </div>
        <aside className="side stack">
          <Exercise />
          <section className="card card-tight stack" aria-labelledby="metoder">
            <h2 id="metoder" className="h2" style={{ fontSize: 17 }}>Metoder för din roll</h2>
            {forMe.map((m) => <Link key={m.id} to={`/metod/${m.id}`} className="row" style={{ gap: 8 }}><Icon name="book" size={18} />{m.action}</Link>)}
            <Link to="/stod" className="small">Alla metoder</Link>
          </section>
        </aside>
      </div>
    </div>
  );
}

const TOPIC_PATH: Record<string, string> = { test: 'Pröva i liten skala', aterblick: 'Lära tillsammans', beslut: 'Lära tillsammans', intervju: 'Förstå problemet', infor: 'Pröva i liten skala', overlamning: 'Hålla ihop arbetet' };
const TOPIC_METHODS: Record<NonNullable<Action['topic']>, string[]> = { test: ['test', 'styrdiagram', 'premortem'], aterblick: ['beslutsanteckning'], beslut: ['beslutsanteckning', 'trygghet'], intervju: ['intervju'], infor: ['oversikt', 'nytta'], overlamning: ['omdaplan'] };

/** Dagens övning: en fråga, med repetition efter 1, 3, 7, 14 och 30 dagar. Väljs efter roll och det arbete personen har framför sig. */
export function Exercise({ compact, topic }: { compact?: boolean; topic?: Action['topic'] }) {
  const { prefs, setPrefs, me, db } = useStore();
  const [picked] = useState(() => {
    if (!me) return undefined;
    const lens = lensFor(db, me.id, prefs);
    const forRole = METHODS.filter((m) => m.for.includes(lens)).map((m) => m.id);
    const fromWork = topic ? TOPIC_METHODS[topic].filter((id) => forRole.includes(id) || lens === 'ledare' || lens === 'chef') : [];
    return pickExercise(fromWork, prefs) ?? pickExercise(forRole, prefs);
  });
  const [chosen, setChosen] = useState<number | null>(null);
  const [tries, setTries] = useState(0);
  const [own, setOwn] = useState('');
  const m = picked ? methodById(picked) : undefined;
  if (!me) return null;
  if (!prefs.exercises) return compact ? null : <section className="card card-tight stack"><p className="eyebrow">Dagens övning</p><p className="small">Övningarna är avstängda. Du kan slå på dem i <Link to="/profil">din profil</Link>.</p></section>;
  if (!m) {
    const upcoming = Object.entries(prefs.practice).sort((a, b) => a[1].due.localeCompare(b[1].due))[0];
    return (
      <section className="card card-tight card-good stack">
        <p className="eyebrow">Dagens övning</p>
        <p style={{ fontWeight: 600 }}>Klart för idag.</p>
        {upcoming && <p className="small">Nästa repetition {formatDate(upcoming[1].due, true)}.</p>}
      </section>
    );
  }
  const answered = chosen !== null;
  const right = chosen === m.quiz.correct;
  const box = prefs.practice[m.id]?.box ?? 0;
  return (
    <section className="card card-tight stack" aria-labelledby="ovning" style={{ borderColor: '#C8DAF1' }}>
      <p className="eyebrow" style={{ color: 'var(--action)' }}>Frivillig övning · en minut</p>
      <h2 id="ovning" style={{ fontSize: 16, fontWeight: 700 }}>{m.quiz.q}</h2>
      <div className="stack" style={{ gap: 8 }}>
        {m.quiz.options.map((o, i) => (
          <button key={i} className={`btn quiz-opt ${answered && i === m.quiz.correct ? 'quiz-right' : ''} ${answered && i === chosen && !right ? 'quiz-wrong' : ''}`} disabled={answered}
            onClick={() => { setChosen(i); if (tries === 0) setPrefs({ practice: answerExercise(prefs, m.id, i === m.quiz.correct) }); }}>
            {o}
          </button>
        ))}
      </div>
      {answered && (
        <div className="stack" style={{ gap: 6 }} aria-live="polite">
          <p className="small" style={{ fontWeight: 600 }}>{right ? 'Rätt.' : 'Inte riktigt.'}</p>
          <p className="small">{m.quiz.explain}</p>
          <p className="xs muted">{tries > 0 ? 'Bara första svaret räknas för repetitionen.' : right ? `Frågan kommer tillbaka om ${INTERVALS[Math.min(box + 1, INTERVALS.length - 1)]} dagar.` : 'Frågan kommer tillbaka i morgon.'} <Link to={`/metod/${m.id}`}>Metodkortet</Link></p>
          {!right && <button className="btn btn-small" style={{ alignSelf: 'flex-start' }} onClick={() => { setChosen(null); setTries(tries + 1); }}>Försök igen</button>}
        </div>
      )}
      {answered && right && PRACTICE[m.id] && (
        <div className="stack" style={{ gap: 6, borderTop: '1px solid var(--line)', paddingTop: 10 }}>
          <label htmlFor="egen-ovning" className="small" style={{ fontWeight: 600 }}>{PRACTICE[m.id].prompt}</label>
          <textarea id="egen-ovning" rows={2} value={own} onChange={(e) => setOwn(e.target.value)} placeholder={PRACTICE[m.id].placeholder} />
          {own.trim().length > 8 && <ul className="small" style={{ margin: 0, paddingLeft: 18 }} aria-live="polite">{PRACTICE[m.id].check(own).map((x) => <li key={x}>{x}</li>)}</ul>}
          <p className="xs muted">Det du skriver sparas inte. Använd det i nästa samtal.</p>
        </div>
      )}
      {!compact && <details className="xs muted"><summary>Varför övningar?</summary><p style={{ marginTop: 6 }}>Att plocka fram kunskap ur minnet befäster den bättre än att läsa om (Roediger och Karpicke 2006). Repetition med ökande mellanrum gör att den sitter längre (Cepeda m.fl. 2006).</p></details>}
    </section>
  );
}

/** Öva själv efter frågan: skriv något du kan använda direkt, och få en enkel återkoppling. */
const interviewCheck = (t: string): string[] => {
  const x = t.trim().toLowerCase();
  const out: string[] = [];
  if (/^(tycker|tror|skulle|är|vill|kan|har|finns|brukar)\b/.test(x)) out.push('Frågan kan besvaras med ja eller nej. Börja med vad, hur eller berätta, så får du en händelse i stället.');
  if (/\b(senast|senaste gången|förra gången|berätta om)\b/.test(x)) out.push('Bra: frågan pekar på en konkret händelse. Det ger svar om vad som faktiskt hände.');
  else out.push('Pröva att fråga om senaste gången det hände. Då berättar personen vad som hände i stället för vad hen brukar tycka.');
  if (/\b(app|system|lösning|bättre om)\b/.test(x)) out.push('Frågan leder mot en lösning. Fråga om problemet först.');
  if (x.split(/\s+/).length > 25) out.push('Frågan är lång. En kort fråga är lättare att svara på.');
  return out;
};
const PRACTICE: Record<string, { prompt: string; placeholder: string; check: (t: string) => string[] }> = {
  intervju: { prompt: 'Skriv en egen intervjufråga till nästa samtal', placeholder: 'Till exempel: Berätta om senaste gången du …', check: interviewCheck },
  observation: { prompt: 'Skriv en fråga du vill ställa efter att du har observerat', placeholder: 'Till exempel: Vad hände precis innan du …', check: interviewCheck },
  anvandarresa: { prompt: 'Skriv en fråga om ett steg i resan', placeholder: 'Till exempel: Hur gjorde du förra gången när …', check: interviewCheck },
};
