// Samordning över tid: portföljgenomgången, kopplade behov och beslutet om ett behov.
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../store/StoreContext';
import { Icon } from './ui';
import { Tag } from './kit';
import {
  CHOICE_HELP, CHOICE_LABEL, decisionProblem, defaultReviewAt, latestDecision, linkSuggestions, portfolioItems, portfolioSummary, reviewOrder,
  type DecisionInput, type PortfolioItem,
} from '../domain/portfolio';
import { needText, similarNeeds, visibleInOverview, wordFor } from '../domain/insights';
import { coordinatorId } from '../domain/access';
import { formatDate, todayISO } from '../domain/util';
import type { Need, PortfolioChoice, PortfolioDecision } from '../domain/types';

const CHOICES: PortfolioChoice[] = ['driv', 'vanta', 'lamna'];

export function decisionText(d: PortfolioDecision, today = todayISO()): string {
  if (d.choice !== 'vanta') return CHOICE_LABEL[d.choice];
  return d.reviewAt && d.reviewAt <= today ? `Väntar, skulle prövas igen ${formatDate(d.reviewAt)} och står på tur i nästa genomgång` : `Väntar, prövas igen ${formatDate(d.reviewAt)}`;
}

type Filter = 'igen' | 'nya' | 'driv' | 'vanta' | 'alla';
const PAGE = 12;

