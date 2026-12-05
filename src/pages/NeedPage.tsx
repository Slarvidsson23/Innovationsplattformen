import { useState, type ReactNode } from 'react';
import { BackButton } from '../components/navigation';
import { demoEmailOf, handoverEmail } from '../domain/emailIntake';
import { StepLearning } from '../components/StepLearning';
import { statusLine } from '../domain/statusLine';
import { REOPEN_LABEL, canClose, feedbackDue, isNeedOwner } from '../domain/followup';
import type { ReopenReason } from '../domain/types';
import { LoginHint } from '../components/hint';
import { Link, useParams } from 'react-router-dom';
import { useStore } from '../store/StoreContext';
import { answerSuggestion, pendingSuggestions, preferredView, rememberChoice } from '../domain/adapt';
import { needText, similarNeeds, visibleInOverview, wordFor } from '../domain/insights';
import { NeedJourney } from '../components/viz';
import { actionsFor, beskedDue, commitmentDetail, type Anchor } from '../domain/actions';
import { ProcessMap, Tag } from '../components/kit';
import { processStepOf } from '../content/process';
import { needsBeskedAction } from '../domain/stage2';
import { Capabilities, Certificate, Implementation, RetroForm, RetroView, TestLoop } from './Stage2';
import { ResponsibilityMap } from './ResponsibilityMap';
import { RiskPanel, TeamProgress } from './Stage4';
import { AssessmentPanel, Exploration, PromiseBar } from './Promise';
import { HandoverContext, SummaryPanel, TestPrep } from './Explore';
import { prepProgress } from '../domain/exploration';
import { supportCatalog } from '../domain/content';
import { GlossaryLink, Term } from '../components/hint';
import { AiButton } from '../components/ai';
import { draftText } from '../domain/aiService';
import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { BeskedType, Handover, Need } from '../domain/types';
import { accessTo, coordinatorId, ownerId, roleOf } from '../domain/access';
import { allowedActions, isUnanswered } from '../domain/handover';
import { BESKED, beskedDef, whoContacts } from '../domain/besked';
import { blockersForClosure } from '../domain/closure';
import { situation } from '../domain/situation';
import { QUESTIONS } from '../domain/guide';
import { addDays, formatDate, formatDateTime, todayISO } from '../domain/util';
import { CommitmentChip, HandoverChip, Icon, PersonLine, TipCard, TipSlotProvider } from '../components/ui';

export default function NeedPage() {
  const { id = '' } = useParams();
  const { need, me } = useStore();
  const n = need(id);
  if (!n) return <div className="page"><h1 className="h1">Behovet finns inte</h1></div>;
  const access = accessTo(n, me?.id ?? null, { isReception: me?.isCoordinator });
  if (access.kind === 'ingen') {
    return (
      <div className="page page-narrow stack">
        <h1 className="h1">Du har inte tillgång till det här behovet</h1>
        <p className="lead">Behov syns bara för dem som deltar. Den som tagit emot en överlämning ser bara sin fråga.</p>
        {!me && <p><LoginHint /> för att se dina behov.</p>}
      </div>
    );
  }
  if (access.kind === 'mottagare') return <RecipientView need={n} handovers={access.handovers} />;
  if (n.status === 'utkast') {
    return (
      <div className="page page-narrow stack">
        <p className="eyebrow">Utkast · inte skickat</p>
        <h1 className="h1">{n.title}</h1>
        <Link className="btn btn-primary" to={`/guide/${n.id}`} style={{ alignSelf: 'flex-start' }}>Öppna utkastet</Link>
      </div>
    );
  }
  return <TipSlotProvider><FullView key={`${n.id}-${me?.id ?? ""}`} need={n} /></TipSlotProvider>;
}

/* ---------------- Mottagarens avgränsade vy ---------------- */

function RecipientView({ need: n, handovers }: { need: Need; handovers: Handover[] }) {
  const { me, person, mode } = useStore();
  const [params] = useSearchParams();
  const mal = params.get('mal');
  // Den fråga länken gällde visas först.
  const list = [...handovers].sort((a, b) => Number(`ov-${b.id}` === mal) - Number(`ov-${a.id}` === mal));
  useFocusTarget(mal);
  return (
    <div className="page page-narrow stack-lg">
      <BackButton fallback="/idag" />
      <div>
        <p className="eyebrow">Du ser bara det som gäller din fråga</p>
        <p className="small muted" style={{ marginTop: 4 }}>Behov: {n.title} · ägs av {person(ownerId(n))?.name}, {n.unit}</p>
      </div>
      {list.map((h) => <RecipientHandover key={h.id} need={n} h={h} meId={me!.id} />)}
      {mode !== 'server' && list.filter((h) => h.toId === me!.id && ['skickad', 'bekraftad'].includes(h.status)).map((h) => <EmailNotice key={`e-${h.id}`} need={n} h={h} />)}
    </div>
  );
}

/** Flyttar fokus till den uppgift länken gällde och markerar den en stund. */
function useFocusTarget(mal: string | null, deps: unknown[] = []) {
  useEffect(() => {
    if (!mal) return;
    const h = window.setTimeout(() => {
      const el = document.getElementById(mal);
      if (!el) return;
      if (el.tagName === 'DETAILS') (el as HTMLDetailsElement).open = true;
      el.closest('details')?.setAttribute('open', '');
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.add('is-target');
      if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
      el.focus({ preventScroll: true });
      window.setTimeout(() => el.classList.remove('is-target'), 4000);
    }, 160);
    return () => window.clearTimeout(h);
  }, [mal, ...deps]); // eslint-disable-line react-hooks/exhaustive-deps
}

