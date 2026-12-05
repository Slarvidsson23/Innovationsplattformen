// Etapp 4 i behovet: risklinsen och teamets framsteg (milstolpar, utmaningar och tack).
import { useState } from 'react';
import type { Need } from '../domain/types';
import { useStore } from '../store/StoreContext';
import { RISK_LABEL, risksFor } from '../domain/risks';
import { roleOf } from '../domain/access';
import { CHALLENGE_IDEAS, milestonesOf, openChallenges } from '../domain/engagement';
import { tests } from '../domain/stage2';
import { formatDate } from '../domain/util';
import { Icon, PersonLine } from '../components/ui';

/** Risklinsen: det som riskerar att hamna mellan stolarna, med vem som behöver agera. */
export function RiskPanel({ need: n }: { need: Need }) {
  const risks = risksFor(n);
  return (
    <section className={`card stack ${risks.length ? 'card-wait' : 'card-good'}`} aria-labelledby="risk-h">
      <h2 id="risk-h" className="h2">{risks.length ? `${risks.length} saker riskerar att hamna mellan stolarna` : 'Inget riskerar att hamna mellan stolarna'}</h2>
      {risks.length === 0 && <p className="small">Alla åtaganden har en bekräftad ägare, inga överlämningar är obesvarade och det finns ett nästa steg.</p>}
      {risks.map((r, i) => (
        <div key={i} className="row between card card-tight" style={{ background: '#fff' }}>
          <div className="stack" style={{ gap: 2 }}>
            <span className="chip chip-wait" style={{ alignSelf: 'flex-start' }}>{RISK_LABEL[r.kind]}</span>
            <span className="small" style={{ fontWeight: 600 }}>{r.text}</span>
          </div>
          <span className="small">{r.responsibleId ? <PersonLine id={r.responsibleId} suffix=" behöver agera" /> : 'Ingen ansvarig ännu'}</span>
        </div>
      ))}
      <p className="xs muted">Risklinsen är förvald för stödsamordnaren. Alla som deltar kan byta lins.</p>
    </section>
  );
}

/** Teamets framsteg. Visas bara för den som har spelinslag på. Inga poäng, inga topplistor. */
export function TeamProgress({ need: n }: { need: Need }) {
  const { me, person, prefs, thank, challenge } = useStore();
  const [own, setOwn] = useState('');
  if (!prefs.gamification) return null;
  const role = roleOf(n, me?.id ?? null);
  const canChoose = role === 'helhetsagare' || role === 'lokal';
  const ms = milestonesOf(n);
  const open = openChallenges(n);
  const done = (n.challenges ?? []).filter((c) => c.doneAt);
  const thanked = (to: string, forWhat: string) => (n.thanks ?? []).some((t) => t.fromId === me?.id && t.toId === to && t.for === forWhat);
  const contributions = [
    ...n.commitments.filter((c) => c.status === 'klart' && c.ownerId && c.ownerId !== me?.id).map((c) => ({ to: c.ownerId!, what: c.what })),
    ...n.handovers.filter((h) => (h.status === 'klar' || h.answer) && h.toId !== me?.id).map((h) => ({ to: h.toId, what: `Besked: ${h.question}` })),
    ...tests(n).filter((t) => t.status === 'beslutat' && t.ownerId !== me?.id).map((t) => ({ to: t.ownerId, what: `Testet: ${t.change}` })),
  ];
  // Progressiv visning: sektionen dyker upp när det finns något att visa eller välja.
  if (ms.length === 0 && open.length === 0 && done.length === 0 && contributions.length === 0 && !canChoose) return null;
  return (
    <details className="fold" open>
      <summary>Teamets framsteg <span className="row xs muted" style={{ fontWeight: 400 }}>{ms.length} milstolpar <span className="chev" aria-hidden="true">›</span></span></summary>
      <div className="fold-body stack">
        {ms.length > 0 ? (
          <ol className="milestones">
            {ms.map((m, i) => <li key={i} title={m.observation}><Icon name="flag" size={16} /> <span><strong>{m.text}</strong><span className="xs muted"> · {formatDate(m.at)}</span>{m.observation && <span className="xs muted"> · {m.observation}</span>}</span></li>)}
          </ol>
        ) : <p className="small muted">Inga milstolpar ännu. Den första kommer när någon gör den första intervjun eller bekräftar en överlämning.</p>}

        <div className="stack" style={{ gap: 8 }}>
          <h3 className="small" style={{ fontWeight: 700 }}>Utmaningar ni valt själva</h3>
          {open.map((c) => (
            <div key={c.id} className="row between card card-tight">
              <span className="small"><strong>{c.text}</strong> <span className="xs muted">till {formatDate(c.until)} · vald av {person(c.chosenBy)?.name}</span></span>
              {role && <button className="btn btn-small" onClick={() => challenge(n.id, { type: 'klar', id: c.id })}>Klar</button>}
            </div>
          ))}
          {done.map((c) => <p key={c.id} className="xs muted">✓ {c.text}, klar {formatDate(c.doneAt)}</p>)}
          {canChoose && open.length < 2 && (
            <div className="row" style={{ alignItems: 'flex-end' }}>
              <div className="field" style={{ flex: '1 1 280px' }}>
                <label htmlFor={`utm-${n.id}`}>Välj en utmaning för de närmaste 30 dagarna</label>
                <select id={`utm-${n.id}`} className="input" value={own} onChange={(e) => setOwn(e.target.value)}>
                  <option value="">Välj …</option>
                  {CHALLENGE_IDEAS.filter((x) => !open.some((c) => c.text === x)).map((x) => <option key={x} value={x}>{x}</option>)}
                </select>
              </div>
              <button className="btn" disabled={!own} onClick={() => { challenge(n.id, { type: 'valj', text: own }); setOwn(''); }}>Anta utmaningen</button>
            </div>
          )}
          {!open.length && !canChoose && <p className="xs muted">Helhetsägaren eller den lokala arbetsledaren kan välja en utmaning.</p>}
          <p className="xs muted">En utmaning som inte hinns med försvinner bara. Ingen räknar svitar.</p>
        </div>

        {role && contributions.length > 0 && (
          <div className="stack" style={{ gap: 8 }}>
            <h3 className="small" style={{ fontWeight: 700 }}>Tacka för ett bidrag</h3>
            {contributions.slice(0, 5).map((c, i) => (
              <div key={i} className="row between">
                <span className="small">{person(c.to)?.name}: {c.what}</span>
                {thanked(c.to, c.what) ? <span className="chip chip-good">Tackat</span> : <button className="btn btn-small" onClick={() => thank(n.id, c.to, c.what)}>Tacka {person(c.to)?.name.split(' ')[0]}</button>}
              </div>
            ))}
          </div>
        )}
        {(n.thanks ?? []).length > 0 && (
          <div className="row" style={{ gap: 6 }}>
            {(n.thanks ?? []).slice(-6).map((t) => <span key={t.id} className="chip chip-good" title={t.for}>{person(t.fromId)?.name.split(' ')[0]} tackade {person(t.toId)?.name.split(' ')[0]}</span>)}
          </div>
        )}
      </div>
    </details>
  );
}