/** Portföljgenomgången för stödteamet. */
export function PortfolioPanel() {
  const { db, person, savePortfolioReview } = useStore();
  const today = todayISO();
  const items = useMemo(() => reviewOrder(portfolioItems(db)), [db]);
  const sum = portfolioSummary(db);
  const [filter, setFilter] = useState<Filter>(sum.due > 0 ? 'igen' : 'nya');
  const [limit, setLimit] = useState(PAGE);
  const [draft, setDraft] = useState<Record<string, DecisionInput>>({});
  const [note, setNote] = useState('');
  const [tried, setTried] = useState(false);
  const all = items.filter((x) => filter === 'alla' ? true : filter === 'igen' ? x.due : filter === 'nya' ? x.undecided : x.last?.choice === filter);
  const shown = all.slice(0, limit);
  const decisions = Object.values(draft);
  const problems = Object.fromEntries(decisions.map((d) => [d.targetId, decisionProblem(d, today)]).filter(([, p]) => p));
  const after = items.filter((x) => (draft[x.id]?.choice ?? x.last?.choice) === 'driv').length;
  const set = (id: string, patch: Partial<DecisionInput>) => setDraft((d) => {
    const cur = d[id] ?? { targetId: id, choice: 'driv' as PortfolioChoice, reason: '' };
    const next = { ...cur, ...patch };
    if (next.choice === 'vanta' && !next.reviewAt) next.reviewAt = defaultReviewAt();
    return { ...d, [id]: next };
  });
  const save = () => {
    setTried(true);
    if (Object.keys(problems).length) return;
    if (savePortfolioReview(decisions, note)) { setDraft({}); setNote(''); setTried(false); }
  };
  const chips: [Filter, string, number][] = [['igen', 'Ska prövas igen', sum.due], ['nya', 'Aldrig prövade', sum.undecided], ['driv', 'Drivs vidare', sum.driv], ['vanta', 'Väntar', sum.vanta], ['alla', 'Alla', sum.items]];

  return (
    <div className="stack-lg" id="portfolj">
      <section className="card stack-sm">
        <h2 className="h3">Portföljen just nu</h2>
        <p className="small">
          {sum.items} behov och grupper är öppna. {sum.driv} drivs vidare och {sum.vanta} väntar.
          {sum.due > 0 && <> <b>{sum.due} ska prövas igen nu.</b></>}
          {sum.undecided > 0 && <> {sum.undecided} har aldrig prövats.</>}
          {sum.lamnade > 0 && <> {sum.lamnade} är lämnade till verksamheten.</>}
        </p>
        <p className="xs muted">
          Portföljen är behoven som har fått besked; nya behov tas om hand i inflödet först.{' '}
          {sum.lastReview ? <>Senaste genomgången {formatDate(sum.lastReview.at)} av {person(sum.lastReview.by)?.name ?? 'stödteamet'}. </> : 'Ingen genomgång är gjord ännu. '}
          Gör en genomgång ungefär en gång i kvartalet, och när något ska prövas igen. Kopplade behov prövas som ett.
        </p>
      </section>

      <LinkSuggestions />
      <Groups />

      <section className="stack" aria-labelledby="genomgang-h">
        <div className="row between" style={{ flexWrap: 'wrap', gap: 8 }}>
          <h2 className="h3" id="genomgang-h">Genomgång</h2>
          <div className="row" role="group" aria-label="Visa" style={{ gap: 6, flexWrap: 'wrap' }}>
            {chips.map(([k, l, c]) => <button key={k} className={`chip ${filter === k ? 'chip-on' : ''}`} aria-pressed={filter === k} onClick={() => { setFilter(k); setLimit(PAGE); }}>{l} ({c})</button>)}
          </div>
        </div>
        {shown.length === 0 && <p className="muted">{filter === 'igen' ? 'Inget behöver prövas igen just nu.' : filter === 'nya' ? 'Alla behov med besked har prövats minst en gång.' : 'Inga behov här.'}</p>}
        <ol className="stack" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {shown.map((x) => <ReviewRow key={x.id} item={x} draft={draft[x.id]} problem={tried ? problems[x.id] : undefined} set={(p) => set(x.id, p)} clear={() => setDraft((d) => { const n = { ...d }; delete n[x.id]; return n; })} />)}
        </ol>
        {all.length > shown.length && <div><button className="btn btn-small" onClick={() => setLimit(limit + PAGE)}>Visa {Math.min(PAGE, all.length - shown.length)} till av {all.length - shown.length}</button></div>}
      </section>

      {decisions.length > 0 && (
        <section className="card card-accent stack-sm portfolio-save" aria-labelledby="spara-h">
          <h2 className="h3" id="spara-h" style={{ margin: 0 }}>Spara genomgången</h2>
          <p className="small" style={{ margin: 0 }}>{decisions.length} {decisions.length === 1 ? 'beslut' : 'beslut'} i utkast: {CHOICES.map((c) => `${decisions.filter((d) => d.choice === c).length} ${CHOICE_LABEL[c].toLowerCase()}`).join(', ')}. Efter genomgången drivs {after} vidare.</p>
          {tried && Object.keys(problems).length > 0 && <p className="small card card-tight card-wait" role="alert" style={{ margin: 0 }}>{Object.keys(problems).length} beslut saknar något. Se markeringarna ovan.</p>}
          <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <input className="input" id="genomgang-not" aria-label="Anteckning för genomgången, till exempel vilka som var med (valfri)" style={{ flex: '1 1 260px' }} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Anteckning, till exempel vilka som var med (valfri)" />
            <button className="btn btn-primary" onClick={save} title="Den som äger varje behov får beslutet och skälet som notis. Beslutet syns också i behovet."><Icon name="check" size={16} /> Spara och ge besked</button>
            <button className="btn" onClick={() => { setDraft({}); setTried(false); }}>Rensa</button>
          </div>
        </section>
      )}

      <History />
    </div>
  );
}

