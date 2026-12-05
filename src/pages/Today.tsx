import { Link } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useStore } from '../store/StoreContext';
import { accessTo, ownerId, coordinatorId, roleOf } from '../domain/access';
import { isUnanswered } from '../domain/handover';
import { situation } from '../domain/situation';
import { formatDate, formatDateTime, isPast } from '../domain/util';
import { Empty, HandoverChip, Icon, TipCard } from '../components/ui';
import { LENS_LABEL, lensFor } from '../domain/adapt';
import { learningPaths, nextStep } from '../domain/learning';
import { signals, STAGES, stageOf } from '../domain/insights';
import { risksFor } from '../domain/risks';
import { Exercise } from './Learning';
import type { RoleLens } from '../domain/types';

interface Item { key: string; needId: string; kind: string; title: string; meta: string; tone: 'action' | 'progress' | 'wait' }

export default function Today() {
  const { db, me, person, deviceDrafts, markRead, prefs } = useStore();
  if (!me) {
    return (
      <div className="page page-narrow stack">
        <h1 className="h1">Logga in för att se det som väntar på dig</h1>
        <p className="lead">Välj en person uppe till höger. Det här är en demonstration, så ingen inloggning krävs.</p>
      </div>
    );
  }

  const waiting: Item[] = [];
  const mine: { needId: string; c: { id: string; what: string; due?: string; status: string } ; needTitle: string }[] = [];
  for (const n of db.needs) {
    const role = roleOf(n, me.id);
    for (const h of n.handovers) {
      if (h.toId === me.id && h.status === 'skickad') waiting.push({ key: h.id, needId: n.id, kind: 'Överlämning till dig', title: h.question, meta: `Från ${person(h.fromId)?.name} · svar önskas senast ${formatDate(h.due, true)}${isUnanswered(h) ? ' · fristen har passerat' : ''}`, tone: 'action' });
      if (h.toId === me.id && h.status === 'bekraftad') waiting.push({ key: h.id + 'b', needId: n.id, kind: 'Ditt besked', title: h.question, meta: `Du har lovat att svara senast ${formatDate(h.confirmedDue, true)} · svaret går till ${person(ownerId(n))?.name}`, tone: 'action' });
      if (h.fromId === me.id && (h.status === 'inte_nu' || h.status === 'inte_vi' || isUnanswered(h))) waiting.push({ key: h.id + 'r', needId: n.id, kind: 'Lämna besked vidare', title: h.question, meta: `${person(h.toId)?.name}: ${h.status === 'inte_nu' ? 'inte nu' : h.status === 'inte_vi' ? 'inte vi' : 'inget svar'}`, tone: 'wait' });
      if (h.status === 'tillbakalamnad' && !h.ownerChoice && ownerId(n) === me.id) waiting.push({ key: h.id + 'v', needId: n.id, kind: 'Välj hur ni går vidare', title: h.question, meta: h.returnText ?? '', tone: 'progress' });
    }
    for (const c of n.commitments) {
      if (c.proposedOwnerId === me.id && !c.ownerId) waiting.push({ key: c.id, needId: n.id, kind: 'Föreslaget till dig', title: c.what, meta: `${n.title}${c.due ? ` · senast ${formatDate(c.due, true)}` : ''} · bekräfta eller tacka nej`, tone: 'action' });
      if (c.ownerId === me.id && c.status !== 'klart' && c.status !== 'avbrutet') mine.push({ needId: n.id, c, needTitle: n.title });
    }
    if (n.nextDecision?.byId === me.id) waiting.push({ key: n.id + 'd', needId: n.id, kind: 'Beslut att fatta', title: n.nextDecision.what, meta: `${n.title} · senast ${formatDate(n.nextDecision.due, true)}`, tone: 'progress' });
    const a = n.assignment;
    if (a?.closure === 'foreslaget' && (role === 'lokal' || role === 'helhetsagare') && a.moreSupport?.status !== 'vantar') waiting.push({ key: n.id + 'a', needId: n.id, kind: 'Avslut föreslaget', title: 'Är ni redo att fortsätta själva?', meta: n.title, tone: 'progress' });
    if (a?.moreSupport?.status === 'vantar' && coordinatorId(n) === me.id) waiting.push({ key: n.id + 'm', needId: n.id, kind: 'Begäran om mer stöd', title: a.moreSupport.text, meta: n.title, tone: 'wait' });
  }

  const lens = lensFor(db, me.id, prefs);
  const order: Record<RoleLens, Item['tone'][]> = {
    chef: ['progress', 'action', 'wait'], samordnare: ['wait', 'action', 'progress'], specialist: ['action', 'wait', 'progress'],
    ledare: ['action', 'progress', 'wait'], medarbetare: ['action', 'progress', 'wait'],
  };
  waiting.sort((a, b) => order[lens].indexOf(a.tone) - order[lens].indexOf(b.tone));
  const myNeeds = db.needs.filter((n) => { const a = accessTo(n, me.id); return a.kind === 'deltagare' || a.kind === 'forfattare'; });
  const news = db.events.filter((e) => e.notify.includes(me.id)).slice(-8).reverse();
  const unread = news.filter((e) => !e.read.includes(me.id)).length;
  const tone = { action: 'chip-action', progress: 'chip-progress', wait: 'chip-wait' } as const;

  return (
    <div className="page stack-lg">
      <div>
        <h1 className="h1">Hej {me.name.split(' ')[0]}</h1>
        <p className="lead" style={{ marginTop: 6 }}>
          {waiting.length === 0 ? 'Inget väntar på ditt svar just nu.' : waiting.length === 1 ? 'En sak väntar på ditt svar.' : `${waiting.length} saker väntar på ditt svar.`}
        </p>
        <p className="xs muted" style={{ marginTop: 4 }}>Din startsida visar {LENS_LABEL[lens].focus.toLowerCase()}. <Link to="/profil">Ändra</Link></p>
      </div>
      <div className="split">
        <div className="main stack-lg">
          <Section title="Väntar på ditt svar">
            {waiting.length === 0 ? <Empty>Inget väntar på dig. <Link to="/stod">Utforska metoder</Link></Empty> : waiting.map((w) => (
              <Link key={w.key} to={`/behov/${w.needId}`} className="card card-tight card-link">
                <div className="row"><span className={`chip ${tone[w.tone]}`}>{w.kind}</span></div>
                <p style={{ fontWeight: 600, fontSize: 17, marginTop: 8 }}>{w.title}</p>
                <p className="small muted" style={{ marginTop: 4 }}>{w.meta}</p>
              </Link>
            ))}
          </Section>

          <Section title="Dina åtaganden">
            {mine.length === 0 ? <Empty>Du har inga öppna åtaganden.</Empty> : mine.map(({ needId, c, needTitle }) => (
              <Link key={c.id} to={`/behov/${needId}`} className="card card-tight card-link row between">
                <div><p style={{ fontWeight: 600 }}>{c.what}</p><p className="small muted">{needTitle}</p></div>
                <span className={`chip ${isPast(c.due) ? 'chip-wait' : ''}`}>{c.due ? `Senast ${formatDate(c.due, true)}` : 'Inget datum'}</span>
              </Link>
            ))}
          </Section>

          <Section title="Dina behov">
            <div className="grid">
              {myNeeds.map((n) => (
                <Link key={n.id} to={n.status === 'utkast' ? `/guide/${n.id}` : `/behov/${n.id}`} className="card card-tight card-link" style={n.status === 'utkast' ? { borderStyle: 'dashed' } : undefined}>
                  <p className="eyebrow">{situation(n)}</p>
                  <p style={{ fontWeight: 600, marginTop: 6 }}>{n.title}</p>
                  <p className="small muted" style={{ marginTop: 6 }}>{n.status === 'utkast' ? (n.authorId === me.id ? 'Bara du ser det här' : `Delat med dig av ${person(n.authorId)?.name}`) : n.unit}</p>
                </Link>
              ))}
              {deviceDrafts.map((n) => (
                <Link key={n.id} to={`/guide/${n.id}`} className="card card-tight card-link" style={{ borderStyle: 'dashed' }}>
                  <p className="eyebrow">Utkast på den här enheten</p>
                  <p style={{ fontWeight: 600, marginTop: 6 }}>{n.title || 'Nytt behov'}</p>
                  <p className="small muted" style={{ marginTop: 6 }}>Öppna för att flytta det till ditt konto</p>
                </Link>
              ))}
              <Link to="/guide" className="card card-tight card-link" style={{ display: 'grid', placeItems: 'center', minHeight: 110, color: 'var(--action)', fontWeight: 600 }}>+ Beskriv ett nytt behov</Link>
            </div>
          </Section>
        </div>

        <aside className="side stack">
          <LensWidget lens={lens} />
          <section className="card card-tight" aria-labelledby="nytt">
            <div className="row between">
              <h2 id="nytt" className="h2" style={{ fontSize: 17 }}>Nytt sedan sist</h2>
              {unread > 0 && <button className="btn btn-small" onClick={markRead}>Markera som läst</button>}
            </div>
            <ul className="stack small" style={{ listStyle: 'none', padding: 0, margin: '12px 0 0' }}>
              {news.length === 0 && <li className="muted">Inga notiser ännu.</li>}
              {news.map((e) => (
                <li key={e.id} style={{ fontWeight: e.read.includes(me.id) ? 400 : 600 }}>
                  <Link to={`/behov/${e.needId}`} style={{ color: 'inherit', textDecoration: 'none' }}>{e.text}</Link>
                  <div className="xs muted">{formatDateTime(e.at)}</div>
                </li>
              ))}
            </ul>
          </section>
          {db.needs.filter((n) => roleOf(n, me.id) && n.handovers.some((h) => h.toId !== me.id)).slice(0, 1).map((n) => (
            <section key={n.id} className="card card-tight stack" aria-label="Överlämningar du följer">
              <p className="eyebrow">Väntar på andra · {n.title}</p>
              {n.handovers.map((h) => <div key={h.id} className="stack" style={{ gap: 4 }}><span className="small">{h.question}</span><HandoverChip h={h} /></div>)}
            </section>
          ))}
          <Exercise compact />
          <TipCard methodId={mine.some((m) => /intervju/i.test(m.c.what)) ? 'intervju' : 'beslutsanteckning'} context="idag" />
        </aside>
      </div>
    </div>
  );
}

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
      </section>
    );
  }
  if (lens === 'chef') {
    const mine = db.needs.filter((n) => n.participants.some((p) => p.personId === me.id && p.role === 'helhetsagare') && n.status !== 'avslutad');
    return (
      <section className="card card-tight stack" aria-label="Dina behov">
        <p className="eyebrow">Dina behov, var i arbetet</p>
        {mine.map((n) => {
          const i = STAGES.findIndex((s) => s.id === stageOf(n));
          return (
            <Link key={n.id} to={`/behov/${n.id}`} className="stack" style={{ gap: 4, textDecoration: 'none', color: 'inherit' }}>
              <span className="small" style={{ fontWeight: 600 }}>{n.title}</span>
              <span className="dots" aria-label={`${STAGES[i].label}, steg ${i + 1} av 5`}>{STAGES.slice(0, 5).map((s, j) => <span key={s.id} className={j <= i ? 'on' : ''} />)}</span>
              <span className="xs muted">{STAGES[i].label}{risksFor(n).length ? ' · något behöver besked' : ''}</span>
            </Link>
          );
        })}
        <Link to="/oversikt" className="small">Hela landskapet</Link>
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
  const next = nextStep(learningPaths(db, me.id, prefs));
  if (!next || !prefs.milestones) return null;
  return (
    <section className="card card-tight stack" aria-label="Nästa steg i lärresan">
      <p className="eyebrow">Nästa steg i din lärresa</p>
      <p style={{ fontWeight: 600 }}>{next.step.text}</p>
      <p className="small muted">{next.step.how}</p>
      <Link to="/larande" className="small">Hela lärresan</Link>
    </section>
  );
}