function RecipientHandover({ need: n, h, meId, embedded = false }: { need: Need; h: Handover; meId: string; embedded?: boolean }) {
  const { handoverAction, person, db } = useStore();
  const [date, setDate] = useState(h.due);
  const [mode, setMode] = useState<'' | 'inte_nu' | 'inte_vi' | 'kollega'>('');
  const [text, setText] = useState('');
  const [later, setLater] = useState(addDays(todayISO(), 90));
  const [colleague, setColleague] = useState('');
  const actions = allowedActions(h, meId);
  const owner = person(ownerId(n));
  // Från aviseringen: ?gor=bekrafta, inte_nu eller svara öppnar rätt del direkt.
  const [params] = useSearchParams();
  const gor = params.get('mal') === `ov-${h.id}` ? params.get('gor') : null;
  useEffect(() => {
    if (!gor) return;
    if (gor === 'inte_nu' || gor === 'inte_vi') setMode(gor);
    window.setTimeout(() => document.getElementById(gor === 'svara' && h.status === 'bekraftad' ? `svar-${h.id}` : gor === 'inte_nu' ? 'later' : `d-${h.id}`)?.focus(), 400);
  }, [gor]); // eslint-disable-line react-hooks/exhaustive-deps
  const me = person(meId);
  const colleagues = db.people.filter((p) => p.supportActorId && p.supportActorId === me?.supportActorId && p.id !== meId);

  return (
    <article id={`ov-${h.id}`} tabIndex={-1} className="stack">
      <div className="card stack">
        <div className="row"><HandoverChip h={h} /><span className="small muted">Från {person(h.fromId)?.name} · svar önskas senast {formatDate(h.due, true)}</span></div>
        {embedded ? <h3 className="h2" style={{ fontSize: 22 }}>{h.question}</h3> : <h1 className="h1" style={{ fontSize: 26 }}>{h.question}</h1>}
        <div><p className="eyebrow">Önskat besked</p><p style={{ marginTop: 4 }}>{h.wantedAnswer}</p></div>
        {h.affects && <div><p className="eyebrow">Ditt besked påverkar</p><p style={{ marginTop: 4 }}>{h.affects}</p></div>}
        {h.basis && <div><p className="eyebrow">Underlag som redan finns</p><p style={{ marginTop: 4 }}>{h.basis}</p></div>}
        {!h.affects && <p className="xs muted">Avsändaren har inte skrivit vilket vägval beskedet ska påverka. Du kan fråga {person(h.fromId)?.name} innan du bekräftar, eller svara på det du kan.</p>}
        {h.toId !== meId && <p className="small muted">Du lämnade frågan till {person(h.toId)?.name}.</p>}
      </div>
      {h.context && <HandoverContext context={h.context} />}

      {actions.includes('bekrafta') && (
        <section className="card card-tint stack" aria-labelledby={`b-${h.id}`}>
          <h2 id={`b-${h.id}`} className="eyebrow" style={{ color: 'var(--action-ink)' }}>Om du bekräftar</h2>
          <p>Du tar ansvar för att <strong>svara på frågan</strong>, inte för att leverera en systemändring. {owner?.name} ser ditt namn och det datum du väljer.</p>
          <div className="field"><label htmlFor={`d-${h.id}`}>Jag svarar senast</label><input id={`d-${h.id}`} type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
          <button className="btn btn-primary btn-block" onClick={() => handoverAction(n.id, h.id, { type: 'bekrafta', answerBy: date })}>Jag tar ansvar för att svara</button>
          <div className="row">
            <button className="btn" aria-pressed={mode === 'inte_nu'} onClick={() => setMode('inte_nu')}>Inte nu</button>
            <button className="btn" aria-pressed={mode === 'inte_vi'} onClick={() => setMode('inte_vi')}>Inte vi</button>
            {colleagues.length > 0 && <button className="btn" aria-pressed={mode === 'kollega'} onClick={() => setMode('kollega')}>Lämna till en kollega</button>}
          </div>
          {mode === 'inte_nu' && (
            <div className="stack">
              <div className="field"><label htmlFor="later">Frågan kan prövas igen tidigast</label><input id="later" type="date" value={later} onChange={(e) => setLater(e.target.value)} /><span className="hint">Det här är ett besked om när frågan tidigast kan prövas igen, inte ett löfte.</span></div>
              <button className="btn btn-primary" onClick={() => handoverAction(n.id, h.id, { type: 'inte_nu', until: later })}>Lämna beskedet inte nu</button>
            </div>
          )}
          {mode === 'inte_vi' && (
            <div className="stack">
              <div className="field"><label htmlFor="forslag">Föreslå en annan väg</label><textarea id="forslag" rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="Vem eller vad kan hjälpa i stället?" /></div>
              <button className="btn btn-primary" onClick={() => handoverAction(n.id, h.id, { type: 'inte_vi', suggestion: text })}>Lämna beskedet inte vi</button>
            </div>
          )}
          {mode === 'kollega' && (
            <div className="stack">
              <div className="field"><label htmlFor="kollega">Kollega i din funktion</label>
                <select id="kollega" className="input" value={colleague} onChange={(e) => setColleague(e.target.value)}><option value="">Välj …</option>{colleagues.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
                <span className="hint">Kollegan behöver själv bekräfta. Tills dess står frågan kvar som väntande.</span></div>
              <button className="btn btn-primary" disabled={!colleague} onClick={() => handoverAction(n.id, h.id, { type: 'lamna_till_kollega', newRecipientId: colleague })}>Lämna frågan</button>
            </div>
          )}
        </section>
      )}

      {actions.includes('besvara') && (
        <section className="card card-accent stack">
          <h2 className="h2">Ditt besked</h2>
          <p className="small">Du har lovat att svara senast <strong>{formatDate(h.confirmedDue, true)}</strong>.</p>
          <div className="field"><label htmlFor={`svar-${h.id}`}>Besked</label><textarea id={`svar-${h.id}`} rows={4} value={text} onChange={(e) => setText(e.target.value)} /></div>
          <p className="small">Ditt besked går till <strong>{owner?.name}</strong>, ansvarig chef. {person(h.fromId)?.name} får också veta att du svarat.</p>
          <button className="btn btn-primary" onClick={() => handoverAction(n.id, h.id, { type: 'besvara', answer: text })}>Skicka beskedet till {owner?.name}</button>
        </section>
      )}

      {(h.status === 'inte_nu' || h.status === 'inte_vi') && <div className="card card-tight card-good"><p className="small">Ditt besked är lämnat. {person(h.fromId)?.name} lämnar det vidare till {owner?.name}. Du har inget öppet åtagande.</p></div>}
      {h.status === 'klar' && <div className="card card-tight card-good"><p className="small"><strong>Besvarad.</strong> {h.answer}</p></div>}

      {actions.includes('komplettera') && (
        <section className="card stack">
          <p className="small">Frågan är {h.status === 'klar' ? 'besvarad' : 'lämnad tillbaka'} och går inte att svara på igen. Har du ny information kan du skicka en komplettering till {owner?.name}.</p>
          <div className="field"><label htmlFor={`k-${h.id}`}>Komplettering</label><textarea id={`k-${h.id}`} rows={3} value={text} onChange={(e) => setText(e.target.value)} /></div>
          <button className="btn" onClick={() => { handoverAction(n.id, h.id, { type: 'komplettera', text }); setText(''); }}>Skicka komplettering till {owner?.name}</button>
          {h.supplements.map((s, i) => <p key={i} className="xs muted">Skickat {formatDateTime(s.at)}: {s.text}</p>)}
        </section>
      )}
    </article>
  );
}

/* ---------------- Deltagarnas vy ---------------- */

type Lens = 'nasta' | 'helheten' | 'testa' | 'larande';

const ANCHOR_ID: Record<Anchor, string> = { besked: 'besked-sek', val: 'val-sek', atagande: 'atagande', overlamningar: 'overlamningar', tester: 'tester', aterblick: 'larande-sek', uppdrag: 'uppdrag', mottagare: 'fragor-till-dig', inforande: 'inforande', efter: 'efter-stodet' };

function FullView({ need: n }: { need: Need }) {
  const { me, person, db, ackBesked, mode } = useStore();
  const role = roleOf(n, me?.id ?? null);
  const [params, setParams] = useSearchParams();
  // Förvald lins efter roll i behovet. Den som har behörighet kan alltid byta.
  const [lens, setLens] = useState<Lens>(params.get('till') ? 'helheten' : n.status === 'avslutad' ? (n.closedAt && Date.now() - Date.parse(n.closedAt) < 14 * 86400000 ? 'helheten' : 'larande') : role === 'samordnare' || role === 'helhetsagare' ? 'helheten' : 'nasta');
  const { prefs } = useStore();
  const detailed = prefs.detail === 'utforlig';
  const actions = me ? actionsFor(db, n, me.id) : [];
  const [retroFor, setRetroFor] = useState<string | undefined>(params.get('till') === 'aterblick' ? (actions.find((a) => a.anchor === 'aterblick')?.key.replace(/-a$/, '') ?? '') : undefined);
  const go = (a: Anchor, key?: string) => {
    if (a === 'aterblick') setRetroFor(key?.replace(/-a$/, '') ?? '');
    setLens(a === 'tester' || a === 'inforande' ? 'testa' : 'helheten');
    window.setTimeout(() => document.getElementById(ANCHOR_ID[a])?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  };
  const till = params.get('till');
  const [mal] = useState(params.get('mal'));
  useFocusTarget(mal, [lens]);
  useEffect(() => {
    const t = till as Anchor | null;
    if (t && ANCHOR_ID[t]) { go(t, actions.find((x) => x.anchor === t && (!mal || x.target === mal))?.key ?? actions.find((x) => x.anchor === t)?.key); params.delete('till'); setParams(params, { replace: true }); }
  }, [till]); // eslint-disable-line react-hooks/exhaustive-deps
  const waitingOn = n.handovers.filter((h) => ['skickad', 'bekraftad', 'inte_nu', 'inte_vi'].includes(h.status));
  const myQuestions = n.handovers.filter((h) => h.toId === me?.id && (h.status === 'skickad' || h.status === 'bekraftad'));
  const choiceNeeded = n.handovers.find((h) => h.status === 'tillbakalamnad' && !h.ownerChoice);
  const iAmOwner = ownerId(n) === me?.id;
  const iAmCoord = coordinatorId(n) === me?.id;
  const leads = role === 'helhetsagare' || role === 'lokal';
  // Testslingan har en egen flik, så att behovssidan blir kortare för den som leder ett test.
  const testTab = n.status === 'pagar' || n.status === 'besked' || (n.tests ?? []).length > 0 || (n.testPrep ?? []).length > 0 || !!n.implementation;
  const prep = prepProgress(n);
  const openTests = (n.tests ?? []).filter((t) => t.status !== 'beslutat').length;

  return (
    <div className="page stack-lg">
      <BackButton fallback="/behov" />
      <div>
        <div className="row"><Tag value={n.unit || 'Okänd verksamhet'} />{n.theme && <Tag value={n.theme} />}<span className="chip chip-action">{situation(n)}</span>{n.registry && <span className="xs muted tabular" title="Diarienummer">Dnr {n.registry.dnr}</span>}{n.assignment && n.assignment.closure !== 'avslutat' && <span className="xs muted">Coachning till {formatDate(n.assignment.endDate)}</span>}</div>
        <div className="row between" style={{ marginTop: 10, alignItems: 'flex-start' }}>
          <h1 className="h1" style={{ flex: '1 1 420px' }}>{n.title}</h1>
          <Link className="btn btn-small btn-ghost no-print" to={`/behov/${n.id}/utskrift/behovskort`}><Icon name="doc" size={16} /> Skriv ut eller PDF</Link>
        </div>
        {n.formulations.at(-1) && n.formulations.at(-1)!.text.trim() !== n.title.trim() && <p className="lead" style={{ marginTop: 6 }}>{n.formulations.at(-1)!.text}</p>}
        {(() => { const s = statusLine(db, n, me?.id); return <p className={`status-line ${s.you ? 'you' : ''}`} role="status"><Icon name={s.you ? 'bell' : 'clock'} size={18} /><span><b>Läget:</b> {s.text}</span></p>; })()}
        <div className="card card-tight" style={{ marginTop: 14 }}><ProcessMap compact current={processStepOf(n)} linkTo={(x) => `/process?steg=${x}`} label="Var behovet är i processen" /></div>
        <PromiseBar need={n} />
        <p className="xs muted" style={{ marginTop: 8 }}>Du ser behovet som {({ helhetsagare: 'ansvarig chef', lokal: 'arbetsledare', samordnare: 'samordnare', bidrag: 'medhjälpare' } as const)[role ?? 'bidrag'] ?? 'författare'}</p>
      </div>

      <div role="tablist" aria-label="Visa behovet" className="lens-tabs">
        {([['nasta', 'Nästa steg'], ['helheten', 'Allt i behovet'], ...(testTab ? [['testa', 'Utforska och testa']] : []), ['larande', 'Lärdomar']] as [Lens, string][]).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={lens === k} className="lens-tab" onClick={() => setLens(k)}>{l}{k === 'testa' && openTests > 0 && <><span className="badge" aria-hidden="true">{openTests}</span><span className="sr-only"> ({openTests} pågående)</span></>}</button>
        ))}
      </div>

      {n.viaEmail && <EmailOrigin need={n} />}
      <AfterSupport need={n} />

      {myQuestions.length > 0 && lens !== 'larande' && (
        <section id="fragor-till-dig" tabIndex={-1} className="stack" aria-labelledby="fragor-h">
          <h2 id="fragor-h" className="h2">{myQuestions.length === 1 ? 'En fråga till dig' : `${myQuestions.length} frågor till dig`}</h2>
          <p className="small muted" style={{ marginTop: -6 }}>Du deltar i behovet och har också fått en fråga som specialist. Här svarar du på den.</p>
          {myQuestions.map((h) => <RecipientHandover key={h.id} need={n} h={h} meId={me!.id} embedded />)}
          {mode !== 'server' && myQuestions.map((h) => <EmailNotice key={`e-${h.id}`} need={n} h={h} />)}
        </section>
      )}

      {n.status === 'inskickat' && n.reopenings?.length ? (
        <div className="card card-wait stack" style={{ gap: 4 }}>
          <p className="small"><b>Väckt igen {formatDate(n.reopenings.at(-1)!.at)}:</b> {REOPEN_LABEL[n.reopenings.at(-1)!.reason].toLowerCase()}. {n.reopenings.at(-1)!.text}</p>
          {n.beskedHistory?.length ? <p className="xs muted">Förra beskedet: {BESKED_LABEL_SHORT[n.beskedHistory.at(-1)!.type] ?? n.beskedHistory.at(-1)!.type}, {formatDate(n.beskedHistory.at(-1)!.at)}. {n.beskedHistory.at(-1)!.reason}</p> : null}
          {(n.supportFeedback ?? []).at(-1) && <p className="xs muted">Uppföljningen: {n.supportFeedback!.at(-1)!.rating} av 5. {n.supportFeedback!.at(-1)!.why}</p>}
        </div>
      ) : null}
      {n.status === 'inskickat' && me?.isCoordinator && <AssessmentPanel need={n} />}
      {n.status === 'inskickat' && (me?.isCoordinator ? <BeskedForm need={n} /> : <div className="card card-wait"><p><strong>Skickat till mottagningen.</strong> Du får ett besked med en namngiven mottagare senast {formatDate(beskedDue(n), true)}.</p></div>)}

      {lens !== 'larande' && lens !== 'testa' && n.status !== 'inskickat' && (n.nextDecision || choiceNeeded || waitingOn.length > 0 || actions.length > 0) && (
        <div className="grid-3q">
          {(n.nextDecision || choiceNeeded) && (
            <section className="card card-dark stack" aria-labelledby="q1">
              <h2 id="q1" className="eyebrow">Vad ska avgöras?</h2>
              {n.nextDecision ? <><p style={{ fontSize: 19, fontWeight: 700 }}>{n.nextDecision.what}</p><p className="small" style={{ color: '#C9D3DE' }}>{person(n.nextDecision.byId)?.name} beslutar senast {formatDate(n.nextDecision.due, true)}</p></> : <p style={{ fontSize: 18, fontWeight: 700 }}>Hur ni går vidare efter beskedet om ”{choiceNeeded!.question}”</p>}
            </section>
          )}
          {waitingOn.length > 0 && (
            <section className="card stack" aria-labelledby="q2">
              <h2 id="q2" className="eyebrow">Vad väntar vi på?</h2>
              {waitingOn.map((h) => (
                <div key={h.id} className="stack" style={{ gap: 4 }}><HandoverChip h={h} /><span className="small">{h.question} · {person(h.toId)?.name}{h.confirmedDue ? `, svarar senast ${formatDate(h.confirmedDue)}` : `, svar önskas senast ${formatDate(h.due)}`}</span></div>
              ))}
            </section>
          )}
          {actions.length > 0 && (
            <section className="card stack card-accent" aria-labelledby="q3">
              <h2 id="q3" className="eyebrow" style={{ color: 'var(--action-ink)' }}>Vad behöver du göra?</h2>
              {actions.map((a) => (
                <button key={a.key} className="next-action" onClick={() => go(a.anchor, a.key)}>
                  <span className="xs" style={{ fontWeight: 600, color: 'var(--action-ink)' }}>{a.kind}</span>
                  <span className="small" style={{ fontWeight: 600 }}>{a.title}</span>
                  <span className="xs muted">Gå dit →</span>
                </button>
              ))}
            </section>
          )}
        </div>
      )}

      {lens === 'testa' && actions.some((a) => a.anchor === 'aterblick' || a.anchor === 'tester' || a.anchor === 'inforande') && (
        <section className="card stack card-accent" aria-labelledby="q3t">
          <h2 id="q3t" className="eyebrow" style={{ color: 'var(--action-ink)' }}>Nästa steg i testet</h2>
          {actions.filter((a) => a.anchor === 'aterblick' || a.anchor === 'tester' || a.anchor === 'inforande').map((a) => (
            <button key={a.key} className="next-action" onClick={() => go(a.anchor, a.key)}>
              <span className="xs" style={{ fontWeight: 600, color: 'var(--action-ink)' }}>{a.kind}</span>
              <span className="small" style={{ fontWeight: 600 }}>{a.title}</span>
              <span className="xs muted">Gå dit →</span>
            </button>
          ))}
        </section>
      )}
      {choiceNeeded && iAmOwner && <ChoicePanel need={n} h={choiceNeeded} />}
      {choiceNeeded && !iAmOwner && <div className="card card-wait"><p className="small">Beskedet om ”{choiceNeeded.question}” är lämnat till {person(ownerId(n))?.name}, som väljer hur ni går vidare.</p></div>}

      {n.besked && ((lens !== 'larande' && lens !== 'testa') || needsBeskedAction(n)) && (
        <section id="besked-sek" className={`card card-tight stack ${needsBeskedAction(n) && (n.authorId === me?.id || ownerId(n) === me?.id) ? 'card-accent' : ''}`} aria-label="Besked">
          <div className="row between">
            <div><p className="eyebrow">Besked · <Term id={n.besked.type}>{beskedDef(n.besked.type).label}</Term>{mode !== 'server' && <span className="xs muted" style={{ textTransform: 'none', letterSpacing: 0, fontWeight: 400 }}> · simulerat i demonstrationen</span>}</p><p className="small" style={{ marginTop: 4 }}>{n.besked.reason} <strong>Nästa steg:</strong> {n.besked.nextStep}</p>{whoContacts(n.besked.type, person(n.besked.givenBy)?.name.split(' ')[0] ?? 'Samordnaren') && <p className="small" style={{ marginTop: 4 }}><strong>Vem kontaktar vem:</strong> {whoContacts(n.besked.type, person(n.besked.givenBy)?.name.split(' ')[0] ?? 'Samordnaren')}</p>}</div>
            <span className="xs muted">{person(n.besked.givenBy)?.name}, {formatDate(n.besked.at)}</span>
          </div>
          {n.besked.nextStepOwnerId && <p className="small"><strong>{person(n.besked.nextStepOwnerId)?.name} äger nästa steg.</strong>{n.besked.nextStepOwnerId !== me?.id ? ' Du behöver inte göra något mer än att läsa beskedet.' : ''}</p>}
          {needsBeskedAction(n) && (n.authorId === me?.id || ownerId(n) === me?.id) && (
            n.besked.nextStepOwnerId && n.besked.nextStepOwnerId !== me?.id ? (
              <div className="row"><button className="btn btn-primary" onClick={() => ackBesked(n.id, false)}>Jag har läst beskedet</button></div>
            ) : (
              <div className="row">
                <button className="btn btn-primary" onClick={() => ackBesked(n.id, true)}>Gör nästa steg till mitt åtagande</button>
                <button className="btn" onClick={() => ackBesked(n.id, false)}>Jag har tagit emot beskedet</button>
              </div>
            )
          )}
          {n.beskedAck && <p className="xs muted">{n.besked.nextStepOwnerId && n.besked.nextStepOwnerId !== n.beskedAck.by ? 'Läst' : 'Mottaget'} av {person(n.beskedAck.by)?.name}, {formatDate(n.beskedAck.at)}{n.beskedAck.asCommitment ? '. Nästa steg är ett åtagande.' : '.'}</p>}
        </section>
      )}

      {lens !== 'larande' && lens !== 'testa' && n.status !== 'inskickat' && <Commitments need={n} onlyMine={lens === 'nasta'} />}
      {lens === 'helheten' && <RiskPanel need={n} />}
      {lens === 'nasta' && n.status !== 'utkast' && (roleOf(n, me?.id ?? null) || n.authorId === me?.id) && <StepLearning need={n} />}
      {lens === 'nasta' && leads && testTab && (
        <button className="card card-tight card-link row test-pointer" onClick={() => setLens('testa')}>
          <Icon name="spark" size={20} color="var(--action)" />
          <span style={{ flex: '1 1 260px', textAlign: 'left' }}><b className="small">Utforska och testa</b><br /><span className="xs muted">{openTests ? `${openTests} test pågår.` : (n.tests ?? []).length ? 'Alla tester är beslutade.' : 'Inget test ännu.'} {prep.answered} av {prep.total} frågor före test besvarade.</span></span>
          <span className="xs muted">Öppna fliken →</span>
        </button>
      )}
      {lens === 'testa' && <TestPrep need={n} />}
      {lens === 'testa' && <SummaryPanel need={n} />}
      {lens === 'testa' && <Exploration need={n} />}
      {lens === 'testa' && (n.status === 'pagar' || (n.tests ?? []).length > 0) && <TestLoop need={n} />}
      {lens === 'testa' && <Implementation need={n} />}
      {lens === 'helheten' && <Handovers need={n} iAmCoord={iAmCoord} detailed={detailed} />}
      {lens === 'helheten' && n.status !== 'inskickat' && <ResponsibilityMap need={n} />}
      {lens === 'helheten' && <People need={n} detailed={detailed} />}
      {lens === 'helheten' && (n.toolResults ?? []).length > 0 && (
        <details className="fold">
          <summary>Verktyg och underlag <span className="row xs muted" style={{ fontWeight: 400 }}>{n.toolResults!.length} st <span className="chev" aria-hidden="true">›</span></span></summary>
          <div className="fold-body stack">
            {n.toolResults!.map((r) => <div key={r.id} className="card card-tight stack"><p className="small" style={{ fontWeight: 700 }}>{r.title} <span className="xs muted" style={{ fontWeight: 400 }}>· {person(r.by)?.name}, {formatDate(r.at)}</span></p><p className="small" style={{ whiteSpace: 'pre-wrap' }}>{r.text}</p><Link className="xs" to={`/verktyg/${r.tool}`}>Öppna verktyget</Link></div>)}
          </div>
        </details>
      )}
      {(lens === 'helheten' || lens === 'larande') && n.status !== 'inskickat' && <TeamProgress need={n} />}
      {(lens === 'larande' || lens === 'helheten') && n.status !== 'inskickat' && (
        <details className="fold" open={lens === 'larande' || detailed}>
          <summary>Behovets resa över tid <span className="chev" aria-hidden="true">›</span></summary>
          <div className="fold-body"><NeedJourney need={n} /></div>
        </details>
      )}
      {(lens === 'larande' || lens === 'helheten') && <Learning need={n} retroFor={retroFor} onRetroDone={() => setRetroFor(undefined)} />}
      {lens !== 'nasta' && lens !== 'testa' && <Similar need={n} />}
      {n.assignment && lens !== 'larande' && lens !== 'testa' && <AssignmentPanel need={n} />}
      {n.assignment && lens === 'larande' && <AssignmentSummary need={n} />}

      <details className="fold">
        <summary>Behovskortet <span className="chev" aria-hidden="true">›</span></summary>
        <div className="fold-body stack">
          {QUESTIONS.map((q) => <div key={q.id}><p className="xs muted">{q.short}</p><p className="small">{n.answers[q.id]?.unknown ? <span className="chip chip-dashed">Det vet vi inte ännu</span> : n.answers[q.id]?.text || '–'}</p></div>)}
        </div>
      </details>
    </div>
  );
}