function ReviewRow({ item: x, draft, problem, set, clear }: { item: PortfolioItem; draft?: DecisionInput; problem?: string; set: (p: Partial<DecisionInput>) => void; clear: () => void }) {
  const { person } = useStore();
  const id = `pr-${x.id}`;
  const coords = [...new Set(x.needs.map((n) => coordinatorId(n)).filter(Boolean) as string[])].map((p) => person(p)?.name).filter(Boolean);
  return (
    <li className={`card card-tight stack-sm portfolio-row ${x.due ? 'is-due' : ''}`} data-item={x.id}>
      <div className="row between" style={{ flexWrap: 'wrap', gap: 8, alignItems: 'flex-start' }}>
        <div style={{ flex: '1 1 320px' }}>
          {x.kind === 'group' && <span className="eyebrow" style={{ fontSize: 12 }}><Icon name="link" size={14} /> Grupp med {x.needs.length} behov</span>}
          <h3 className="h4" style={{ margin: '2px 0' }}>{x.kind === 'need' ? <Link to={`/behov/${x.id}`}>{x.title}</Link> : x.title}</h3>
          {x.kind === 'group' && <ul className="xs" style={{ margin: '2px 0 0', paddingLeft: 18 }}>{x.needs.map((n) => <li key={n.id}><Link to={`/behov/${n.id}`}>{n.title}</Link> <span className="muted">· {n.unit}</span></li>)}</ul>}
          <div className="row" style={{ gap: 6, marginTop: 6, flexWrap: 'wrap' }}>{x.units.slice(0, 3).map((u) => <Tag key={u} value={u} />)}{x.units.length > 3 && <span className="xs muted">+{x.units.length - 3}</span>}</div>
        </div>
        <div className="xs muted" style={{ textAlign: 'right', minWidth: 150 }}>
          <div>{x.step}</div>
          <div>{x.waitedDays} dagar sedan inskick</div>
          <div>{coords.length ? `Samordnas av ${coords.join(', ')}` : 'Ingen samordnare ännu'}</div>
        </div>
      </div>
      <p className="small" style={{ margin: 0 }}>
        {x.last ? <><b>Förra beslutet:</b> {decisionText(x.last)} ({formatDate(x.last.at)}){x.last.reason && <>. {x.last.reason}</>}</> : <span className="muted">Inte prövat i någon genomgång ännu.</span>}
        {x.due && <span className="chip chip-late" style={{ marginLeft: 8 }}>Dags att pröva igen</span>}
      </p>
      <fieldset className="stack-xs" style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="xs"><b>Beslut nu</b></legend>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          {CHOICES.map((c) => (
            <button key={c} type="button" className={`btn btn-small ${draft?.choice === c ? 'btn-primary' : ''}`} aria-pressed={draft?.choice === c} title={CHOICE_HELP[c]} onClick={() => set({ choice: c })}>{CHOICE_LABEL[c]}</button>
          ))}
          {draft && <button type="button" className="btn btn-small btn-ghost" onClick={clear}>Inget beslut nu</button>}
        </div>
        {draft && (
          <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <label className="stack-xs" style={{ flex: '1 1 300px' }}><span className="xs">{draft.choice === 'driv' ? 'Kommentar (valfri)' : 'Varför? Verksamheten får läsa det'}</span>
              <input className="input" id={`${id}-skal`} value={draft.reason} onChange={(e) => set({ reason: e.target.value })} aria-invalid={!!problem} placeholder={draft.choice === 'vanta' ? 'Till exempel: kapaciteten går till tidboken fram till mars' : draft.choice === 'lamna' ? 'Till exempel: verksamheten har det de behöver för att fortsätta själv' : ''} /></label>
            {draft.choice === 'vanta' && <label className="stack-xs"><span className="xs">Pröva igen</span><input className="input" type="date" id={`${id}-datum`} value={draft.reviewAt ?? ''} onChange={(e) => set({ reviewAt: e.target.value })} /></label>}
          </div>
        )}
        {problem && <p className="xs" role="alert" style={{ color: 'var(--danger, #a4262c)', margin: 0 }}>{problem}</p>}
      </fieldset>
    </li>
  );
}

/** Förslag på liknande behov att koppla ihop. */
function LinkSuggestions() {
  const { db, linkNeeds } = useStore();
  const all = useMemo(() => linkSuggestions(db), [db]);
  const [hidden, setHidden] = useState<string[]>([]);
  const list = all.filter((s) => !hidden.includes(s.needIds.join(','))).slice(0, 3);
  if (!list.length) return null;
  return (
    <section className="stack" aria-labelledby="koppla-h">
      <h2 className="h3" id="koppla-h">Liknande behov att koppla ihop</h2>
      <p className="small muted">Behov från olika verksamheter som liknar varandra. Kopplade behov prövas som ett, och de ansvariga får veta att de kan prata med varandra.</p>
      {list.map((s) => <Suggestion key={s.needIds.join(',')} s={s} hide={() => setHidden((h) => [...h, s.needIds.join(',')])} link={linkNeeds} />)}
    </section>
  );
}

