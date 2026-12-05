import { Link } from 'react-router-dom';
import { StepLearning } from '../components/StepLearning';
import type { ReactNode } from 'react';
import { useStore } from '../store/StoreContext';
import { accessTo, roleOf } from '../domain/access';
import { situation } from '../domain/situation';
import { formatDateTime } from '../domain/util';
import { Empty, HandoverChip, Icon, TipCard } from '../components/ui';
import { TodayNav } from '../components/SubNav';
import { LENS_LABEL, answerSuggestion, lensFor, pendingSuggestions } from '../domain/adapt';
import { networkGoal } from '../domain/engagement';
import { learningPaths, nextStep } from '../domain/learning';
import { actionHref, allActions, orderActions, type Action } from '../domain/actions';
import { signals, STAGES, stageOf } from '../domain/insights';
import { risksFor } from '../domain/risks';
import { Exercise } from './Learning';
import type { RoleLens } from '../domain/types';
import { canSeeOverview } from '../domain/org';
import { canDecideObstacle, obstacleForvaltning } from '../domain/coordination';
import { Tag, MedalSvg } from '../components/kit';
import { TIER_LABEL, medalsFor, unseen } from '../domain/achievements';

/** En ny medalj visas en gång i Idag, med länk till alla medaljer. */
function NewMedal() {
  const { db, me, prefs } = useStore();
  if (!me || !prefs.gamification) return null;
  const fresh = unseen(medalsFor(db, me.id, prefs), prefs)[0];
  if (!fresh) return null;
  return (
    <Link to="/medaljer" className="card card-tight card-link row" style={{ gap: 12, flexWrap: 'nowrap' }} aria-label={`Ny medalj: ${fresh.def.name}, ${TIER_LABEL[fresh.tier]}`}>
      <MedalSvg tier={fresh.tier} icon={fresh.def.icon} size={44} />
      <span className="stack" style={{ gap: 2 }}><span className="eyebrow">Ny medalj</span><b>{fresh.def.name} · {TIER_LABEL[fresh.tier]}</b><span className="xs muted">{fresh.def.why}</span></span>
    </Link>
  );
}


