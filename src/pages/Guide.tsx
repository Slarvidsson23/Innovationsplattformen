import { beskedDue } from '../domain/actions';
import { convertEmail, parseAiConversion, type QuestionId } from '../domain/emailIntake';
import { aiAvailable, askAI } from '../domain/aiService';
import { LoginHint } from '../components/hint';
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
              label={<>{t}{themes[0]?.theme === t && !draft.theme ? (themes[0].sure ? ' · föreslås' : ' · kanske') : ''}{draft.theme === t ? ' ✓' : ''}</>} />)}
          </div>
          {!draft.theme && themes[0] && (themes[0].sure
            ? <span className="xs muted">Föreslås för att du skrev <i>{themes[0].why.slice(0, 3).join(', ')}</i>. Välj ett tema för att bekräfta.</span>
            : <span className="xs muted"><b>Osäkert förslag.</b> Bygger bara på {themes[0].why.length === 1 ? 'ordet' : 'orden'} <i>{themes[0].why.join(', ')}</i>{themes[1] ? `, och ${themes[1].theme.toLowerCase()} ligger nära` : ''}. Välj det tema som passar, eller Övrigt.</span>)}
          {!draft.theme && !themes[0] && <span className="xs muted">Inget tema går att föreslå utifrån texten. Välj det som passar, eller Övrigt.</span>}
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

