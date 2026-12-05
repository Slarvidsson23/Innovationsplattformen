import { beskedDue } from '../domain/actions';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useStore } from '../store/StoreContext';
import { EASY, QUESTIONS, adviseNextStep, suggestTitle, looksLikePersonalId } from '../domain/guide';
import type { Answer, Need } from '../domain/types';
import { formatDate, formatDateTime, uid } from '../domain/util';
import { Icon } from '../components/ui';
import { ShareActions } from '../components/share';
import { AiAdvice, AiButton } from '../components/ai';
import { DictateButton } from '../components/dictation';
import { draftText as aiDraftText } from '../domain/aiService';
import { AI_NOTE, similarTo, solutionLanguage, suggestTheme } from '../domain/ai';
import { accessTo } from '../domain/access';
import { Tag } from '../components/kit';
import { ALL_ORGS_FOR_FORM } from '../content/organisation';
import { isCase } from './Cases';

const THEME_OPTIONS = ['Tillgänglighet', 'Frigöra tid', 'Patientsäkerhet', 'Arbetsmiljö', 'Delaktighet', 'Hållbarhet', 'Övrigt'];

/** AI-förslag: tema, förvaltning, lösningsspråk och liknande behov. Tydligt märkta, och personen avgör. */
function AiSuggestions({ draft, setDraft }: { draft: Need; setDraft: (f: (d: Need) => Need) => void }) {
  const { db, me } = useStore();
  const themes = suggestTheme(draft);
  const solution = solutionLanguage(Object.values(draft.answers).map((a) => a.text).join(' ') + ' ' + draft.title);
  const similar = similarTo(db, draft, (n) => isCase(n) || (!!me && accessTo(n, me.id).kind !== 'ingen'));
  const unit = draft.unit || me?.unit || '';
  return (
    <section className="ai-card" aria-labelledby="ai-h">
      <span id="ai-h" className="ai-badge"><Icon name="ai" size={16} /> Förslag från verktyget</span>
      <div className="row" style={{ gap: 18, alignItems: 'flex-start' }}>
        <div className="field" style={{ flex: '1 1 220px' }}>
          <span className="small" style={{ fontWeight: 600 }}>Tema</span>
          <div className="row" style={{ gap: 6 }}>
            {THEME_OPTIONS.map((t) => <Tag key={t} value={t} onClick={() => setDraft((d) => ({ ...d, theme: d.theme === t ? '' : t }))} pressed={draft.theme === t}
              label={<>{t}{themes[0]?.theme === t && !draft.theme ? ' · föreslås' : ''}{draft.theme === t ? ' ✓' : ''}</>} />)}
          </div>
          {themes[0] && <span className="xs muted">Föreslås för att du skrev <i>{themes[0].why.slice(0, 3).join(', ')}</i>.</span>}
        </div>
        <div className="field" style={{ flex: '1 1 220px' }}>
          <label htmlFor="g-forv" className="small">Förvaltning</label>
          <select id="g-forv" className="input" value={unit} onChange={(e) => setDraft((d) => ({ ...d, unit: e.target.value }))}>
            <option value="">Välj förvaltning</option>
            {ALL_ORGS_FOR_FORM.filter((o) => o.id !== 'politik').map((o) => <option key={o.id} value={o.name}>{o.name}</option>)}
          </select>
          {me && !draft.unit && <span className="xs muted">Förvald från din profil.</span>}
        </div>
      </div>
      {solution && <p className="small card card-tight card-wait"><b>Beskrivet som en lösning?</b> Du skrev <i>”{solution}”</i>. Stödet hjälper mest om du beskriver problemet: vad som händer idag och för vem. Lösningen kan komma efter ett första test.</p>}
      {similar.length > 0 && (
        <div className="stack" style={{ gap: 6 }}>
          <span className="small" style={{ fontWeight: 600 }}>Liknande behov och fall</span>
          {similar.map(({ n, shared }) => <Link key={n.id} to={isCase(n) ? `/fall/${n.id}` : `/behov/${n.id}`} className="small">{n.title} <span className="xs muted">· {n.unit} · gemensamt: {shared.slice(0, 3).join(', ')}</span></Link>)}
        </div>
      )}
      <div className="stack" style={{ gap: 6 }}>
        <span className="small" style={{ fontWeight: 600 }}>Granska utkastet</span>
        <AiButton label="Föreslå rubrik, stödform och första steg" task="utkast" input={aiDraftText(draft.answers)} onResult={(r) => {
          const title = r.match(/Rubrik:\s*(.+)/)?.[1]?.trim(); const theme = r.match(/Tema:\s*([^\n.]+)/)?.[1]?.trim();
          setDraft((d) => ({ ...d, title: title || d.title, theme: theme && THEME_OPTIONS.includes(theme) ? theme : d.theme }));
        }} />
        <span className="xs muted">Rubrik och tema förs in i utkastet om du väljer Använd. Stödformen bestäms av mottagningen.</span>
      </div>
      <p className="xs muted"><Icon name="shield" size={12} /> {AI_NOTE} <Link to="/om#ai">Om AI i verktyget</Link></p>
    </section>
  );
}