function Suggestion({ s, hide, link }: { s: { needIds: string[]; title: string; seen: string }; hide: () => void; link: (ids: string[], t: string, r: string) => boolean }) {
  const { db } = useStore();
  const needs = s.needIds.map((id) => db.needs.find((n) => n.id === id)!).filter(Boolean);
  const [pick, setPick] = useState<string[]>(s.needIds);
  const [title, setTitle] = useState(needs[0]?.theme ? `${needs[0].theme}: ${needs[0].title}` : '');
  return (
    <article className="card card-tight stack-sm link-suggestion">
      <p className="small" style={{ margin: 0 }}><b>{s.title}.</b> {s.seen}</p>
      <ul className="stack-xs" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
        {needs.slice(0, 8).map((n) => (
          <li key={n.id}><label className="row" style={{ gap: 8 }}><input type="checkbox" checked={pick.includes(n.id)} onChange={(e) => setPick(e.target.checked ? [...pick, n.id] : pick.filter((x) => x !== n.id))} />
            <span className="small"><Link to={`/behov/${n.id}`}>{n.title}</Link> <span className="muted">· {n.unit}</span></span></label></li>
        ))}
        {needs.length > 8 && <li className="xs muted">och {needs.length - 8} till, som också kopplas om de är markerade</li>}
      </ul>
      <label className="stack-xs"><span className="xs">Namn på gruppen, till exempel det gemensamma problemet</span><input className="input" value={title} onChange={(e) => setTitle(e.target.value)} /></label>
      <div className="row" style={{ gap: 8 }}>
        <button className="btn btn-small btn-primary" disabled={pick.length < 2 || title.trim().length < 3} onClick={() => { if (link(pick, title, s.seen)) hide(); }}><Icon name="link" size={14} /> Koppla ihop {pick.length}</button>
        <button className="btn btn-small btn-ghost" onClick={hide}>Inte nu</button>
      </div>
    </article>
  );
}

function Groups() {
  const { db, person, unlinkNeed } = useStore();
  const groups = (db.needGroups ?? []).filter((g) => g.needIds.length >= 2);
  if (!groups.length) return null;
  return (
    <section className="stack" aria-labelledby="grupper-h">
      <h2 className="h3" id="grupper-h">Kopplade behov ({groups.length})</h2>
      <div className="grid-2">
        {groups.map((g) => (
          <article key={g.id} className="card card-tight stack-xs" data-group={g.id}>
            <b>{g.title}</b>
            <span className="xs muted">Kopplade {formatDate(g.at)} av {person(g.createdBy)?.name ?? 'stödteamet'}</span>
            <ul className="stack-xs" style={{ listStyle: 'none', padding: 0, margin: '4px 0 0' }}>
              {g.needIds.map((id) => { const n = db.needs.find((x) => x.id === id); if (!n) return null; return (
                <li key={id} className="row between small" style={{ flexWrap: 'nowrap', alignItems: 'flex-start', gap: 8 }}><span><Link to={`/behov/${id}`}>{n.title}</Link> <span className="muted">· {n.unit}{n.status === 'avslutad' ? ' · avslutat' : ''}</span></span>
                  <button className="btn btn-small btn-ghost" aria-label={`Ta bort ${n.title} ur gruppen`} onClick={() => unlinkNeed(g.id, id)}>×</button></li>); })}
            </ul>
          </article>
        ))}
      </div>
    </section>
  );
}

function History() {
  const { db, person } = useStore();
  const reviews = [...(db.portfolioReviews ?? [])].sort((a, b) => b.at.localeCompare(a.at));
  if (!reviews.length) return null;
  return (
    <section className="stack" aria-labelledby="tidigare-h">
      <h2 className="h3" id="tidigare-h">Tidigare genomgångar</h2>
      {reviews.map((r) => (
        <details key={r.id} className="card card-tight">
          <summary><b>{formatDate(r.at, true)}</b> · {person(r.by)?.name ?? 'Stödteamet'} · {CHOICES.map((c) => `${r.items.filter((i) => i.choice === c).length} ${CHOICE_LABEL[c].toLowerCase()}`).join(', ')}{r.note && <> · <span className="muted">{r.note}</span></>}</summary>
          <ul className="stack-xs small" style={{ marginTop: 8 }}>
            {r.items.map((i) => <li key={i.targetId}><b>{i.title}</b>: {i.choice === 'vanta' ? `väntar till ${formatDate(i.reviewAt)}` : CHOICE_LABEL[i.choice].toLowerCase()}{i.reason && <>. {i.reason}</>}</li>)}
          </ul>
        </details>
      ))}
    </section>
  );
}