/** Liknande behov. Bara det personen får se visas med namn, resten som ett erbjudande att kopplas ihop. */
function Similar({ need: n }: { need: Need }) {
  const { db, me, person } = useStore();
  const sim = similarNeeds(n, db.needs);
  if (!sim.length) return null;
  const coord = person(coordinatorId(n) ?? db.people.find((p) => p.isCoordinator)?.id);
  return (
    <section className="card card-tight stack" aria-labelledby="liknande">
      <div className="row" style={{ gap: 8 }}><Icon name="link" size={20} color="var(--action)" /><h2 id="liknande" className="h2" style={{ fontSize: 17 }}>Liknande behov</h2></div>
      <ul className="stack small" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {sim.map(({ need: o, shared }) => (
          <li key={o.id} className="row between">
            <span>{visibleInOverview(o, me) ? <Link to={`/behov/${o.id}`}>{o.title}</Link> : <>Ett behov i {o.unit}</>}{o.assignment?.nextTimeAnswer && <span className="chip chip-good" style={{ marginLeft: 8 }}>Har en lärdom</span>}</span>
            <span className="xs muted">gemensamt: {shared.slice(0, 3).map((w) => wordFor(w, [needText(n), needText(o)])).join(', ')}</span>
          </li>
        ))}
      </ul>
      <p className="xs muted">{me?.isCoordinator ? 'Föreslå ett gemensamt samtal om de ansvariga cheferna vill.' : `${coord?.name ?? 'Samordnaren'} kan koppla ihop er om ni vill.`}</p>
    </section>
  );
}