export default function Today() {
  const { db, me, person, deviceDrafts, markRead, prefs } = useStore();
  if (!me) {
    return (
      <div className="page page-narrow stack">
        <h1 className="h1">Logga in för att se det som väntar på dig</h1>
        <p className="lead">Välj en roll under Prova en roll uppe till höger. Det här är en demonstration, så ingen inloggning krävs.</p>
      </div>
    );
  }

  const lens = lensFor(db, me.id, prefs);
  const actions = allActions(db, me.id);
  const { waiting, mine, first } = orderActions(actions, lens);
  const rest = waiting.filter((a) => a !== first);
  const mineRest = mine.filter((a) => a !== first);
  const href = actionHref;
  const myNeeds = db.needs.filter((n) => { const a = accessTo(n, me.id); return a.kind === 'deltagare' || a.kind === 'forfattare'; });
  // Automatiska påminnelser samlas på en rad, så att de inte tränger undan det andra har gjort.
  const mineEv = db.events.filter((e) => e.notify.includes(me.id));
  const reminders = mineEv.filter((e) => e.kind === 'paminnelse' && !e.read.includes(me.id)).reverse();
  const news = (reminders.length > 3 ? mineEv.filter((e) => e.kind !== 'paminnelse') : mineEv).slice(-8).reverse();
  const unread = news.filter((e) => !e.read.includes(me.id)).length + (reminders.length > 3 ? reminders.length : 0);
  const tone = { action: 'chip-action', progress: 'chip-progress', wait: 'chip-wait' } as const;

  const total = waiting.length + mine.length;
  // Förvaltningsledning och politik börjar i det som kräver ställningstagande, inte i en tom lista.
  const leadership = ['direktor', 'politiker', 'politiskt_stod'].includes(me.level ?? '');
  return (
    <div className="page stack-lg">
      <TodayNav />
      <div>
        <h1 className="h1">Hej {me.name.split(' ')[0]}</h1>
        <p className="lead" style={{ marginTop: 6 }}>
          {total === 0 ? 'Inget väntar på dig just nu.' : total === 1 ? 'En sak väntar på dig.' : `${total} saker väntar på dig.`}
        </p>
        <p className="xs muted" style={{ marginTop: 4 }}>Din startsida visar {LENS_LABEL[lens].focus.toLowerCase()}. <Link to="/profil">Ändra</Link></p>
      </div>
      <div className="split">
        <div className="main stack-lg">
          {first ? (
            <section aria-labelledby="forst" className="stack">
              <h2 id="forst" className="sr-only">Gör först</h2>
              <Link to={href(first)} className="card card-link first-action">
                <span className="eyebrow" style={{ color: '#A9C4E6' }}>Gör först · {first.kind}</span>
                <span className="first-title">{first.title}</span>
                <span className="small" style={{ color: '#D5DEE8' }}>{first.meta}</span>
                {first.detail && <span className="small" style={{ color: '#fff' }}>{first.detail}</span>}
                {first.unlocks && <span className="small first-why"><b>Därför först:</b> {first.unlocks}</span>}
                <span className="btn" style={{ alignSelf: 'flex-start', marginTop: 6 }}>Gå dit och gör det <Icon name="arrow" size={18} /></span>
              </Link>
              {first.needId && (() => { const fn = db.needs.find((x) => x.id === first.needId); return fn ? <StepLearning need={fn} compact /> : null; })()}
            </section>
          ) : !leadership && <Empty>Inget väntar på dig. <Link to="/larande">Se din lärresa</Link></Empty>}

          {leadership && <LeadershipPanel />}

          {rest.length > 0 && (
            <Section title={lens === 'chef' ? 'Det här behöver du avgöra' : 'Behöver ditt svar'}>
              {rest.map((w) => (
                <Link key={w.key} to={href(w)} className="card card-tight card-link">
                  <div className="row"><span className={`chip ${tone[w.tone]}`}>{w.kind}</span></div>
                  <p style={{ fontWeight: 600, fontSize: 17, marginTop: 8 }}>{w.title}</p>
                  <p className="small muted" style={{ marginTop: 4 }}>{w.meta}</p>
                  {w.waitsFor && <p className="xs" style={{ marginTop: 4, color: 'var(--wait-ink)' }}><b>Gör efter:</b> {w.waitsFor}</p>}
                </Link>
              ))}
            </Section>
          )}

          <Section title="Dina åtaganden">
            {mineRest.length === 0 ? <Empty>{mine.length ? 'Det enda åtagandet ligger överst.' : 'Du har inga öppna åtaganden.'}</Empty> : mineRest.map((a) => (
              <Link key={a.key} to={href(a)} className="card card-tight card-link row between">
                <div><p className="xs" style={{ fontWeight: 600, color: 'var(--action-ink)' }}>{a.kind}</p><p style={{ fontWeight: 600 }}>{a.title}</p>{a.detail && <p className="small">{a.detail}</p>}<p className="small muted">{a.meta}</p></div>
              </Link>
            ))}
          </Section>

          <Section title="Dina pågående behov">
            <div className="grid">
              {myNeeds.filter((n) => n.status !== 'avslutad').slice(0, 4).map((n) => (
                <Link key={n.id} to={n.status === 'utkast' ? `/guide/${n.id}` : `/behov/${n.id}`} className="card card-tight card-link stack" style={{ gap: 8, ...(n.status === 'utkast' ? { borderStyle: 'dashed' } : {}) }}>
                  <span className="eyebrow">{situation(n)}</span>
                  <b>{n.title}</b>
                  <span className="row" style={{ gap: 4 }}>{n.status === 'utkast' ? <span className="xs muted">{n.authorId === me.id ? 'Bara du ser det här' : `Delat med dig av ${person(n.authorId)?.name}`}</span> : <><Tag value={n.unit} />{n.theme && <Tag value={n.theme} />}</>}</span>
                </Link>
              ))}
              {deviceDrafts.map((n) => (
                <Link key={n.id} to={`/guide/${n.id}`} className="card card-tight card-link" style={{ borderStyle: 'dashed' }}>
                  <p className="eyebrow">Utkast på den här enheten</p>
                  <p style={{ fontWeight: 600, marginTop: 6 }}>{n.title || 'Nytt behov'}</p>
                  <p className="small muted" style={{ marginTop: 6 }}>Öppna för att flytta det till ditt konto</p>
                </Link>
              ))}
            </div>
            <div className="row"><Link to="/behov" className="link-tertiary">Alla dina behov ({myNeeds.length}) <Icon name="arrow" size={14} /></Link><Link to="/guide?ny=1" className="link-tertiary"><Icon name="plus" size={14} /> Beskriv ett nytt behov</Link></div>
          </Section>

          <div className="grid" style={{ alignItems: 'start' }}>
            <section className="card card-tight" aria-labelledby="nytt">
              <div className="row between">
                <h2 id="nytt" className="h2" style={{ fontSize: 17 }}>Sedan sist</h2>
                {unread > 0 && <button className="btn btn-small" onClick={() => markRead()}>Markera som läst</button>}
              </div>
              <ul className="stack small" style={{ listStyle: 'none', padding: 0, margin: '12px 0 0' }}>
                {news.length === 0 && reminders.length <= 3 && <li className="muted">Inga notiser ännu.</li>}
                {reminders.length > 3 && (
                  <li className="reminder-group">
                    <b><Icon name="bell" size={14} /> {reminders.length} påminnelser om sådant som passerat sitt datum</b>
                    <ul className="xs" style={{ margin: '4px 0 0', paddingLeft: 18, fontWeight: 400 }}>{reminders.slice(0, 3).map((e) => <li key={e.id}><Link to={e.href ?? `/behov/${e.needId}`}>{e.text}</Link></li>)}</ul>
                    <Link to={me.isCoordinator ? '/samordning/paminn' : '/behov'} className="xs">{me.isCoordinator ? 'Se alla under Påminnelser' : 'Se det som väntar på dig'} →</Link>
                  </li>
                )}
                {prefs.digest !== 'direkt' && news.length > 0 && <li className="xs muted">Samlat {prefs.digest === 'dagligen' ? 'per dag' : 'per vecka'}, enligt ditt val i profilen.</li>}
                {news.map((e, i) => (
                  <li key={e.id} style={{ fontWeight: e.read.includes(me.id) ? 400 : 600 }}>
                    {prefs.digest !== 'direkt' && (i === 0 || groupKey(news[i - 1].at, prefs.digest) !== groupKey(e.at, prefs.digest)) && <div className="xs muted" style={{ fontWeight: 700, marginBottom: 4 }}>{groupKey(e.at, prefs.digest)}</div>}
                    <Link to={e.href ?? `/behov/${e.needId}`} style={{ color: 'inherit', textDecoration: 'none' }}>{e.text}</Link>
                    <div className="xs muted">{formatDateTime(e.at)}</div>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>

        <aside className="side stack">
          <LensWidget lens={lens} />
          {db.needs.filter((n) => roleOf(n, me.id) && n.status !== 'avslutad' && n.handovers.some((h) => h.toId !== me.id && ['skickad', 'bekraftad', 'inte_nu'].includes(h.status))).slice(0, 2).map((n) => (
            <section key={n.id} className="card card-tight stack" aria-label="Överlämningar du följer">
              <p className="eyebrow">Väntar på andra · {n.title}</p>
              {n.handovers.filter((h) => ['skickad', 'bekraftad', 'inte_nu'].includes(h.status)).map((h) => <div key={h.id} className="stack" style={{ gap: 4 }}><span className="small">{h.question}</span><HandoverChip h={h} explain={false} /></div>)}
            </section>
          ))}
          {/* Tips, övning, medaljer och frågor om inställningar samlas här, så att de inte konkurrerar med det som ska göras. */}
          <details className="fold card card-tight for-you">
            <summary><span className="row" style={{ gap: 8 }}><Icon name="bulb" size={16} /> För dig: tips, övning och lärande</span></summary>
            <div className="fold-body stack">
              {first?.topic && TOPIC_METHOD[first.topic] && <TipCard methodId={TOPIC_METHOD[first.topic]!} context={`idag-${first.topic}`} />}
              <Exercise compact topic={first?.topic} />
              <NewMedal />
              <Suggestions />
              <Link to="/larande" className="small">Mitt lärande →</Link>
            </div>
          </details>
        </aside>
      </div>
    </div>
  );
}

function groupKey(iso: string, digest: string): string {
  const d = new Date(iso);
  if (digest === 'veckovis') {
    const monday = new Date(d); monday.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return `Veckan från ${monday.getDate()}/${monday.getMonth() + 1}`;
  }
  return d.toLocaleDateString('sv-SE', { weekday: 'long', day: 'numeric', month: 'long' });
}

/** Samtycke och förslag. Verktyget frågar, det ändrar aldrig något i tysthet. */
function Suggestions() {
  const { prefs, setPrefs } = useStore();
  if (prefs.learningConsent === 'ej_tillfragad') {
    return (
      <section className="card card-tight card-tint stack" aria-label="Inlärning">
        <p className="eyebrow" style={{ color: 'var(--action-ink)' }}>En fråga till dig</p>
        <p className="small" style={{ fontWeight: 600 }}>Får verktyget lära sig vilka vyer du föredrar och föreslå ändringar?</p>
        <p className="xs muted">Det ändrar aldrig något utan att fråga, tolkar inga känslor och syns aldrig för chefer. Du kan ändra dig i profilen.</p>
        <div className="row"><button className="btn btn-small btn-primary" onClick={() => setPrefs({ learningConsent: 'ja' })}>Ja</button><button className="btn btn-small" onClick={() => setPrefs({ learningConsent: 'nej' })}>Nej tack</button><Link to="/profil" className="small">Läs mer</Link></div>
      </section>
    );
  }
  const s = pendingSuggestions(prefs)[0];
  if (!s) return null;
  return (
    <section className="card card-tight card-tint stack" aria-label="Förslag">
      <p className="eyebrow" style={{ color: 'var(--action-ink)' }}>Förslag</p>
      <p className="small" style={{ fontWeight: 600 }}>{s.question}</p>
      <p className="xs muted">{s.because}</p>
      <div className="row"><button className="btn btn-small btn-primary" onClick={() => setPrefs(answerSuggestion(prefs, s.id, true))}>Ja</button><button className="btn btn-small" onClick={() => setPrefs(answerSuggestion(prefs, s.id, false))}>Nej tack</button></div>
    </section>
  );
}

const TOPIC_METHOD: Partial<Record<NonNullable<Action['topic']>, string>> = { test: 'test', aterblick: 'beslutsanteckning', intervju: 'intervju', beslut: 'beslutsanteckning', infor: 'oversikt', overlamning: 'omdaplan' };

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section className="stack" aria-label={title}><h2 className="h2">{title}</h2>{children}</section>;
}

/** Det som är mest användbart för personens roll, högst upp i sidofältet. */
function LensWidget({ lens }: { lens: RoleLens }) {
  const { db, me, prefs } = useStore();
  if (!me) return null;
  if (lens === 'samordnare') {
    const sigs = signals(db);
    const risks = db.needs.flatMap((n) => risksFor(n));
    return (
      <section className="card card-tight stack" aria-label="Läget">
        <p className="eyebrow">Läget i portföljen</p>
        <Link to="/samordning" className="row between card-link" style={{ border: 0, padding: 0 }}><span>Frågor som behöver besked</span><b style={{ fontSize: 22 }}>{risks.length}</b></Link>
        <Link to="/oversikt/signaler" className="row between card-link" style={{ border: 0, padding: 0 }}><span>Signaler att titta på</span><b style={{ fontSize: 22 }}>{sigs.length}</b></Link>
        {sigs[0] && <p className="small"><Icon name="spark" size={16} /> {sigs[0].title}</p>}
        {prefs.gamification && (() => { const g = networkGoal(db); return <p className={`small chip ${g.met ? 'chip-good' : 'chip-wait'}`} style={{ alignSelf: 'flex-start', whiteSpace: 'normal' }}>Vårt gemensamma mål: {g.text.toLowerCase()}. {g.met ? 'Uppfyllt just nu.' : `${g.late} står över tiden.`}</p>; })()}
      </section>
    );
  }
  if (lens === 'chef') {
    const mine = db.needs.filter((n) => n.participants.some((p) => p.personId === me.id && p.role === 'helhetsagare') && n.status !== 'avslutad');
    if (!mine.length) return null;
    return (
      <section className="card card-tight stack" aria-label="Dina behov">
        <p className="eyebrow">Det här pågår i ditt team</p>
        <p className="xs muted" style={{ marginTop: -4 }}>Inget här väntar på ditt beslut. Det som gör det står till vänster.</p>
        {mine.map((n) => {
          const i = STAGES.findIndex((s) => s.id === stageOf(n));
          const offPath = i >= 5;
          return (
            <Link key={n.id} to={`/behov/${n.id}`} className="stack" style={{ gap: 4, textDecoration: 'none', color: 'inherit' }}>
              <span className="small" style={{ fontWeight: 600 }}>{n.title}</span>
              {!offPath && <span className="dots" role="img" aria-label={`${STAGES[i].label}, steg ${i + 1} av 5`}>{STAGES.slice(0, 5).map((s, j) => <span key={s.id} className={j <= i ? 'on' : ''} />)}</span>}
              <span className="xs muted">{STAGES[i].label}{risksFor(n).length ? ' · något behöver besked' : ''}</span>
              {n.assignment?.capabilityStatus && (() => { const xs = Object.values(n.assignment!.capabilityStatus!); const self = xs.filter((x) => x.state === 'sjalva').length; return <span className="xs">Klarar själva: {self} av {xs.length} förmågor</span>; })()}
            </Link>
          );
        })}
        {canSeeOverview(me) && <Link to="/oversikt" className="small">Hela landskapet</Link>}
      </section>
    );
  }
  if (lens === 'specialist') {
    const mine = db.needs.flatMap((n) => n.handovers.filter((h) => h.toId === me.id));
    const open = mine.filter((h) => ['skickad', 'bekraftad'].includes(h.status)).length;
    const answered = mine.filter((h) => h.history.some((e) => e.by === me.id && e.action !== 'skickad'));
    const inTime = answered.filter((h) => h.history.find((e) => e.by === me.id && e.action !== 'skickad')!.at.slice(0, 10) <= h.due);
    return (
      <section className="card card-tight stack" aria-label="Dina svar">
        <p className="eyebrow">Frågor till dig</p>
        <p><b style={{ fontSize: 22 }}>{open}</b> <span className="small">öppna</span></p>
        <p className="small">{answered.length ? `${inTime.length} av ${answered.length} besvarade före fristen.` : 'Inga besvarade ännu.'}</p>
        <p className="xs muted">Bara du ser det här. Svara ”inte nu” med ett datum om du inte hinner.</p>
      </section>
    );
  }
  const next = nextStep(learningPaths(db, me.id, prefs), lens);
  if (!next || !prefs.gamification) return null;
  return (
    <section className="card card-tight stack" aria-label="Nästa steg i lärresan">
      <p className="eyebrow">Nästa steg i din lärresa</p>
      <p style={{ fontWeight: 600 }}>{next.step.text}</p>
      <p className="small muted">{next.step.how}</p>
      <Link to="/larande" className="small">Hela lärresan</Link>
    </section>
  );
}

/** Startsidan för förvaltningsledning och politik: det som kräver ett ställningstagande, återkommande hinder och vad verksamheterna har lärt sig. */
function LeadershipPanel() {
  const { db, me, person } = useStore();
  if (!me) return null;
  const political = me.level === 'politiker' || me.level === 'politiskt_stod';
  const open = (db.obstacles ?? []).filter((o) => o.status !== 'lost' && !o.decision);
  const mineToDecide = open.filter((o) => canDecideObstacle(db, o, me.id));
  const atMyLevel = political ? open.filter((o) => o.level === 'regionledning') : open.filter((o) => !canDecideObstacle(db, o, me.id) && (o.forvaltningId ?? obstacleForvaltning(db, o)) === me.forvaltningId);
  const challenges = (db.challenges ?? []).filter((c) => c.by === me.id);
  const learned = db.needs.flatMap((n) => n.decisions.filter((d) => d.saw && d.changed).map((d) => ({ n, d }))).sort((a, b) => b.d.at.localeCompare(a.d.at)).slice(0, 3);
  return (
    <section className="stack" aria-labelledby="ledning-h">
      <div>
        <h2 id="ledning-h" className="h2">{political ? 'Det som kan behöva ett politiskt ställningstagande' : 'Det som kräver ditt ställningstagande'}</h2>
        <p className="small muted">Från <Link to="/oversikt">Översikt</Link>. Enskilda behov sköts i verksamheterna. Här ser du det som går över flera.</p>
      </div>
      <div className="grid">
        <Link to="/oversikt/hinder" className="card card-link stack" style={{ gap: 6 }}>
          <span className="eyebrow">{political ? 'Hinder på regionnivå' : 'Hinder du beslutar om'}</span>
          <b style={{ fontSize: 28 }}>{political ? atMyLevel.length : mineToDecide.length}</b>
          <span className="small">{political ? 'Hinder som regionledningen beslutar om. Du kan följa dem och begära komplettering.' : mineToDecide.length ? 'Du har mandat att besluta om dem.' : 'Inga hinder väntar på ditt beslut.'}</span>
        </Link>
        {!political && (
          <Link to="/oversikt/hinder" className="card card-link stack" style={{ gap: 6 }}>
            <span className="eyebrow">Hinder i din förvaltning</span>
            <b style={{ fontSize: 28 }}>{atMyLevel.length}</b>
            <span className="small">Som andra beslutar om men som berör era verksamheter.</span>
          </Link>
        )}
        <Link to="/framsyn" className="card card-link stack" style={{ gap: 6 }}>
          <span className="eyebrow">Dina utmaningsfrågor</span>
          <b style={{ fontSize: 28 }}>{challenges.length}</b>
          <span className="small">{challenges.length ? 'Se vad verksamheterna har svarat och prövat.' : 'Ställ en fråga som verksamheterna kan pröva idéer mot.'}</span>
        </Link>
      </div>
      {learned.length > 0 && (
        <section className="card stack" aria-labelledby="lart-h">
          <h3 id="lart-h" className="eyebrow">Det verksamheterna har lärt sig nyligen</h3>
          {learned.map(({ n, d }) => (
            <div key={d.id} className="stack" style={{ gap: 2 }}>
              <span className="small"><b>{n.unit}:</b> {d.saw}</span>
              <span className="xs muted">Det ändrade de: {d.changed} · {person(d.by)?.name}</span>
            </div>
          ))}
          <Link to="/fall" className="small">Alla fall och lärdomar</Link>
        </section>
      )}
    </section>
  );
}