/** I behovet: portföljbeslutet, kopplade behov och förslag att koppla ihop. */
export function NeedCoordination({ need: n }: { need: Need }) {
  const { db, me, person, linkNeeds, unlinkNeed } = useStore();
  const group = (db.needGroups ?? []).find((g) => g.id === n.groupId);
  const sim = similarNeeds(n, db.needs).filter((x) => !group?.needIds.includes(x.need.id));
  const last = latestDecision(n);
  const [pick, setPick] = useState<string[]>([]);
  const coord = person(coordinatorId(n) ?? db.people.find((p) => p.isCoordinator)?.id);
  if (!group && !sim.length && !last) return null;
  const others = group ? group.needIds.filter((id) => id !== n.id).map((id) => db.needs.find((x) => x.id === id)).filter(Boolean) as Need[] : [];
  return (
    <section className="card card-tight stack" aria-labelledby="liknande" id="samordning-behov">
      <div className="row" style={{ gap: 8 }}><Icon name="link" size={20} color="var(--action)" /><h2 id="liknande" className="h2" style={{ fontSize: 17 }}>Samordning med andra behov</h2></div>
      {last && (
        <p className={`small portfolio-decision is-${last.choice}`} style={{ margin: 0 }}>
          <b>Portföljbeslut {formatDate(last.at)}:</b> {decisionText(last)}.{last.reason && <> {last.reason}</>}
          {last.choice === 'lamna' && <> Ni kan arbeta vidare själva och väcka behovet igen om något ändras.</>}
        </p>
      )}
      {group && (
        <div className="stack-xs">
          <p className="small" style={{ margin: 0 }}>Kopplat ihop med {others.length} liknande {others.length === 1 ? 'behov' : 'behov'} i <b>{group.title}</b>. Ni prövas tillsammans i portföljgenomgången.</p>
          <ul className="stack-xs small" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            {others.map((o) => <li key={o.id} className="row between"><span>{visibleInOverview(o, me) ? <Link to={`/behov/${o.id}`}>{o.title}</Link> : <>Ett behov i {o.unit}</>}</span>
              {me?.isCoordinator && <button className="btn btn-small btn-ghost" onClick={() => unlinkNeed(group.id, o.id)} aria-label={`Ta bort ${o.title} ur gruppen`}>×</button>}</li>)}
          </ul>
        </div>
      )}
      {sim.length > 0 && (
        <div className="stack-xs">
          <p className="small" style={{ margin: 0 }}><b>Liknande behov</b></p>
          <ul className="stack-xs small" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {sim.map(({ need: o, shared }) => (
              <li key={o.id} className="row between">
                <span className="row" style={{ gap: 8 }}>
                  {me?.isCoordinator && o.status !== 'avslutad' && n.status !== 'avslutad' && <input type="checkbox" aria-label={`Koppla ihop med ${o.title}`} checked={pick.includes(o.id)} onChange={(e) => setPick(e.target.checked ? [...pick, o.id] : pick.filter((x) => x !== o.id))} />}
                  <span>{visibleInOverview(o, me) ? <Link to={`/behov/${o.id}`}>{o.title}</Link> : <>Ett behov i {o.unit}</>}{o.assignment?.nextTimeAnswer && <span className="chip chip-good" style={{ marginLeft: 8 }}>Har en lärdom</span>}</span>
                </span>
                <span className="xs muted">gemensamt: {shared.slice(0, 3).map((w) => wordFor(w, [needText(n), needText(o)])).join(', ')}</span>
              </li>
            ))}
          </ul>
          {me?.isCoordinator
            ? <div><button className="btn btn-small" disabled={!pick.length} onClick={() => { if (linkNeeds([n.id, ...pick, ...(group?.needIds ?? [])], group?.title ?? `${n.theme ? `${n.theme}: ` : ''}${n.title}`, 'Kopplade från behovet')) setPick([]); }}><Icon name="link" size={14} /> Koppla ihop {pick.length ? pick.length + 1 : ''}</button></div>
            : <p className="xs muted" style={{ margin: 0 }}>{coord?.name ?? 'Samordnaren'} kan koppla ihop er om ni vill.</p>}
        </div>
      )}
    </section>
  );
}