/** Besked där stödet äger nästa steg. Övriga besked lämnar nästa steg till verksamheten. */
const SUPPORT_OWNS: BeskedType[] = ['utforskning', 'overlamning', 'strategiskt'];

function BeskedForm({ need: n }: { need: Need }) {
  const { giveBesked, me, person } = useStore();
  const [type, setType] = useState<BeskedType>('utforskning');
  const [reason, setReason] = useState('');
  const [next, setNext] = useState('');
  const [iTake, setITake] = useState(SUPPORT_OWNS.includes('utforskning'));
  const owner = ownerId(n) ?? n.authorId;
  const [pause, setPause] = useState({ ownerId: owner, condition: '', until: addDays(todayISO(), 90) });
  const def = beskedDef(type);
  const pick = (t: BeskedType) => { setType(t); setITake(SUPPORT_OWNS.includes(t)); };
  const doer = type === 'paus' ? pause.ownerId : iTake ? me?.id : owner;
  return (
    <section id="besked-form" tabIndex={-1} className="card card-accent stack" aria-labelledby="besked">
      <h2 id="besked" className="h2">Lämna besked</h2>
      <p className="small muted">Inskickat {formatDateTime(n.submittedAt)}. Beskedet avgör vem som äger nästa steg.</p>
      <div className="field"><label htmlFor="typ">Besked</label>
        <select id="typ" className="input" value={type} onChange={(e) => pick(e.target.value as BeskedType)}>{BESKED.map((b) => <option key={b.type} value={b.type}>{b.label}</option>)}</select>
        <span className="hint">{def.when}. Verksamheten får: {def.gets}. Nästa steg ägs av: {def.owner}.{def.needsCoordinator ? ' Du blir samordnare.' : ' Ingen samordnare utses.'} <GlossaryLink id={type}>Jämför stödformerna</GlossaryLink></span></div>
      <div className="field"><label htmlFor="skal">Skäl</label><textarea id="skal" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} /></div>
      <div className="field"><label htmlFor="nasta">Nästa steg</label><input id="nasta" type="text" value={next} onChange={(e) => setNext(e.target.value)} placeholder="Till exempel: Jag ringer dig senast fredag" /></div>
      {type === 'paus' ? (
        <div className="card card-tight stack">
          <strong className="small">Pausen behöver en ägare och ett villkor eller datum</strong>
          <div className="row">
            <div className="field" style={{ flex: '1 1 200px' }}><label htmlFor="paus-agare">Vem tar upp frågan igen?</label><select id="paus-agare" className="input" value={pause.ownerId} onChange={(e) => setPause({ ...pause, ownerId: e.target.value })}>{[owner, me?.id].filter((x, i, a): x is string => !!x && a.indexOf(x) === i).map((id) => <option key={id} value={id}>{person(id)?.name}</option>)}</select></div>
            <div className="field" style={{ flex: '1 1 160px' }}><label htmlFor="paus-datum">Senast</label><input id="paus-datum" type="date" value={pause.until} onChange={(e) => setPause({ ...pause, until: e.target.value })} /></div>
          </div>
          <div className="field"><label htmlFor="paus-villkor">Villkor för att återuppta</label><input id="paus-villkor" type="text" value={pause.condition} onChange={(e) => setPause({ ...pause, condition: e.target.value })} placeholder="Till exempel: när det nya intranätet är infört" /></div>
        </div>
      ) : (
        <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend style={{ fontSize: 14, fontWeight: 600, marginBottom: 6 }}>Vem tar nästa steg?</legend>
          <div className="row">
            <label className={`checkbox ${!iTake ? 'checked' : ''}`} style={{ flex: '1 1 220px' }}><input type="radio" name="vem-nasta" checked={!iTake} onChange={() => setITake(false)} /> <span>Verksamheten själv ({person(owner)?.name})</span></label>
            <label className={`checkbox ${iTake ? 'checked' : ''}`} style={{ flex: '1 1 220px' }}><input type="radio" name="vem-nasta" checked={iTake} onChange={() => setITake(true)} /> <span>Jag tar det, verksamheten behöver bara läsa</span></label>
          </div>
          <span className="hint">Förvalt efter stödformen: {SUPPORT_OWNS.includes(type) ? 'vid den här formen äger stödet nästa steg.' : 'vid den här formen äger verksamheten nästa steg.'}</span>
        </fieldset>
      )}
      <div className="card card-tight preview" aria-label="Så här ser beskedet ut för mottagaren">
        <p className="xs muted">Så här ser {person(owner)?.name} beskedet</p>
        <p className="eyebrow">{doer && doer !== owner ? 'Läs beskedet' : 'Ditt nästa steg efter beskedet'}</p>
        <p style={{ fontWeight: 600 }}>{doer && doer !== owner ? `Läs beskedet. ${person(doer)?.name.split(' ')[0]} äger nästa steg.` : next || 'Skriv nästa steg ovan'}</p>
        <p className="small">{def.label}: {reason || 'skälet visas här'}.{type === 'paus' ? ` Tas upp igen senast ${formatDate(pause.until)}${pause.condition ? `, eller ${pause.condition.toLowerCase()}` : ''}.` : ''}</p>
      </div>
      <button className="btn btn-primary" onClick={() => giveBesked(n.id, type, reason, next, type === 'paus' ? pause.ownerId === me?.id : iTake, type === 'paus' ? pause : undefined)}>Lämna beskedet</button>
    </section>
  );
}