const STEP_KEY = 'innovationsplattformen.guidesteg';
function readStep(id: string): number | undefined {
  try { const v = JSON.parse(localStorage.getItem(STEP_KEY) ?? '{}')[id]; return typeof v === 'number' ? v : undefined; } catch { return undefined; }
}
function writeStep(id: string, step: number) {
  try { const all = JSON.parse(localStorage.getItem(STEP_KEY) ?? '{}'); all[id] = step; localStorage.setItem(STEP_KEY, JSON.stringify(all)); } catch { /* inget */ }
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
  const existing = id ? (store.need(id) ?? store.deviceDrafts.find((d) => d.id === id)) : undefined;
  // Utan adress till ett visst utkast fortsätter guiden där personen slutade, om hen inte bett om ett nytt.
  const resumed = !id && params.get('ny') !== '1'
    ? (me ? db.needs.filter((n) => n.status === 'utkast' && n.authorId === me.id) : store.deviceDrafts).slice().sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))[0]
    : undefined;
  // Från framsynen: ett scenario kan bli ett behov. Guiden börjar med scenariots grupper och följd.
  const fromScenario = !existing && !resumed ? (db.scenarios ?? []).find((s) => s.id === params.get('scenario')) : undefined;
  const [draft, setDraft] = useState<Need>(() => existing ?? resumed ?? (fromScenario
    ? { ...newDraft(me?.id ?? 'enhet'), origin: { scenarioId: fromScenario.id }, answers: { vem: { text: fromScenario.affected, unknown: false }, idag: { text: fromScenario.consequence, unknown: false } } }
    : newDraft(me?.id ?? 'enhet')));
  const [step, setStep0] = useState(() => {
    const d = existing ?? resumed;
    if (!d) return 0;
    // Där personen var senast, om det finns sparat. Annars första obesvarade frågan, eller utkastet om allt är besvarat.
    const saved = readStep(d.id);
    if (saved !== undefined) return Math.min(saved, QUESTIONS.length);
    const i = QUESTIONS.findIndex((q) => !d.answers[q.id]?.text.trim() && !d.answers[q.id]?.unknown);
    return i < 0 ? QUESTIONS.length : i;
  });
  const setStep = (n: number) => { setStep0(n); writeStep(draft.id, n); window.scrollTo(0, 0); };
  const [confirming, setConfirming] = useState(false);
  // Skriv fritt: allt på en gång, som sedan fördelas på frågorna med samma tolkning som för mejl.
  const [free, setFree] = useState<string | null>(null);
  const [fromFree, setFromFree] = useState(false);
  const distribute = async () => {
    if (!free?.trim()) return;
    let c = convertEmail('', free);
    if ((await aiAvailable()) === 'server') { const r = await askAI('epost', `Ämne: \n${free}`); if (r.source === 'server') c = parseAiConversion(r.text, c); }
    setDraft((d) => ({ ...d, title: d.title || c.title, answers: Object.fromEntries(QUESTIONS.map((q) => [q.id, d.answers[q.id]?.text.trim() || d.answers[q.id]?.unknown ? d.answers[q.id] : c.answers[q.id as QuestionId] ?? { text: '', unknown: true }])) }));
    setFree(null); setFromFree(true); setStep(QUESTIONS.length);
  };
  const [showResumed, setShowResumed] = useState(!!resumed || (!!existing && existing.status === 'utkast' && readStep(existing.id) !== undefined));
  const [submitted, setSubmitted] = useState<Need | null>(null);
  const [shareWith, setShareWith] = useState('');
  const first = useRef(true);

  // Spara automatiskt – på enheten om man inte är inloggad, i kontot om man är det.
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (submitted) return;
    const hasText = Object.values(draft.answers).some((a) => a.text.trim() || a.unknown);
    if (hasText) {
      saveDraft({ ...draft, title: draft.title || suggestTitle(draft.answers) });
      writeStep(draft.id, step);
      // Adressen pekar på utkastet, så att en omladdning öppnar samma utkast på samma ställe.
      if (!id && !window.location.hash.includes(draft.id)) window.history.replaceState(window.history.state, '', `#/guide/${draft.id}`);
    }
  }, [draft]); // eslint-disable-line react-hooks/exhaustive-deps

  const q = QUESTIONS[Math.min(step, QUESTIONS.length - 1)];
  const answer: Answer = draft.answers[q.id] ?? { text: '', unknown: false };
  const setAnswer = (qid: string, a: Answer) => setDraft((d) => ({ ...d, answers: { ...d.answers, [qid]: a } }));
  const advice = useMemo(() => adviseNextStep(draft.answers), [draft.answers]);
  const title = draft.title || suggestTitle(draft.answers);
  const demo = store.mode !== 'server';
  const savedWhere = demo ? 'Sparat i den här webbläsaren. Det är en demonstration, inget skickas till regionen.' : me ? 'Sparat i ditt konto. Du har ännu inte skickat det till någon.' : 'Sparat på den här enheten. Ingen annan ser det.';
  const colleagues = db.people.filter((p) => p.id !== me?.id);
  const draftText = [title, '', ...QUESTIONS.map((x) => `${x.short}: ${draft.answers[x.id]?.unknown ? 'Det vet vi inte ännu' : draft.answers[x.id]?.text || '–'}`), '', `${advice.title}: ${advice.text}`].join('\n');

  if (submitted) {
    return (
      <div className="page page-narrow stack-lg">
        <span className="icon-box" style={{ background: 'var(--good-tint)', width: 56, height: 56, borderRadius: '50%' }}><Icon name="check" color="var(--good)" size={28} /></span>
        <h1 className="h1">{demo ? 'Simulerat inskick' : 'Skickat till mottagningen'}</h1>
        {demo && <p className="card card-tight card-wait small" role="status"><b>Det här är en demonstration. Ingenting har skickats till regionen.</b> Diarienumret och datumet är simulerade. Vill du ha hjälp med ett verkligt behov? Kontakta <a href="https://regionuppsala.se/det-har-gor-vi/regional-utveckling/innovation/" target="_blank" rel="noreferrer">Region Uppsala Innovation på regionuppsala.se</a>.</p>}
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
          <span className="xs muted" role="status">{Object.keys(draft.answers).length ? (demo ? 'Sparas i den här webbläsaren' : me ? 'Sparas i ditt konto' : 'Sparas på den här enheten') : 'Inget sparat än'}</span>
        </div>
        {showResumed && (
          <div className="card card-tight card-tint row between" role="status">
            <span className="small">Du fortsätter där du slutade, med ”{draft.title || suggestTitle(draft.answers)}”.</span>
            <span className="row" style={{ gap: 6 }}><button className="btn btn-small btn-ghost" onClick={() => setShowResumed(false)}>Okej</button><button className="btn btn-small" onClick={() => { nav('/guide?ny=1'); window.location.reload(); }}>Börja ett nytt behov</button></span>
          </div>
        )}
        {free !== null ? (
          <section className="stack" aria-labelledby="fritt-h">
            <h1 id="fritt-h" className="h1" style={{ fontSize: 28 }}>Skriv med egna ord</h1>
            <p className="muted">Berätta som du skulle berätta för en kollega: vem som har problemet, vad som händer, vad ni har sett och prövat, och vad du vill ha hjälp med. Vi fördelar texten på frågorna, sedan kontrollerar du.</p>
            <div className="field"><label htmlFor="fritt">Din beskrivning</label><textarea id="fritt" rows={9} value={free} onChange={(e) => setFree(e.target.value)} /></div>
            {looksLikePersonalId(free) && <p className="small card card-tight card-wait" role="alert"><strong>Det ser ut som ett personnummer.</strong> Ta bort det innan du går vidare.</p>}
            <div className="row"><button className="btn btn-primary" disabled={free.trim().length < 20 || looksLikePersonalId(free)} onClick={() => void distribute()}>Fördela på frågorna</button><button className="btn" onClick={() => setFree(null)}>En fråga i taget i stället</button></div>
          </section>
        ) : <>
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
        {step === 0 && !Object.values(draft.answers).some((a) => a.text.trim()) && <p className="small" style={{ textAlign: 'center' }}>Hellre berätta allt på en gång? <button className="btn btn-small btn-ghost" onClick={() => setFree('')}>Skriv fritt</button></p>}
        </>}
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
      {fromFree && <p className="card card-tight card-tint small" role="status"><b>Vi har fördelat din text på frågorna.</b> Läs igenom och ändra det som hamnat fel. Det som inte stod i texten är markerat ”Det vet vi inte ännu”.</p>}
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
            {!confirming ? (
              <button className="btn btn-primary btn-block" disabled={Object.values(draft.answers).some((a) => looksLikePersonalId(a.text))} onClick={() => { setConfirming(true); window.setTimeout(() => document.getElementById('kontroll')?.focus(), 50); }}>Be om besked från stödet</button>
            ) : (
              <SubmitCheck draft={draft} title={title} onCancel={() => setConfirming(false)} onTheme={(t) => setDraft((d) => ({ ...d, theme: t }))}
                onSend={() => { const s = submitNeed({ ...draft, title }); if (s) setSubmitted(s); }} />
            )}
          </>
        ) : (
          <div className="card card-tight card-wait">
            <p className="small"><strong>Vill du ha besked från stödet?</strong> <LoginHint />. Ditt utkast flyttas då till ditt konto.</p>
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

/** Sista kontrollen före inskick: vem som får behovet, vad som skickas och vad som händer sedan. */
function SubmitCheck({ draft, title, onCancel, onSend, onTheme }: { draft: Need; title: string; onCancel: () => void; onSend: () => void; onTheme: (t: string) => void }) {
  const { db, me } = useStore();
  const coords = db.people.filter((p) => p.isCoordinator && p.supportActorId === 'innovation').slice(0, 4);
  const due = formatDate(beskedDue({ ...draft, submittedAt: new Date().toISOString() }), true);
  const unknown = QUESTIONS.filter((q) => draft.answers[q.id]?.unknown).length;
  const empty = QUESTIONS.filter((q) => !draft.answers[q.id]?.unknown && !draft.answers[q.id]?.text.trim()).length;
  const guess = suggestTheme(draft)[0];
  return (
    <section id="kontroll" tabIndex={-1} className="card card-accent stack" aria-labelledby="kontroll-h">
      <h2 id="kontroll-h" className="h2">Kontrollera innan du skickar</h2>
      <dl className="check-list">
        <div><dt>Det skickas till</dt><dd>Mottagningen på Region Uppsala Innovation{coords.length ? `: ${coords.map((p) => p.name).join(', ')}` : ''}. En av dem håller i ditt besked.</dd></div>
        <div><dt>Rubrik</dt><dd>{title || 'Ingen rubrik ännu'}</dd></div>
        <div><dt>Förvaltning</dt><dd>{draft.unit || me?.unit || 'Inte vald'}</dd></div>
        <div><dt>Tema</dt><dd>{draft.theme ? draft.theme : (
          <span className="stack" style={{ gap: 6 }}>
            <span className="small">Inget tema valt.{guess ? ` Verktyget gissar ${guess.theme.toLowerCase()}${guess.sure ? '' : ', men är osäkert'}.` : ''} Välj det som passar:</span>
            <span className="row" style={{ gap: 6 }}>{THEME_OPTIONS.map((t) => <button key={t} className="btn btn-small" onClick={() => onTheme(t)}>{t}</button>)}</span>
          </span>
        )}</dd></div>
        <div><dt>Innehåll</dt><dd>{QUESTIONS.length - unknown - empty} av {QUESTIONS.length} frågor besvarade{unknown ? `, ${unknown} med ”det vet vi inte ännu”` : ''}{empty ? `, ${empty} tomma` : ''}. Det går bra, mottagningen hjälper er med det som är öppet.</dd></div>
        <div><dt>Sedan</dt><dd>Du får ett besked senast <b>{due}</b> med en namngiven mottagare och vem som äger nästa steg. Tills dess äger du behovet och kan ändra det. Behovet diarieförs och kan bli en allmän handling, så det får inte innehålla patient- eller personuppgifter.</dd></div>
      </dl>
      <div className="row">
        <button className="btn btn-primary" disabled={!draft.theme} onClick={onSend}>Skicka till mottagningen</button>
        <button className="btn" onClick={onCancel}>Jag vill ändra något först</button>
      </div>
      {!draft.theme && <p className="xs muted">Välj ett tema för att skicka. Välj Övrigt om inget passar.</p>}
    </section>
  );
}
