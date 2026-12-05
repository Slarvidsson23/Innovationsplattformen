import { LearnNav } from '../components/SubNav';
import { LoginHint } from '../components/hint';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useStore } from '../store/StoreContext';
import { colleagues, matches, visibleExperience } from '../domain/colleagues';
import { DEFAULT_PREFS } from '../store/seed';
import { Avatar, Empty } from '../components/ui';
import { formatDate } from '../domain/util';

export function LearnTabs({ current }: { current: 'fall' | 'kollegor' }) {
  const { me } = useStore();
  if (me) return null; // Inloggad: undermenyn Lära visar samma val.
  return (
    <div className="tabs" role="tablist" aria-label="Fall och kollegor">
      <Link role="tab" aria-selected={current === 'fall'} to="/fall" className="tab-link">Fall</Link>
      <Link role="tab" aria-selected={current === 'kollegor'} to="/kollegor" className="tab-link">Hitta en kollega</Link>
    </div>
  );
}

export default function Colleagues() {
  const { db, me, person, prefs, askColleague, answerColleague } = useStore();
  const [params] = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const [asking, setAsking] = useState<{ to: string; about: string; text: string } | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  if (!me) {
    return (
      <div className="page page-narrow stack-lg">
        <LearnNav />
        <LearnTabs current="kollegor" />
        <h1 className="h1">Hitta en kollega</h1>
        <p className="lead">Hitta någon som redan har prövat något liknande, och fråga hur det gick. <LoginHint /> för att söka.</p>
      </div>
    );
  }
  const prefsOf = (id: string) => ({ ...DEFAULT_PREFS, ...db.preferences[id] });
  const list = colleagues(db, me.id, prefsOf).filter((c) => matches(c, q));
  const toMe = (db.colleagueQuestions ?? []).filter((x) => x.toId === me.id);
  const fromMe = (db.colleagueQuestions ?? []).filter((x) => x.fromId === me.id);
  const highlight = params.get('fraga');

  return (
    <div className="page stack-lg">
      <LearnNav />
      <LearnTabs current="kollegor" />
      <div>
        <h1 className="h1">Hitta en kollega</h1>
        <p className="lead" style={{ marginTop: 6 }}>Personer som har gjort något du står inför. Erfarenheten bygger på vad de faktiskt gjort i behoven, aldrig på omdömen.</p>
      </div>

      {(toMe.length > 0 || fromMe.length > 0) && (
        <div className="grid">
          {toMe.length > 0 && (
            <section className="card stack" aria-labelledby="till-mig">
              <h2 id="till-mig" className="h2" style={{ fontSize: 18 }}>Frågor till dig</h2>
              {toMe.map((x) => (
                <div key={x.id} className={`card card-tight stack ${highlight === x.id && !x.answer ? 'card-accent' : ''}`}>
                  <p className="xs muted">{person(x.fromId)?.name} om {x.about} · {formatDate(x.at)}</p>
                  <p>{x.text}</p>
                  {x.answer ? <p className="small"><strong>Ditt svar:</strong> {x.answer}</p> : (
                    <>
                      <div className="field"><label htmlFor={`svar-${x.id}`}>Ditt svar</label><textarea id={`svar-${x.id}`} rows={2} value={answers[x.id] ?? ''} onChange={(e) => setAnswers({ ...answers, [x.id]: e.target.value })} /></div>
                      <button className="btn btn-primary btn-small" style={{ alignSelf: 'flex-start' }} onClick={() => answerColleague(x.id, answers[x.id] ?? '')}>Skicka svaret</button>
                    </>
                  )}
                </div>
              ))}
            </section>
          )}
          {fromMe.length > 0 && (
            <section className="card stack" aria-labelledby="fran-mig">
              <h2 id="fran-mig" className="h2" style={{ fontSize: 18 }}>Dina frågor</h2>
              {fromMe.map((x) => (
                <div key={x.id} className="card card-tight stack" style={{ gap: 4 }}>
                  <p className="xs muted">Till {person(x.toId)?.name} om {x.about}</p>
                  <p className="small">{x.text}</p>
                  <p className="small">{x.answer ? <><strong>Svar:</strong> {x.answer}</> : <span className="muted">Inget svar ännu.</span>}</p>
                </div>
              ))}
            </section>
          )}
        </div>
      )}

      <div className="field" style={{ maxWidth: 560 }}>
        <label htmlFor="sok">Vad står du inför?</label>
        <input id="sok" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Till exempel: test, ombokning, införande, dataskydd" />
      </div>

      {list.length === 0 ? <Empty>Ingen träff. Pröva ett bredare ord, eller fråga stödsamordnaren.</Empty> : (
        <div className="grid">
          {list.map((c) => (
            <article key={c.person.id} className="card stack">
              <div className="row" style={{ gap: 10 }}><Avatar person={c.person} /><div><p style={{ fontWeight: 700 }}>{c.person.name}</p><p className="xs muted">{c.person.title}</p></div></div>
              <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
                {c.experiences.slice(0, 4).map((e, i) => { const v = visibleExperience(e, me, db); return <li key={i}>{v.link ? <Link to={v.link}>{v.text}</Link> : v.text}</li>; })}
              </ul>
              {asking?.to === c.person.id ? (
                <div className="stack">
                  <div className="field"><label htmlFor={`fr-${c.person.id}`}>Din fråga till {c.person.name.split(' ')[0]}</label><textarea id={`fr-${c.person.id}`} rows={3} value={asking.text} onChange={(e) => setAsking({ ...asking, text: e.target.value })} placeholder="Skriv vad du står inför och vad du vill veta, så kan kollegan svara direkt." /></div>
                  <div className="row"><button className="btn btn-primary btn-small" onClick={() => { askColleague(c.person.id, asking.about, asking.text); if (asking.text.trim().length >= 10) setAsking(null); }}>Skicka frågan</button><button className="btn btn-ghost btn-small" onClick={() => setAsking(null)}>Avbryt</button></div>
                </div>
              ) : <button className="btn btn-small" style={{ alignSelf: 'flex-start' }} onClick={() => setAsking({ to: c.person.id, about: c.experiences[0]?.published ? c.experiences[0].needTitle.toLowerCase() : c.themes[0]?.toLowerCase() ?? 'ditt arbete', text: '' })}>Fråga {c.person.name.split(' ')[0]}</button>}
            </article>
          ))}
        </div>
      )}
      <p className="xs muted">{prefs.findable ? 'Du syns själv här för andra, med det du gjort i behoven.' : 'Du syns inte här för andra.'} <Link to="/profil">Ändra i din profil</Link>.</p>
    </div>
  );
}