/* Valet av väg efter ett kapacitetsbesked: först val, sedan en sammanfattning att bekräfta. */
function ChoicePanel({ need: n, h }: { need: Need; h: Handover }) {
  const { ownerChoose, person, db, me } = useStore();
  const [wait, setWait] = useState(false);
  const [other, setOther] = useState(false);
  const [esc, setEsc] = useState(false);
  const [what, setWhat] = useState('Testa tydligare utrop och skyltning vid två hållplatser, utan systemändring');
  const [who, setWho] = useState(n.participants.find((p) => p.role === 'lokal')?.personId ?? '');
  const [due, setDue] = useState(addDays(todayISO(), 14));
  const [stage, setStage] = useState<'val' | 'bekrafta'>('val');
  const until = h.notNowUntil ?? addDays(todayISO(), 90);
  const anyChosen = wait || other || esc;

  return (
    <section id="val-sek" className="card card-wait stack" aria-labelledby="val">
      <p className="eyebrow" style={{ color: 'var(--wait-ink)' }}>Besked från {person(h.fromId)?.name}</p>
      <h2 id="val" className="h2" style={{ fontSize: 22 }}>{h.status === 'tillbakalamnad' && h.notNowUntil ? `Frågan kan prövas igen tidigast ${formatDate(h.notNowUntil)}` : 'Frågan kommer inte vidare den vägen just nu'}</h2>
      <p>{h.returnText}</p>
      <p className="small muted">Det är inget nej till ert behov. {person(h.fromId)?.name}s del är klar när du har valt väg. Du kan välja en eller flera.</p>

      {stage === 'val' ? (
        <>
          <label className={`checkbox ${other ? 'checked' : ''}`}><input type="checkbox" checked={other} onChange={(e) => setOther(e.target.checked)} /><span><strong>Pröva en annan väg nu</strong><br /><span className="small muted">Ett nytt steg som inte kräver systemändring.</span></span></label>
          {other && (
            <div className="card card-tight stack">
              <div className="field"><label htmlFor="vad">Vad</label><input id="vad" type="text" value={what} onChange={(e) => setWhat(e.target.value)} /></div>
              <div className="row">
                <div className="field" style={{ flex: '1 1 200px' }}><label htmlFor="vem">Föreslå</label><select id="vem" className="input" value={who} onChange={(e) => setWho(e.target.value)}><option value="">Välj …</option>{db.people.filter((p) => n.participants.some((x) => x.personId === p.id)).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
                <div className="field" style={{ flex: '1 1 160px' }}><label htmlFor="nar">Senast</label><input id="nar" type="date" value={due} onChange={(e) => setDue(e.target.value)} /></div>
              </div>
            </div>
          )}
          <label className={`checkbox ${wait ? 'checked' : ''}`}><input type="checkbox" checked={wait} onChange={(e) => setWait(e.target.checked)} /><span><strong>Vänta och ta ställning igen {formatDate(until)}</strong><br /><span className="small muted">Du blir ägare och får en påminnelse.</span></span></label>
          <label className={`checkbox ${esc ? 'checked' : ''}`}><input type="checkbox" checked={esc} onChange={(e) => setEsc(e.target.checked)} /><span><strong>Lyft prioriteringen</strong><br /><span className="small muted">Förvaltningsledningen beslutar. Du förbereder frågan.</span></span></label>
          <button className="btn btn-primary" disabled={!anyChosen || (other && !who)} onClick={() => setStage('bekrafta')}>Fortsätt</button>
        </>
      ) : (
        <div className="card stack">
          <h3 className="h2" style={{ fontSize: 18 }}>Det här händer om du bekräftar</h3>
          <ul className="stack small" style={{ paddingLeft: 18, margin: 0 }}>
            {other && <li><strong>{person(who)?.name}</strong> får ett förslag: {what}, senast {formatDate(due)}. Det blir {person(who)?.name}s först när hen bekräftar. Tills dess äger du det.</li>}
            {wait && <li><strong>Du</strong> tar ställning till frågan igen {formatDate(until)}.</li>}
            {esc && <li><strong>Du</strong> förbereder en fråga till förvaltningsledningen.</li>}
            <li>{person(h.toId)?.name} har inget öppet åtagande.</li>
          </ul>
          <div className="row">
            <button className="btn btn-primary" onClick={() => ownerChoose(n.id, h.id, { otherWay: other ? { what, proposedOwnerId: who, due } : undefined, wait: wait ? { until } : undefined, escalate: esc || undefined })}>Bekräfta</button>
            <button className="btn" onClick={() => setStage('val')}>Ändra mitt val</button>
          </div>
          {me && <p className="xs muted">Valet sparas i behovet och syns för alla som deltar.</p>}
        </div>
      )}
    </section>
  );
}

function Commitments({ need: n, onlyMine }: { need: Need; onlyMine?: boolean }) {
  const { me, person, commitmentAction, proposeCommitment, db, prefs, setPrefs } = useStore();
  const [view, setViewState] = useState<'lista' | 'tid'>(() => preferredView(prefs, 'atagande', 'lista'));
  const setView = (v: 'lista' | 'tid') => { setViewState(v); if (me) setPrefs(rememberChoice(prefs, 'atagande', v)); };
  const [adding, setAdding] = useState(false);
  const [what, setWhat] = useState('');
  const [who, setWho] = useState(me?.id ?? ''); // Kloka förval: den som skapar steget äger det (spec 19).
  const [due, setDue] = useState('');
  const [reason, setReason] = useState('');
  const [cancelId, setCancelId] = useState('');
  const role = roleOf(n, me?.id ?? null);
  const all = n.commitments.filter((c) => c.kind !== 'infor');
  const items = onlyMine ? all.filter((c) => c.ownerId === me?.id || c.proposedOwnerId === me?.id) : all;
  const dated = items.filter((c) => c.due);
  const start = todayISO();
  const end = dated.length ? dated.map((c) => c.due!).sort().at(-1)! : addDays(start, 28);
  const span = Math.max(14, (new Date(end).getTime() - new Date(start).getTime()) / 86400000 + 3);

  const [detail, setDetail] = useState('');
  const [prepares, setPrepares] = useState('');
  const form = adding && (
    <div className="card card-tight stack">
      <div className="field"><label htmlFor="ny-vad">Vad behöver göras?</label><input id="ny-vad" type="text" value={what} onChange={(e) => setWhat(e.target.value)} /></div>
      <div className="row">
        <div className="field" style={{ flex: '1 1 220px' }}><label htmlFor="ny-vem">Vem äger det?</label><select id="ny-vem" className="input" value={who} onChange={(e) => setWho(e.target.value)}>{db.people.filter((p) => n.participants.some((x) => x.personId === p.id)).map((p) => <option key={p.id} value={p.id}>{p.id === me?.id ? 'Jag' : `Föreslå ${p.name}`}</option>)}<option value="">Ingen ännu</option></select></div>
        <div className="field" style={{ flex: '1 1 160px' }}><label htmlFor="ny-nar">Klart senast</label><input id="ny-nar" type="date" value={due} onChange={(e) => setDue(e.target.value)} /></div>
      </div>
      <div className="field"><label htmlFor="ny-ingar">Vad ingår? <span className="muted">(valfritt)</span></label><input id="ny-ingar" type="text" value={detail} onChange={(e) => setDetail(e.target.value)} placeholder="Till exempel: antal samtal per vecka ur telefonistatistiken" /></div>
      <div className="field"><label htmlFor="ny-beslut">Vilket beslut ger det underlag till? <span className="muted">(valfritt)</span></label><input id="ny-beslut" type="text" value={prepares} onChange={(e) => setPrepares(e.target.value)} placeholder="Till exempel: vad det första testet ska gälla" /></div>
      <p className="xs muted">Registrera bara det som någon annan behöver för att kunna agera eller besluta. Teamets egna uppgifter kan ligga där ni redan arbetar.</p>
      <button className="btn btn-primary" disabled={!what.trim()} onClick={() => { proposeCommitment(n.id, { what, proposedOwnerId: who || undefined, due: due || undefined, prepares: prepares || undefined, detail: detail || undefined }); setWhat(''); setDetail(''); setPrepares(''); setAdding(false); }}>Lägg till</button>
    </div>
  );
  // Progressiv visning: inga tomma tabeller. Den som deltar kan ändå lägga till ett åtagande.
  if (items.length === 0) {
    if (onlyMine || !role) return null;
    return <div id="atagande" className="stack"><button className="btn btn-small" style={{ alignSelf: 'flex-start' }} onClick={() => setAdding(!adding)}>+ Lägg till ett åtagande</button>{form}</div>;
  }

  return (
    <details id="atagande" className="fold" open>
      <summary>{onlyMine ? 'Dina åtaganden' : 'Vem gör vad, och när'} <span className="row xs muted" style={{ fontWeight: 400 }}>{items.length} {items.length === 1 ? 'åtagande' : 'åtaganden'} <span className="chev" aria-hidden="true">›</span></span></summary>
      <div className="fold-body stack">
        <div className="row">
          <button className="btn btn-small" aria-pressed={view === 'lista'} style={view === 'lista' ? { background: 'var(--action-tint)' } : undefined} onClick={() => setView('lista')}>Lista</button>
          <button className="btn btn-small" aria-pressed={view === 'tid'} style={view === 'tid' ? { background: 'var(--action-tint)' } : undefined} onClick={() => setView('tid')}>Tidslinje</button>
          {role && <button className="btn btn-small" onClick={() => setAdding(!adding)}>+ Lägg till ett åtagande</button>}
        </div>
        {(() => { const sug = pendingSuggestions(prefs).find((x) => x.id === 'vy-tidslinje' || x.id === 'vy-lista'); return sug ? (
          <div className="card card-tight card-tint row between" role="status"><span className="small">{sug.question}</span><span className="row" style={{ gap: 6 }}><button className="btn btn-small btn-primary" onClick={() => setPrefs(answerSuggestion(prefs, sug.id, true))}>Ja</button><button className="btn btn-small" onClick={() => setPrefs(answerSuggestion(prefs, sug.id, false))}>Nej tack</button></span></div>
        ) : null; })()}
        {form}
        {view === 'lista' ? (
          <div className="table-wrap">
            <table className="table table-cards">
              <thead><tr><th>Åtagande</th><th>Ägare</th><th>Status</th><th>Åtagandet klart senast</th><th><span className="sr-only">Handling</span></th></tr></thead>
              <tbody>
                {items.map((c) => {
                  const mineOwned = c.ownerId === me?.id;
                  const canDate = mineOwned || role === 'helhetsagare';
                  return (
                    <tr key={c.id} id={`at-${c.id}`} tabIndex={-1}>
                      <td data-label="Åtagande"><strong>{c.what}</strong>{commitmentDetail(c) && <div className="xs">{commitmentDetail(c)}</div>}{c.reason && <div className="xs muted">Motivering: {c.reason}</div>}</td>
                      <td data-label="Ägare">{c.ownerId ? <PersonLine id={c.ownerId} /> : c.proposedOwnerId ? <span className="small">Föreslagen: {person(c.proposedOwnerId)?.name}</span> : <span className="muted small">Ingen ännu</span>}</td>
                      <td data-label="Status"><CommitmentChip c={c} /></td>
                      <td data-label="Klart senast">{canDate && c.status !== 'klart' ? <input type="date" aria-label={`Ändra datum för ${c.what}`} value={c.due ?? ''} onChange={(e) => commitmentAction(n.id, c.id, 'datum', e.target.value)} style={{ padding: '6px 8px', fontSize: 14 }} /> : <span className="small">{formatDate(c.due) || '–'}</span>}</td>
                      <td>
                        <div className="row" style={{ gap: 6 }}>
                          {c.proposedOwnerId === me?.id && <button className="btn btn-small btn-primary" onClick={() => commitmentAction(n.id, c.id, 'bekrafta')}>Jag tar det</button>}
                          {mineOwned && c.status === 'bekraftat' && <button className="btn btn-small" onClick={() => commitmentAction(n.id, c.id, 'pagar')}>Påbörja</button>}
                          {mineOwned && (c.status === 'pagar' || c.status === 'bekraftat') && <button className="btn btn-small" onClick={() => commitmentAction(n.id, c.id, 'klart')}>Klart</button>}
                          {mineOwned && c.status !== 'klart' && c.status !== 'avbrutet' && <button className="btn btn-small btn-ghost" onClick={() => setCancelId(cancelId === c.id ? '' : c.id)}>Avbryt</button>}
                        </div>
                        {cancelId === c.id && (
                          <div className="stack" style={{ marginTop: 8, minWidth: 220 }}>
                            <label htmlFor={`avb-${c.id}`} className="xs" style={{ fontWeight: 600 }}>Varför avbryts det?</label>
                            <input id={`avb-${c.id}`} type="text" value={reason} onChange={(e) => setReason(e.target.value)} />
                            <button className="btn btn-small" onClick={() => { commitmentAction(n.id, c.id, 'avbrutet', reason); setCancelId(''); setReason(''); }}>Avbryt åtagandet</button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="stack" aria-label="Tidslinje">
            <p className="xs muted">Datum ändras i listan. Tidslinjen visar samma sak över tid.</p>
            {items.map((c) => {
              const at = c.due ? Math.max(0, (new Date(c.due).getTime() - new Date(start).getTime()) / 86400000) : 0;
              const left = Math.min(92, (at / span) * 100);
              return (
                <div key={c.id} id={`at-${c.id}`} tabIndex={-1} className="row" style={{ alignItems: 'center', flexWrap: 'nowrap' }}>
                  <div style={{ width: 200, flex: 'none' }} className="small"><strong>{c.what}</strong><div className="xs muted">{person(c.ownerId ?? c.proposedOwnerId)?.name ?? 'Ingen ägare'}</div></div>
                  <div style={{ position: 'relative', flex: 1, height: 28, background: 'var(--sunk)', borderRadius: 8 }}>
                    <div style={{ position: 'absolute', left: 0, width: `${Math.max(left, 4)}%`, height: '100%', borderRadius: 8, background: c.ownerId ? 'var(--action-tint)' : '#fff', border: c.ownerId ? '1.5px solid var(--action)' : '1.5px dashed #8A96A3' }} />
                    <span className="xs" style={{ position: 'absolute', left: `calc(${Math.max(left, 4)}% + 6px)`, top: 5 }}>{c.due ? formatDate(c.due) : 'inget datum'}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {items.some((c) => /intervju/i.test(c.what) && c.status !== 'klart') && <TipCard methodId="intervju" context={n.id} />}
        {role && n.status === 'pagar' && !items.some((c) => /intervju|samtal|prata/i.test(c.what)) && (n.tests ?? []).length === 0 && (
          <TipCard methodId="intervju" context={`${n.id}-forsta`} apply={{ label: 'Lägg till som mitt åtagande: tre samtal om senaste gången', onClick: () => proposeCommitment(n.id, { what: 'Prata med tre som berörs om den senaste gången det hände', proposedOwnerId: me?.id, due: addDays(todayISO(), 14) }) }} />
        )}
      </div>
    </details>
  );
}

function Handovers({ need: n, iAmCoord, detailed }: { need: Need; iAmCoord: boolean; detailed?: boolean }) {
  const { person, db, sendHandover, handoverAction } = useStore();
  const [open, setOpen] = useState(false);
  const [to, setTo] = useState('');
  const [q, setQ] = useState('');
  const [affects, setAffects] = useState('');
  const [basis, setBasis] = useState('');
  const [w, setW] = useState('');
  const [due, setDue] = useState(addDays(todayISO(), 10));
  const [ret, setRet] = useState<Record<string, string>>({});
  const hasSummary = (n.summaries ?? []).length > 0;
  const [withSummary, setWithSummary] = useState(hasSummary);
  const recipients = db.people.filter((p) => p.supportActorId && !n.participants.some((x) => x.personId === p.id));
  const defaultReturn = (h: Handover) =>
    h.status === 'inte_nu' ? `${person(h.toId)?.name} kan inte ta frågan nu. Den kan prövas igen tidigast ${formatDate(h.notNowUntil)}. Alternativen är att vänta, pröva en annan väg utan systemändring eller lyfta prioriteringen.`
      : h.status === 'inte_vi' ? `${person(h.toId)?.name} föreslår en annan väg: ${h.suggestion}`
        : `Vi har inte fått något svar från ${person(h.toId)?.name}. Alternativen är att vänta, pröva en annan väg eller lyfta frågan.`;

  if (n.handovers.length === 0 && !iAmCoord) return null;
  return (
    <details id="overlamningar" className="fold" open={n.handovers.length === 0 || detailed || n.handovers.some((h) => ['skickad', 'bekraftad', 'inte_nu', 'inte_vi'].includes(h.status) || (h.status === 'tillbakalamnad' && !h.ownerChoice))}>
      <summary>Överlämningar <span className="row xs muted" style={{ fontWeight: 400 }}>{n.handovers.length} st <span className="chev" aria-hidden="true">›</span></span></summary>
      <div className="fold-body stack">
        {n.handovers.map((h) => (
          <div key={h.id} id={`ret-${h.id}`} tabIndex={-1} className="card card-tight stack">
            <div className="row between"><strong>{h.question}</strong><HandoverChip h={h} /></div>
            <p className="small muted">Till {person(h.toId)?.name} · från {person(h.fromId)?.name} · {h.confirmedDue ? `svarar senast ${formatDate(h.confirmedDue)}` : `svar önskas senast ${formatDate(h.due)}`}</p>
            {h.answer && <p className="small"><strong>Besked:</strong> {h.answer}</p>}
            {h.status === 'inte_nu' && <p className="small"><strong>Svar:</strong> inte nu, kan prövas igen tidigast {formatDate(h.notNowUntil)}.</p>}
            {h.status === 'inte_vi' && <p className="small"><strong>Svar:</strong> inte vi. Förslag: {h.suggestion}</p>}
            {h.supplements.map((s, i) => <p key={i} className="small"><strong>Komplettering {formatDate(s.at)}:</strong> {s.text}</p>)}
            {h.ownerChoice && <p className="xs muted">Den ansvariga chefen valde väg {formatDate(h.ownerChoice.at)}.</p>}
            {iAmCoord && (h.status === 'inte_nu' || h.status === 'inte_vi' || isUnanswered(h)) && (
              <div className="stack">
                <div className="field"><label htmlFor={`r-${h.id}`}>Besked till {person(ownerId(n))?.name}</label><textarea id={`r-${h.id}`} rows={3} value={ret[h.id] ?? defaultReturn(h)} onChange={(e) => setRet({ ...ret, [h.id]: e.target.value })} /></div>
                <button className="btn btn-primary" onClick={() => handoverAction(n.id, h.id, { type: 'lamna_tillbaka', text: ret[h.id] ?? defaultReturn(h) })}>Lämna tillbaka med besked och val</button>
              </div>
            )}
          </div>
        ))}
        {iAmCoord && (
          <>
            <button className="btn btn-small" style={{ alignSelf: 'flex-start' }} onClick={() => setOpen(!open)}>+ Lämna över en fråga</button>
            {open && (
              <div className="card card-tight stack">
                <div className="field"><label htmlFor="ov-till">Mottagare</label><select id="ov-till" className="input" value={to} onChange={(e) => setTo(e.target.value)}><option value="">Välj …</option>{recipients.map((p) => <option key={p.id} value={p.id}>{p.name} – {supportCatalog(db, true).find((s) => s.id === p.supportActorId)?.name}</option>)}</select></div>
                <div className="field"><label htmlFor="ov-q">Konkret fråga</label><input id="ov-q" type="text" value={q} onChange={(e) => setQ(e.target.value)} /></div>
                {broadQuestion(q) && <p className="small card card-tight card-wait" role="status"><b>Frågan är bred.</b> En specialist kan svara snabbare om frågan gäller ett vägval. Skriv vilket beslut svaret ska påverka, och vad ni redan vet.</p>}
                <div className="field"><label htmlFor="ov-w">Önskat besked</label><input id="ov-w" type="text" value={w} onChange={(e) => setW(e.target.value)} placeholder="Till exempel: ja, nej eller vad som krävs" /></div>
                <div className="field"><label htmlFor="ov-a">Vilket vägval ska beskedet påverka?</label><input id="ov-a" type="text" value={affects} onChange={(e) => setAffects(e.target.value)} placeholder="Till exempel: om vi testar sms-påminnelser eller ringer upp" /><span className="xs muted">Då vet mottagaren vad som räcker som svar, och får inte ett helt projekt i knät.</span></div>
                <div className="field"><label htmlFor="ov-u">Underlag som redan finns</label><textarea id="ov-u" rows={2} value={basis} onChange={(e) => setBasis(e.target.value)} placeholder="Till exempel: tio samtal i veckan om samma sak, en tidigare bedömning från juridik" /></div>
                <AiButton label="Föreslå fråga och önskat besked" task="overlamningsfraga" input={`${n.title}\n${draftText(n.answers)}${to ? `\nMottagare: ${supportCatalog(db, true).find((s) => s.id === db.people.find((p) => p.id === to)?.supportActorId)?.name ?? ''}` : ''}`} onResult={(r) => { const fq = r.match(/Fråga:\s*(.+)/)?.[1]; const fw = r.match(/Önskat besked:\s*(.+)/)?.[1]; if (fq) setQ(fq.trim()); if (fw) setW(fw.trim()); }} />
                <div className="field"><label htmlFor="ov-d">Svar senast</label><input id="ov-d" type="date" value={due} onChange={(e) => setDue(e.target.value)} /></div>
                {hasSummary
                  ? <label className="check small"><input type="checkbox" checked={withSummary} onChange={(e) => setWithSummary(e.target.checked)} /> Skicka med de fyra fälten: vad vi har sett, hur vi tolkar det, vad vi inte vet och vad vi föreslår. Mottagaren ser dem, men inte resten av behovet.</label>
                  : <p className="xs muted">Tips: fyll i de fyra fälten under Utforska och testa, så kan mottagaren få bakgrunden.</p>}
                <p className="xs muted">Du äger överlämningen tills mottagaren bekräftat. Du äger aldrig själva sakfrågan.</p>
                <button className="btn btn-primary" disabled={!to || !q || !affects.trim()} onClick={() => { sendHandover(n.id, to, q, w, due, hasSummary && withSummary, { affects, basis }); setOpen(false); setQ(''); setW(''); setAffects(''); setBasis(''); }}>Lämna över</button>
                {(!to || !q || !affects.trim()) && <p className="xs muted">Välj mottagare, skriv frågan och vilket vägval beskedet ska påverka.</p>}
              </div>
            )}
          </>
        )}
      </div>
    </details>
  );
}

function People({ need: n, detailed }: { need: Need; detailed?: boolean }) {
  const label = { helhetsagare: 'Äger helheten', lokal: 'Leder arbetet lokalt', samordnare: 'Håller ihop stödet', bidrag: 'Hjälper till' } as const;
  return (
    <details className="fold" open={detailed}>
      <summary>Vem är med <span className="row xs muted" style={{ fontWeight: 400 }}>{n.participants.length} {n.participants.length === 1 ? 'person' : 'personer'} <span className="chev" aria-hidden="true">›</span></span></summary>
      <div className="fold-body grid">
        {n.participants.map((p) => <div key={p.personId} className="stack" style={{ gap: 4 }}><span className="xs muted"><Term id={p.role}>{label[p.role]}</Term></span><PersonLine id={p.personId} /></div>)}
        {n.handovers.filter((h) => ['skickad', 'bekraftad'].includes(h.status)).map((h) => <div key={h.id} className="stack" style={{ gap: 4 }}><span className="xs muted">{h.status === 'skickad' ? 'Väntar på besked från' : 'Svarar på en fråga'}</span><PersonLine id={h.toId} /></div>)}
      </div>
    </details>
  );
}

function Learning({ need: n, retroFor, onRetroDone }: { need: Need; retroFor?: string; onRetroDone: () => void }) {
  const { me, person } = useStore();
  const [open, setOpen] = useState(false);
  const role = roleOf(n, me?.id ?? null);
  const showForm = open || retroFor !== undefined;

  return (
    <details id="larande-sek" className="fold" open>
      <summary>Hur vår bild av problemet har ändrats <span className="row xs muted" style={{ fontWeight: 400 }}>{n.formulations.length} {n.formulations.length === 1 ? 'version' : 'versioner'} <span className="chev" aria-hidden="true">›</span></span></summary>
      <div className="fold-body stack">
        <div className="formulations">
          {n.formulations.map((x, i) => (
            <div key={i} className={`formulation ${i === n.formulations.length - 1 ? 'current' : ''}`}>
              <p className="xs muted">{i === 0 ? 'Först' : formatDate(x.at)} · {person(x.by)?.name}</p>
              <p style={{ marginTop: 4, textDecoration: i < n.formulations.length - 1 ? 'line-through' : undefined, color: i < n.formulations.length - 1 ? 'var(--muted)' : undefined }}>{x.text}</p>
              {x.reason && <p className="xs muted" style={{ marginTop: 4 }}>Därför: {x.reason}</p>}
            </div>
          ))}
        </div>
        {n.decisions.length > 0 && <h3 className="small" style={{ fontWeight: 700 }}>Beslut och återblickar</h3>}
        {n.decisions.map((d) => <RetroView key={d.id} d={d} />)}
        {role && !showForm && <button className="btn btn-small" style={{ alignSelf: 'flex-start' }} onClick={() => setOpen(true)}>+ Gör en återblick eller beslutsanteckning</button>}
        {showForm && <RetroForm key={retroFor ?? 'ny'} need={n} testId={retroFor || undefined} onDone={() => { setOpen(false); onRetroDone(); }} />}
        <TipCard methodId="beslutsanteckning" context={n.id} apply={role && !showForm ? { label: 'Gör en återblick nu', onClick: () => setOpen(true) } : undefined} />
      </div>
    </details>
  );
}

function AssignmentPanel({ need: n }: { need: Need }) {
  const { me, person, closure, registerOwnTest } = useStore();
  const a = n.assignment!;
  const role = roleOf(n, me?.id ?? null);
  const isCoord = coordinatorId(n) === me?.id;
  const isLocal = role === 'lokal' || role === 'helhetsagare';
  const [obs, setObs] = useState('');
  const [nextTime, setNextTime] = useState(a.nextTimeAnswer ?? '');
  const [ans, setAns] = useState({ selfLead: a.capabilities.filter((c) => a.capabilityStatus?.[c]?.state === 'sjalva').join(', '), nextStepBy: a.localLeadId, returnWhen: '' });
  const [more, setMore] = useState('');
  const [askMore, setAskMore] = useState(false);
  const [reply, setReply] = useState('');
  const [newEnd, setNewEnd] = useState(addDays(a.endDate, 30));
  const blockers = blockersForClosure(n);
  const leftOpen = [...n.commitments.filter((c) => c.status !== 'klart' && c.status !== 'avbrutet').map((c) => `${c.what} · ${person(c.ownerId)?.name ?? 'ingen ägare'}`),
    ...n.handovers.filter((h) => h.status === 'bekraftad').map((h) => `${h.question} · ${person(h.toId)?.name} svarar, beskedet går till ${person(ownerId(n))?.name}`)];

  return (
    <section className="card stack" aria-labelledby="uppdrag">
      <div className="row between"><h2 id="uppdrag" className="h2">Uppdragsöverenskommelse</h2><span className="chip">{a.closure === 'avslutat' ? 'Avslutat för stödets del' : a.closure === 'foreslaget' ? 'Avslut föreslaget' : `Till ${formatDate(a.endDate)}`}</span></div>
      <div className="grid small">
        <div><p className="xs muted">Mål</p><p>{a.goal}</p></div>
        <div><p className="xs muted">Lokal ledare</p><PersonLine id={a.localLeadId} /></div>
        <div><p className="xs muted">Tid</p><p>{a.timeFromBusiness || '–'} · {a.timeFromSupport || '–'}</p></div>
        <div><p className="xs muted">Det verksamheten redan kan</p><p>{a.alreadyCan || '–'}</p></div>
      </div>
      <Capabilities need={n} />

      {a.closure !== 'avslutat' && role && (
        <details>
          <summary className="small" style={{ cursor: 'pointer', color: 'var(--action)', fontWeight: 600 }}>Registrera att verksamheten har lett ett eget test</summary>
          <div className="stack" style={{ marginTop: 10 }}>
            <div className="field"><label htmlFor="obs">Observation</label><textarea id="obs" rows={2} value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Till exempel: Jonas ledde test 2. Teamet tolkade utfallet och föreslog nästa beslut." /><span className="hint">Bedömningen visas bara med en observation som underlag.</span></div>
            <button className="btn btn-small" onClick={() => { registerOwnTest(n.id, obs); setObs(''); }}>Registrera</button>
          </div>
        </details>
      )}

      {a.closure === 'pagar' && isCoord && (
        <div className="card card-tight stack">
          <strong>Föreslå avslut av stödet</strong>
          <SelfLeadEvidence need={n} />
          {blockers.length ? <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>{blockers.map((b) => <li key={b}>{b}</li>)}</ul> : <p className="small">Alla öppna åtaganden har bekräftad ägare.</p>}
          <button className="btn" disabled={blockers.length > 0} onClick={() => closure(n.id, 'foresla')}>Föreslå avslut</button>
        </div>
      )}

      {a.closure === 'foreslaget' && isLocal && a.moreSupport?.status !== 'vantar' && (
        <div className="card card-good stack">
          <h3 className="h2" style={{ fontSize: 20 }}>Är ni redo att fortsätta själva?</h3>
          <SelfLeadEvidence need={n} />
          <div className="grid small">
            <div><p className="eyebrow">Det här avslutas</p><ul style={{ paddingLeft: 18, margin: '6px 0 0' }}><li>Coachningen från Region Uppsala Innovation</li><li>{person(coordinatorId(n))?.name}s samordning</li></ul></div>
            <div><p className="eyebrow">Det här finns kvar</p><ul style={{ paddingLeft: 18, margin: '6px 0 0' }}>{leftOpen.length ? leftOpen.map((x) => <li key={x}>{x}</li>) : <li>Inga öppna åtaganden</li>}</ul></div>
            <div><p className="eyebrow">Det ni har visat</p><ul style={{ paddingLeft: 18, margin: '6px 0 0' }}>{n.milestones.length ? n.milestones.map((m, i) => <li key={i}>{m.text}{m.observation ? `: ${m.observation}` : ''}</li>) : <li>Inget registrerat ännu</li>}</ul></div>
          </div>
          <div className="grid">
            <div className="field"><label htmlFor="sj-leder">Vad leder ni själva nu?</label><textarea id="sj-leder" rows={2} value={ans.selfLead} onChange={(e) => setAns({ ...ans, selfLead: e.target.value })} placeholder="Till exempel: vi planerar och tolkar nästa test själva" /></div>
            <div className="field"><label htmlFor="sj-vem">Vem tar nästa steg?</label><select id="sj-vem" className="input" value={ans.nextStepBy} onChange={(e) => setAns({ ...ans, nextStepBy: e.target.value })}><option value="">Välj</option>{n.participants.filter((p) => p.role !== 'samordnare').map((p) => <option key={p.personId} value={p.personId}>{person(p.personId)?.name}</option>)}</select></div>
            <div className="field"><label htmlFor="sj-nar">När behöver ni återkomma?</label><textarea id="sj-nar" rows={2} value={ans.returnWhen} onChange={(e) => setAns({ ...ans, returnWhen: e.target.value })} placeholder="Till exempel: när vi vill införa på fler enheter" /></div>
          </div>
          <div className="field"><label htmlFor="nasta-gang">Hur tar ni er an nästa liknande fråga?</label><textarea id="nasta-gang" rows={2} value={nextTime} onChange={(e) => setNextTime(e.target.value)} placeholder="Vi skulle börja med att …" /></div>
          <div className="row">
            <button className="btn btn-primary" onClick={() => closure(n.id, 'bekrafta', nextTime, undefined, ans)}>Bekräfta att vi tar över</button>
            <button className="btn" onClick={() => setAskMore(!askMore)}>Vi behöver stöd lite till</button>
          </div>
          {askMore && (
            <div className="stack">
              <div className="field"><label htmlFor="mer">Vad behöver ni stöd med?</label><textarea id="mer" rows={2} value={more} onChange={(e) => setMore(e.target.value)} /></div>
              <p className="xs muted">{person(coordinatorId(n))?.name} beslutar och lämnar alltid ett besked: mer stöd, eller att stödet upphör enligt överenskommelsen och vart ni kan vända er.</p>
              <button className="btn" onClick={() => closure(n.id, 'mer_stod', more)}>Skicka begäran</button>
            </div>
          )}
        </div>
      )}

      {a.moreSupport?.status === 'vantar' && (isCoord ? (
        <div className="card card-wait stack">
          <strong>{person(a.moreSupport.by)?.name} ber om mer stöd</strong>
          <p className="small">{a.moreSupport.text}</p>
          <div className="field"><label htmlFor="svar-mer">Ditt besked</label><textarea id="svar-mer" rows={2} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Skriv beslutet och vad som gäller framåt" /></div>
          <div className="row">
            <div className="field"><label htmlFor="nytt-slut">Nytt slutdatum om ni beviljar</label><input id="nytt-slut" type="date" value={newEnd} onChange={(e) => setNewEnd(e.target.value)} /></div>
          </div>
          <div className="row">
            <button className="btn btn-primary" onClick={() => closure(n.id, 'bevilja', reply, newEnd)}>Bevilja mer stöd</button>
            <button className="btn" onClick={() => closure(n.id, 'avsla', reply || 'Stödet upphör enligt överenskommelsen. Kontakta Region Uppsala Innovation om ni fastnar.')}>Stödet upphör enligt överenskommelsen</button>
          </div>
        </div>
      ) : <div className="card card-tight card-wait"><p className="small">Er begäran om mer stöd väntar på beslut från {person(coordinatorId(n))?.name}.</p></div>)}

      {a.moreSupport && a.moreSupport.status !== 'vantar' && <p className="small"><strong>Besked om mer stöd:</strong> {a.moreSupport.reply}</p>}
      {a.closure === 'avslutat' && <Certificate need={n} />}
      {a.closure === 'avslutat' && <AssignmentSummary need={n} inline />}
    </section>
  );
}

function AssignmentSummary({ need: n, inline }: { need: Need; inline?: boolean }) {
  const a = n.assignment!;
  const body: ReactNode = (
    <div className="stack small">
      <p><strong>Verksamheten leder arbetet.</strong> Det här finns att hitta efteråt: överenskommelsen ovan, beslutsanteckningarna och hur bilden av problemet ändrades.</p>
      {a.nextTimeAnswer && <p><strong>Så tar vi oss an nästa liknande fråga:</strong> {a.nextTimeAnswer}</p>}
      <p className="muted">Om ni fastnar: kontakta Region Uppsala Innovation via <Link to="/stod">Stöd och metoder</Link>. En kort uppföljning kommer om några månader.</p>
    </div>
  );
  return inline ? body : <section className="card">{body}</section>;
}

/** Frågor som ber specialisten om allt på en gång. */
function broadQuestion(q: string): boolean {
  return q.trim().length > 0 && (/^finns det något|något i det här|allt vi behöver|vad tycker ni|är det okej\??$/i.test(q.trim()) || q.trim().split(/\s+/).length < 4);
}

/** Vilka uppgifter verksamheten nu leder själv, och vilket underlag som visar det. */
function SelfLeadEvidence({ need: n }: { need: Need }) {
  const { person } = useStore();
  const st = n.assignment?.capabilityStatus ?? {};
  const caps = n.assignment?.capabilities ?? [];
  if (!caps.length) return null;
  const self = caps.filter((c) => st[c]?.state === 'sjalva');
  const rest = caps.filter((c) => st[c]?.state !== 'sjalva');
  return (
    <div className="stack" style={{ gap: 6 }}>
      <p className="eyebrow">Det här leder ni själva nu · {self.length} av {caps.length}</p>
      {self.length ? (
        <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
          {self.map((c) => <li key={c}><b>{c}.</b> {st[c]?.evidence ? <>Underlag: {st[c]!.evidence}</> : <span className="muted">Inget underlag skrivet ännu.</span>}{st[c]?.ledBy ? ` Leds av ${person(st[c]!.ledBy)?.name}.` : ''}</li>)}
        </ul>
      ) : <p className="small muted">Ingen förmåga är markerad som något ni gör själva ännu.</p>}
      {rest.length > 0 && <p className="small"><b>Behöver fortfarande stöd:</b> {rest.join(', ')}. Säg det om ni vill ha stöd lite till.</p>}
    </div>
  );
}

/** Efter stödet: avsluta när ni fått det ni behövde, följ upp hur det gick och väck behovet igen om något ändras. */
function AfterSupport({ need: n }: { need: Need }) {
  const { me, person, afterSupport } = useStore();
  const [rating, setRating] = useState(0);
  const [got, setGot] = useState<'ja' | 'delvis' | 'nej' | ''>('');
  const [why, setWhy] = useState('');
  const [better, setBetter] = useState('');
  const [note, setNote] = useState('');
  const [wake, setWake] = useState<{ reason: ReopenReason; text: string } | null>(null);
  if (!me) return null;
  const owner = isNeedOwner(n, me.id) || n.authorId === me.id;
  const close = canClose(n, me.id);
  const due = feedbackDue(n, me.id);
  const mine = (n.supportFeedback ?? []).filter((f) => f.by === me.id).at(-1);
  const canWake = owner && (n.status === 'avslutad' || (!!n.besked && ['vagledning', 'vagvisning', 'overlamning', 'inget_stod'].includes(n.besked.type) && !n.assignment));
  if (!close && !due && !canWake && !n.reopenings?.length) return null;
  return (
    <section id="efter-stodet" tabIndex={-1} className="card stack" aria-labelledby="efter-h">
      <h2 id="efter-h" className="h2">{n.status === 'avslutad' ? 'Behovet är avslutat' : 'Efter stödet'}</h2>
      {n.status === 'avslutad' && <p className="small">Avslutat {formatDate(n.closedAt ?? n.assignment?.endDate)}{n.closedBy ? ` av ${person(n.closedBy)?.name}` : ''}.{n.closedNote ? ` ${n.closedNote}` : ''} Det finns kvar bland dina avslutade behov.</p>}
      {(n.reopenings ?? []).map((r) => <p key={r.at} className="xs muted">Väckt igen {formatDate(r.at)} av {person(r.by)?.name}: {REOPEN_LABEL[r.reason].toLowerCase()}. {r.text}</p>)}

      {close && (
        <div className="stack" style={{ gap: 8 }}>
          <p className="small"><b>Har ni fått det ni behövde?</b> Avsluta behovet, så hamnar det bland dina avslutade. Du kan alltid väcka det igen.</p>
          <div className="field"><label htmlFor="avsl-not">Kort om hur det slutade <span className="muted">(valfritt)</span></label><input id="avsl-not" type="text" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Till exempel: vi testar själva enligt vägledningen" /></div>
          <button className="btn btn-primary" style={{ alignSelf: 'flex-start' }} onClick={() => afterSupport(n.id, { type: 'avsluta', note })}>Avsluta behovet</button>
        </div>
      )}

      {due && (
        <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0, gap: 10 }}>
          <legend className="small" style={{ fontWeight: 700 }}>Hur fungerade stödet? Tre frågor, en minut.</legend>
          <div className="stack" style={{ gap: 4 }}>
            <span className="small">Hur väl hjälpte stödet er?</span>
            <div className="row" role="radiogroup" aria-label="Hur väl hjälpte stödet er, från 1 till 5" style={{ gap: 6 }}>
              {[1, 2, 3, 4, 5].map((x) => <button key={x} role="radio" aria-checked={rating === x} className={`btn btn-small ${rating === x ? 'btn-primary' : ''}`} onClick={() => setRating(x)}>{x}</button>)}
              <span className="xs muted">1 = inte alls, 5 = mycket väl</span>
            </div>
          </div>
          <div className="stack" style={{ gap: 4 }}>
            <span className="small">Fick ni det ni behövde?</span>
            <div className="row" role="radiogroup" aria-label="Fick ni det ni behövde?" style={{ gap: 6 }}>
              {(['ja', 'delvis', 'nej'] as const).map((x) => <button key={x} role="radio" aria-checked={got === x} className={`btn btn-small ${got === x ? 'btn-primary' : ''}`} onClick={() => setGot(x)}>{x === 'ja' ? 'Ja' : x === 'delvis' ? 'Delvis' : 'Nej'}</button>)}
            </div>
          </div>
          <div className="field"><label htmlFor="nojd-varfor">Varför?</label><textarea id="nojd-varfor" rows={2} value={why} onChange={(e) => setWhy(e.target.value)} placeholder="Det som gjorde mest skillnad, eller det som saknades" /></div>
          <div className="field"><label htmlFor="nojd-battre">Vad kunde vi ha gjort annorlunda? <span className="muted">(valfritt)</span></label><input id="nojd-battre" type="text" value={better} onChange={(e) => setBetter(e.target.value)} /></div>
          <button className="btn btn-primary" style={{ alignSelf: 'flex-start' }} disabled={!rating || !got} onClick={() => got && afterSupport(n.id, { type: 'nojd', rating, got, why, better })}>Skicka uppföljningen</button>
          <p className="xs muted">Svaret syns för innovationsenheten med ditt namn, så att de kan fråga mer. Det syns inte för andra.</p>
        </fieldset>
      )}
      {mine && !due && <p className="small card card-tight card-good">Din uppföljning: {mine.rating} av 5, {mine.got === 'ja' ? 'fick det ni behövde' : mine.got === 'delvis' ? 'fick delvis det ni behövde' : 'fick inte det ni behövde'}. {mine.why}</p>}

      {canWake && (
        wake ? (
          <div className="stack" style={{ gap: 8 }}>
            <div className="row" role="radiogroup" aria-label="Varför väcker du behovet?" style={{ gap: 6 }}>
              {(Object.keys(REOPEN_LABEL) as ReopenReason[]).map((r) => <button key={r} role="radio" aria-checked={wake.reason === r} className={`btn btn-small ${wake.reason === r ? 'btn-primary' : ''}`} onClick={() => setWake({ ...wake, reason: r })}>{REOPEN_LABEL[r]}</button>)}
            </div>
            <div className="field"><label htmlFor="vack-text">Vad har hänt?</label><textarea id="vack-text" rows={2} value={wake.text} onChange={(e) => setWake({ ...wake, text: e.target.value })} placeholder="Till exempel: ett nytt system ska införas, och samma problem kommer tillbaka" /></div>
            <p className="xs muted">Behovet går tillbaka till mottagningen{coordinatorId(n) ? `, till ${person(coordinatorId(n))?.name},` : ''} som lämnar ett nytt besked inom sju dagar. Det gamla beskedet sparas.</p>
            <div className="row"><button className="btn btn-primary" onClick={() => afterSupport(n.id, { type: 'vack', ...wake })}>Väck behovet igen</button><button className="btn" onClick={() => setWake(null)}>Avbryt</button></div>
          </div>
        ) : (
          <p className="small">Har något ändrats, eller räckte inte stödet? <button className="btn btn-small" onClick={() => setWake({ reason: got === 'nej' || got === 'delvis' ? 'stodet_rackte_inte' : 'nya_omstandigheter', text: '' })}>Väck behovet igen</button></p>
        )
      )}
    </section>
  );
}

const BESKED_LABEL_SHORT: Record<string, string> = { vagledning: 'Vägledning', vagvisning: 'Vägvisning', overlamning: 'Överlämning', utforskning: 'Kort utforskning', coachning: 'Tidsatt coachning', strategiskt: 'Strategiskt uppdrag', paus: 'Paus', inget_stod: 'Inget stöd just nu' };

/** Behovet kom in med e-post: originalet, hur det tolkades, svaret som skickades och mottagningens granskning. */
function EmailOrigin({ need: n }: { need: Need }) {
  const { me, person, reviewEmail } = useStore();
  const m = n.viaEmail!;
  return (
    <details className="fold card" open={!!me?.isCoordinator && !m.reviewedBy}>
      <summary><span className="row" style={{ gap: 8 }}><Icon name="mail" size={18} /> Kom in med e-post från {m.from} {formatDate(m.receivedAt)}</span>{m.reviewedBy ? <span className="chip chip-good">Tolkningen granskad</span> : <span className="chip chip-wait">Tolkningen behöver granskas</span>}</summary>
      <div className="fold-body stack">
        <p className="small">Mejlet gjordes om till behovets frågor av {m.convertedBy === 'server' ? 'plattformens AI-stöd' : 'plattformens regler'}. Jämför med originalet. Ändra svaren i behovet om något blev fel, eller fråga avsändaren.</p>
        <div className="grid">
          <div className="stack" style={{ gap: 4 }}><p className="eyebrow">Originalet · {m.subject}</p><pre className="mail-reply" tabIndex={0} aria-label="Originalmejlet">{m.body}</pre></div>
          <div className="stack" style={{ gap: 4 }}><p className="eyebrow">Svaret som skickades</p><pre className="mail-reply" tabIndex={0} aria-label="Svaret som skickades">{m.reply}</pre></div>
        </div>
        {(n.additions ?? []).map((a) => <p key={a.at} className="small card card-tight"><b>Komplettering {a.via === 'epost' ? 'via e-post' : ''} {formatDate(a.at)}:</b> {a.text}</p>)}
        {me?.isCoordinator && !m.reviewedBy && <button className="btn btn-primary" style={{ alignSelf: 'flex-start' }} onClick={() => reviewEmail(n.id)}>Tolkningen stämmer</button>}
        {m.reviewedBy && <p className="xs muted">Granskad av {person(m.reviewedBy)?.name}.</p>}
      </div>
    </details>
  );
}

/** Demonstration: så ser aviseringen ut i e-post, och ett svar på den registreras som ett besked på frågan. */
function EmailNotice({ need: n, h }: { need: Need; h: Handover }) {
  const { me, person, emailReplyIn } = useStore();
  const [reply, setReply] = useState('');
  const mail = handoverEmail({ question: h.question, wantedAnswer: h.wantedAnswer, affects: h.affects, due: formatDate(h.due, true), fromName: person(h.fromId)?.name ?? 'Innovationsenheten', link: `${location.origin}${location.pathname}#/behov/${n.id}?till=mottagare&mal=ov-${h.id}`, needId: n.id, handoverId: h.id });
  return (
    <details className="fold card">
      <summary><span className="row" style={{ gap: 8 }}><Icon name="mail" size={18} /> Aviseringen i e-post, och svara direkt från den</span></summary>
      <div className="fold-body stack">
        <p className="xs muted">Simulerat. Så här ser mejlet ut. Ett svar på mejlet registreras som ditt besked, utan att du behöver logga in.</p>
        <p className="small"><b>Ämne:</b> {mail.subject}</p>
        <pre className="mail-reply" tabIndex={0} aria-label="Aviseringen">{mail.text}</pre>
        <div className="field"><label htmlFor={`epsvar-${h.id}`}>Ditt svar på mejlet</label><textarea id={`epsvar-${h.id}`} rows={3} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Till exempel: Ja, det går med befintligt system. Eller: Inte nu, tidigast i mars." /></div>
        <button className="btn btn-primary" style={{ alignSelf: 'flex-start' }} disabled={!reply.trim()} onClick={() => { if (emailReplyIn({ from: demoEmailOf(me!.name), subject: `Sv: ${mail.subject}`, body: reply })) setReply(''); }}>Skicka svaret (simulerat)</button>
      </div>
    </details>
  );
}
