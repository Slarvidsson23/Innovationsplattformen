// Ansvarskartan: vem äger vad i behovet just nu, vad som är föreslaget och vad som saknar ägare.
import { useState } from 'react';
import type { Need } from '../domain/types';
import { useStore } from '../store/StoreContext';
import { roleOf } from '../domain/access';
import { isUnanswered } from '../domain/handover';
import { tests } from '../domain/stage2';
import { formatDate, isPast } from '../domain/util';
import { Avatar } from '../components/ui';
import { RepToggle, useRepresentation } from '../components/viz';

type Item = { text: string; kind: 'ager' | 'foreslaget' | 'svarar' | 'samordnar' | 'beslut' | 'test'; late?: boolean };
const ROLE: Record<string, string> = { helhetsagare: 'Helhetsägare', lokal: 'Lokal arbetsledare', samordnare: 'Stödsamordnare', bidrag: 'Bidragsgivare' };
const KIND: Record<Item['kind'], string> = { ager: 'Äger', foreslaget: 'Föreslaget, inte bekräftat', svarar: 'Svarar på', samordnar: 'Äger överlämningen', beslut: 'Beslutar', test: 'Leder test' };

export function mapFor(n: Need) {
  const people = new Map<string, Item[]>();
  const add = (id: string | undefined, it: Item) => { if (!id) return; people.set(id, [...(people.get(id) ?? []), it]); };
  for (const p of n.participants) if (!people.has(p.personId)) people.set(p.personId, []);
  const open = n.commitments.filter((c) => c.status !== 'klart' && c.status !== 'avbrutet');
  for (const c of open) {
    if (c.ownerId) add(c.ownerId, { kind: 'ager', text: c.what + (c.due ? `, senast ${formatDate(c.due)}` : ''), late: isPast(c.due) });
    else if (c.proposedOwnerId) add(c.proposedOwnerId, { kind: 'foreslaget', text: c.what });
  }
  for (const h of n.handovers) {
    if (h.status === 'skickad' || h.status === 'bekraftad') add(h.toId, { kind: 'svarar', text: h.question + (h.confirmedDue ? `, senast ${formatDate(h.confirmedDue)}` : ''), late: isUnanswered(h) });
    if (h.status === 'skickad' || h.status === 'inte_nu' || h.status === 'inte_vi') add(h.fromId, { kind: 'samordnar', text: h.question, late: isUnanswered(h) });
  }
  if (n.nextDecision) add(n.nextDecision.byId, { kind: 'beslut', text: n.nextDecision.what, late: isPast(n.nextDecision.due) });
  for (const t of tests(n)) if (t.status !== 'beslutat') add(t.ownerId, { kind: 'test', text: t.change });
  const orphans = open.filter((c) => !c.ownerId && !c.proposedOwnerId);
  return { people, orphans, open };
}