function newDraft(authorId: string): Need {
  return {
    id: uid('behov'), title: '', status: 'utkast', authorId, unit: '', theme: '', createdAt: new Date().toISOString(),
    answers: {}, formulations: [], participants: [], sharedWith: [], commitments: [], handovers: [], decisions: [], milestones: [],
  };
}

export default function Guide() {
  const { id } = useParams();
  const store = useStore();
  const { me, saveDraft, submitNeed, shareDraft, db } = store;
  const nav = useNavigate();
  const [params] = useSearchParams();
  const existing = id ? store.need(id) : undefined;
  // Utan adress till ett visst utkast fortsätter guiden där personen slutade, om hen inte bett om ett nytt.
  const resumed = !id && params.get('ny') !== '1'
    ? (me ? db.needs.filter((n) => n.status === 'utkast' && n.authorId === me.id) : store.deviceDrafts).slice().sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))[0]
    : undefined;
  // Från framsynen: ett scenario kan bli ett behov. Guiden börjar med scenariots grupper och följd.
  const fromScenario = !existing && !resumed ? (db.scenarios ?? []).find((s) => s.id === params.get('scenario')) : undefined;
  const [draft, setDraft] = useState<Need>(() => existing ?? resumed ?? (fromScenario
    ? { ...newDraft(me?.id ?? 'enhet'), origin: { scenarioId: fromScenario.id }, answers: { vem: { text: fromScenario.affected, unknown: false }, idag: { text: fromScenario.consequence, unknown: false } } }
    : newDraft(me?.id ?? 'enhet')));
  const [step, setStep] = useState(() => {
    const d = existing ?? resumed;
    if (!d) return 0;
    const i = QUESTIONS.findIndex((q) => !d.answers[q.id]?.text.trim() && !d.answers[q.id]?.unknown);
    return existing || i < 0 ? QUESTIONS.length : i;
  });
  const [showResumed, setShowResumed] = useState(!!resumed);
  const [submitted, setSubmitted] = useState<Need | null>(null);
  const [shareWith, setShareWith] = useState('');
  const first = useRef(true);

  // Spara automatiskt – på enheten om man inte är inloggad, i kontot om man är det.
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (submitted) return;
    const hasText = Object.values(draft.answers).some((a) => a.text.trim() || a.unknown);
    if (hasText) saveDraft({ ...draft, title: draft.title || suggestTitle(draft.answers) });
  }, [draft]); // eslint-disable-line react-hooks/exhaustive-deps

  const q = QUESTIONS[Math.min(step, QUESTIONS.length - 1)];
  const answer: Answer = draft.answers[q.id] ?? { text: '', unknown: false };
  const setAnswer = (qid: string, a: Answer) => setDraft((d) => ({ ...d, answers: { ...d.answers, [qid]: a } }));
  const advice = useMemo(() => adviseNextStep(draft.answers), [draft.answers]);
  const title = draft.title || suggestTitle(draft.answers);
  const savedWhere = me ? 'Sparat i ditt konto. Du har ännu inte skickat det till någon.' : 'Sparat på den här enheten. Ingen annan ser det.';
  const colleagues = db.people.filter((p) => p.id !== me?.id);
  const draftText = [title, '', ...QUESTIONS.map((x) => `${x.short}: ${draft.answers[x.id]?.unknown ? 'Det vet vi inte ännu' : draft.answers[x.id]?.text || '–'}`), '', `${advice.title}: ${advice.text}`].join('\n');

  if (submitted) {
    return (
      <div className="page page-narrow stack-lg">
        <span className="icon-box" style={{ background: 'var(--good-tint)', width: 56, height: 56, borderRadius: '50%' }}><Icon name="check" color="var(--good)" size={28} /></span>
        <h1 className="h1">Skickat till mottagningen</h1>
        <dl className="card stack" style={{ margin: 0 }}>
          <div><dt className="xs muted">Behov</dt><dd style={{ margin: 0, fontWeight: 600 }}>{submitted.title}</dd></div>
          <div><dt className="xs muted">Skickat</dt><dd style={{ margin: 0 }}>{formatDateTime(submitted.submittedAt)}</dd></div>
          <div><dt className="xs muted">Tas emot av</dt><dd style={{ margin: 0 }}>Mottagningen på Region Uppsala Innovation</dd></div>
          {submitted.registry && <div><dt className="xs muted">Diarienummer</dt><dd style={{ margin: 0, fontWeight: 600 }} className="tabular">{submitted.registry.dnr}</dd></div>}
          <div><dt className="xs muted">Besked senast</dt><dd style={{ margin: 0, fontWeight: 600 }}>{formatDate(beskedDue(submitted), true)}</dd></div>
        </dl>
        <p>Du får ett besked med en namngiven mottagare. Tills dess äger du behovet och kan ändra det.</p>
        <p className="small muted">Ett inskickat behov kan bli en allmän handling hos regionen. Det betyder att någon kan begära att få läsa det. Därför ska det inte innehålla patient- eller personuppgifter.</p>
        <div className="row"><Link className="btn btn-primary" to={`/behov/${submitted.id}`}>Öppna behovet</Link><Link className="btn" to="/idag">Till Idag</Link></div>
      </div>
    );
  }

  if (step < QUESTIONS.length) {
    return (
      <div className="page page-narrow stack-lg">
        <div className="row between">
          <button className="btn btn-small" onClick={() => (step === 0 ? nav(-1) : setStep(step - 1))}>← Tillbaka</button>
          <span className="xs muted" role="status">{Object.keys(draft.answers).length ? (me ? 'Sparas i ditt konto' : 'Sparas på den här enheten') : 'Inget sparat än'}</span>
        </div>
        {showResumed && (
          <div className="card card-tight card-tint row between" role="status">
            <span className="small">Du fortsätter där du slutade, med ”{draft.title || suggestTitle(draft.answers)}”.</span>
            <span className="row" style={{ gap: 6 }}><button className="btn btn-small btn-ghost" onClick={() => setShowResumed(false)}>Okej</button><button className="btn btn-small" onClick={() => { nav('/guide?ny=1'); window.location.reload(); }}>Börja ett nytt behov</button></span>
          </div>
        )}
        <div className="dots" aria-hidden="true">{QUESTIONS.map((x, i) => <span key={x.id} className={i <= step ? 'on' : ''} />)}</div>
        <div className="stack">
          <p className="small" style={{ fontWeight: 600, color: 'var(--action)' }}>Fråga {step + 1} av {QUESTIONS.length}</p>
          <h1 className="h1" style={{ fontSize: 28 }}>{store.prefs.language === 'lattlast' ? EASY[q.id].question : q.question}</h1>
          <p className="muted">{store.prefs.language === 'lattlast' ? EASY[q.id].help : q.help}</p>
        </div>
        <div className="field">
          <label htmlFor={`svar-${q.id}`}>Ditt svar, med egna ord</label>
          <textarea id={`svar-${q.id}`} rows={5} placeholder={q.placeholder} value={answer.unknown ? '' : answer.text}
            onChange={(e) => setAnswer(q.id, { text: e.target.value, unknown: false })} aria-describedby={looksLikePersonalId(answer.text) ? `pnr-${q.id}` : undefined} />
          {looksLikePersonalId(answer.text) && <p id={`pnr-${q.id}`} className="small card card-tight card-wait" role="alert"><strong>Det ser ut som ett personnummer.</strong> Ta bort det innan du går vidare. Beskriv situationen utan att någon kan pekas ut.</p>}
        </div>
        <div className="row" style={{ gap: 10, alignItems: 'flex-start' }}>
          <DictateButton onText={(t) => setAnswer(q.id, { text: `${answer.unknown ? '' : answer.text}${answer.text && !answer.unknown ? ' ' : ''}${t}`, unknown: false })} />
          <AiAdvice key={q.id} label="Hjälp mig göra svaret tydligare" task="guidesvar" input={answer.unknown ? '' : `Fråga: ${q.question}\nSvar: ${answer.text}`} />
        </div>
        <button className={`checkbox ${answer.unknown ? 'checked' : ''}`} style={{ alignSelf: 'flex-start' }} aria-pressed={answer.unknown}
          onClick={() => { setAnswer(q.id, { text: '', unknown: !answer.unknown }); if (!answer.unknown) setStep(step + 1); }}>
          Det vet vi inte ännu
        </button>
        <p className="xs muted">Skriv inte patient- eller personuppgifter.</p>
        <button className="btn btn-primary btn-block" onClick={() => setStep(step + 1)}>{step === QUESTIONS.length - 1 ? 'Visa mitt utkast' : 'Nästa fråga'}</button>
      </div>
    );
  }

  return (
    <div className="page page-narrow stack-lg">
        {showResumed && (
          <div className="card card-tight card-tint row between" role="status">
            <span className="small">Du fortsätter där du slutade, med ”{draft.title || suggestTitle(draft.answers)}”.</span>
            <span className="row" style={{ gap: 6 }}><button className="btn btn-small btn-ghost" onClick={() => setShowResumed(false)}>Okej</button><button className="btn btn-small" onClick={() => { nav('/guide?ny=1'); window.location.reload(); }}>Börja ett nytt behov</button></span>
          </div>
        )}
      <div>
        <h1 className="h1" style={{ fontSize: 28 }}>Det här är ditt utkast. Du har ännu inte skickat det till någon.</h1>
        <p className="small muted" style={{ marginTop: 6 }}>{savedWhere}</p>
      </div>

      <article className="card stack" aria-label="Utkast">
        <div className="field">
          <label htmlFor="titel">Rubrik</label>
          <input id="titel" type="text" value={title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
        </div>
        {QUESTIONS.map((x) => {
          const a = draft.answers[x.id] ?? { text: '', unknown: false };
          return (
            <div className="field" key={x.id}>
              <label htmlFor={`u-${x.id}`}>{x.short}</label>
              {a.unknown ? (
                <div className="row"><span className="chip chip-dashed">Det vet vi inte ännu</span><button className="btn btn-ghost btn-small" onClick={() => setAnswer(x.id, { text: '', unknown: false })}>Skriv ett svar</button></div>
              ) : (
                <>
                  <textarea id={`u-${x.id}`} rows={2} value={a.text} placeholder="Inte besvarat" onChange={(e) => setAnswer(x.id, { text: e.target.value, unknown: false })} />
                  {looksLikePersonalId(a.text) && <p className="small card card-tight card-wait" role="alert"><strong>Det ser ut som ett personnummer.</strong> Ta bort det innan du skickar.</p>}
                </>
              )}
            </div>
          );
        })}
      </article>

      <AiSuggestions draft={draft} setDraft={setDraft} />

      <section className="card card-tint" aria-labelledby="rad">
        <p id="rad" className="eyebrow" style={{ color: 'var(--action-ink)' }}>{advice.title}</p>
        <p style={{ marginTop: 6, fontSize: 16 }}>{advice.text}</p>
        <details style={{ marginTop: 8 }}><summary className="small" style={{ cursor: 'pointer', color: 'var(--action)' }}>Varför föreslås det?</summary><p className="small" style={{ marginTop: 6 }}>{advice.why}</p></details>
      </section>

      <section className="stack" aria-label="Vad vill du göra nu">
        {me ? (
          <>
            {Object.values(draft.answers).some((a) => looksLikePersonalId(a.text)) && <p className="small card card-tight card-wait" role="alert">Utkastet ser ut att innehålla ett personnummer. Ta bort det innan du skickar. Ett inskickat behov kan bli en allmän handling.</p>}
            <button className="btn btn-primary btn-block" disabled={Object.values(draft.answers).some((a) => looksLikePersonalId(a.text))} onClick={() => {
              const s = submitNeed({ ...draft, title });
              if (s) setSubmitted(s);
            }}>Be om besked från stödet</button>
          </>
        ) : (
          <div className="card card-tight card-wait">
            <p className="small"><strong>Vill du ha besked från stödet?</strong> Logga in uppe till höger. Ditt utkast flyttas då till ditt konto.</p>
          </div>
        )}
        <div className="row">
          <ShareActions title={title || 'Utkast till behov'} text={draftText} filename={`Utkast ${title || 'behov'}.txt`.replace(/[^A-Za-zÅÄÖåäö0-9 ._-]/g, '')} onMessage={(m, k) => store.toast(m, k)} />
          {me && (
            <span className="row">
              <label htmlFor="dela" className="sr-only">Dela med</label>
              <select id="dela" className="input" style={{ width: 220, padding: '10px 12px' }} value={shareWith} onChange={(e) => setShareWith(e.target.value)}>
                <option value="">Dela med en kollega …</option>
                {colleagues.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <button className="btn" disabled={!shareWith} onClick={() => { saveDraft({ ...draft, title }); setTimeout(() => shareDraft(draft.id, shareWith), 0); }}>Dela</button>
            </span>
          )}
        </div>
        <button className="btn btn-ghost" style={{ alignSelf: 'flex-start' }} onClick={() => setStep(0)}>Gå igenom frågorna igen</button>
      </section>
    </div>
  );
}