export function ResponsibilityMap({ need: n }: { need: Need }) {
  const { person, me, commitmentAction } = useStore();
  const [rep, setRep] = useRepresentation();
  const { people, orphans, open } = mapFor(n);
  const [pick, setPick] = useState<Record<string, string>>({});
  const owned = open.filter((c) => c.ownerId).length;
  const proposed = open.filter((c) => !c.ownerId && c.proposedOwnerId).length;
  const canPropose = !!roleOf(n, me?.id ?? null);
  const history = [
    ...n.commitments.filter((c) => c.status === 'klart').map((c) => `Klart: ${c.what} (${person(c.ownerId)?.name})`),
    ...n.commitments.filter((c) => c.status === 'avbrutet').map((c) => `Avbrutet: ${c.what}`),
    ...n.handovers.filter((h) => h.ownerChoice).map((h) => `Vägval gjort efter beskedet om ”${h.question}”`),
    ...n.handovers.filter((h) => h.status === 'klar').map((h) => `Besvarat: ${h.question} (${person(h.toId)?.name})`),
  ];
  return (
    <details id="ansvar" className="fold" open>
      <summary>Ansvarskarta <span className="row xs muted" style={{ fontWeight: 400 }}>{orphans.length ? `${orphans.length} utan ägare` : proposed ? `${proposed} föreslagna, inte bekräftade` : 'alla har en bekräftad ägare'} <span className="chev" aria-hidden="true">›</span></span></summary>
      <div className="fold-body stack">
        <div className="row between">
          <p className="small">Bekräftad ägare: <b>{owned}</b> · Föreslagna: <b>{proposed}</b> · Utan ägare: <b>{orphans.length}</b></p>
          <RepToggle value={rep} onChange={setRep} />
        </div>
        {rep === 'text' ? (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Vem</th><th>Roll</th><th>Ansvar just nu</th></tr></thead>
              <tbody>
                {[...people.entries()].map(([pid, items]) => (
                  <tr key={pid}><td>{person(pid)?.name}</td><td>{ROLE[roleOf(n, pid) ?? ''] ?? 'Mottagare'}</td><td>{items.length ? items.map((it) => `${KIND[it.kind]}: ${it.text}${it.late ? ' (datumet har passerat)' : ''}`).join('; ') : 'Inget öppet'}</td></tr>
                ))}
                {orphans.map((c) => <tr key={c.id}><td><strong>Ingen ägare</strong></td><td>–</td><td>{c.what}</td></tr>)}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="rmap">
            {[...people.entries()].map(([pid, items]) => (
              <div key={pid} className="rmap-col">
                <div className="row" style={{ gap: 8 }}><Avatar person={person(pid)} /><div><p className="small" style={{ fontWeight: 700 }}>{person(pid)?.name}</p><p className="xs muted">{ROLE[roleOf(n, pid) ?? ''] ?? 'Mottagare av en fråga'}</p></div></div>
                {items.length === 0 && <p className="xs muted">Inget öppet just nu.</p>}
                {items.map((it, i) => (
                  <div key={i} className={`rmap-item rmap-${it.kind} ${it.late ? 'rmap-late' : ''}`}>
                    <span className="xs" style={{ fontWeight: 700 }}>{KIND[it.kind]}{it.late ? ' · datumet har passerat' : ''}</span>
                    <span className="small">{it.text}</span>
                  </div>
                ))}
              </div>
            ))}
            {orphans.length > 0 && (
              <div className="rmap-col rmap-orphans">
                <p className="small" style={{ fontWeight: 700 }}>Utan ägare</p>
                <p className="xs muted">Det här riskerar att hamna mellan stolarna.</p>
                {orphans.map((c) => (
                  <div key={c.id} className="rmap-item rmap-orphan">
                    <span className="small">{c.what}</span>
                    {canPropose && (
                      <div className="row" style={{ gap: 6 }}>
                        <label className="sr-only" htmlFor={`prop-${c.id}`}>Föreslå ägare för {c.what}</label>
                        <select id={`prop-${c.id}`} className="input" style={{ minHeight: 36, fontSize: 14 }} value={pick[c.id] ?? ''} onChange={(e) => setPick({ ...pick, [c.id]: e.target.value })}>
                          <option value="">Föreslå ägare</option>
                          {n.participants.map((p) => <option key={p.personId} value={p.personId}>{p.personId === me?.id ? 'Jag' : person(p.personId)?.name}</option>)}
                        </select>
                        <button className="btn btn-small" disabled={!pick[c.id]} onClick={() => commitmentAction(n.id, c.id, pick[c.id] === me?.id ? 'bekrafta' : 'foresla', pick[c.id])}>{pick[c.id] === me?.id ? 'Ta det' : 'Föreslå'}</button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        {history.length > 0 && (
          <details>
            <summary className="small" style={{ cursor: 'pointer', fontWeight: 600 }}>Historik: {history.length} avslutade eller ersatta</summary>
            <ul className="small muted" style={{ marginTop: 6, paddingLeft: 18 }}>{history.map((h, i) => <li key={i}>{h}</li>)}</ul>
          </details>
        )}
        <p className="xs muted">Ett föreslaget åtagande blir personens först när hen bekräftat. Kartan visar bara det som någon annan väntar på. Det som är klart eller ersatt ligger under historik.</p>
      </div>
    </details>
  );
}
