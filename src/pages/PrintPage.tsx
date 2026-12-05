// Utskrift och PDF av behovskortet och uppdragskortet, och behovskortet som allmän handling.
import { BackButton } from '../components/navigation';
import { useEffect, useMemo, useState } from 'react';
import type { Need } from '../domain/types';
import { Link, useParams } from 'react-router-dom';
import { useStore } from '../store/StoreContext';
import { accessTo, canSeeWholeNeed } from '../domain/access';
import { assignmentCard, maskable, needCard, publicRecord, type PrintDoc } from '../domain/printout';
import { Icon } from '../components/ui';

/** Registrator och arkivarie, och stödteamet, lämnar ut handlingar. */
const canDisclose = (p: { isCoordinator?: boolean; stodrollId?: string; isAdmin?: boolean } | null) => !!p && (p.stodrollId === 'arkivarie' || !!p.isCoordinator || !!p.isAdmin);

export default function PrintPage() {
  const { id = '', typ = 'behovskort' } = useParams();
  const { db, me, need, logDisclosure, toast, fetchRecord } = useStore();
  // Registratorn deltar inte i behovet. Med server hämtas bara den diarieförda delen.
  const [record, setRecord] = useState<Need | undefined>();
  useEffect(() => { if (typ === 'allman' && canDisclose(me)) void fetchRecord(id).then(setRecord); }, [typ, id, me?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const n = typ === 'allman' ? (record ?? need(id)) : need(id);
  const [masked, setMasked] = useState<Set<string>>(new Set());
  const [reason, setReason] = useState('');
  const [reviewed, setReviewed] = useState(false);
  const [busy, setBusy] = useState(false);

  const allowed = n && (typ === 'allman' ? canDisclose(me) : canSeeWholeNeed(accessTo(n, me?.id ?? null, { isReception: me?.isCoordinator })));
  const doc: PrintDoc | undefined = useMemo(() => {
    if (!n || !allowed) return undefined;
    if (typ === 'uppdragskort') return assignmentCard(db, n);
    if (typ === 'allman') return publicRecord(db, n, { masked, reason, by: me!.id });
    return needCard(db, n);
  }, [db, n, allowed, typ, masked, reason, me]);

  if (!n) return <div className="page"><h1 className="h1">Behovet finns inte</h1></div>;
  if (!allowed) return (
    <div className="page page-narrow stack">
      <h1 className="h1">Du kan inte skriva ut det här</h1>
      <p className="lead">{typ === 'allman' ? 'Allmänna handlingar lämnas ut av registrator, arkivarie eller stödteamet efter sekretessprövning.' : 'Bara de som deltar i behovet kan skriva ut det.'}</p>
      <Link to={`/behov/${n.id}`}>Tillbaka till behovet</Link>
    </div>
  );
  if (!doc) return <div className="page page-narrow"><h1 className="h1">Behovet har inget uppdrag</h1><Link to={`/behov/${n.id}`}>Tillbaka till behovet</Link></div>;

  const pdf = async () => {
    if (typ === 'allman' && !reviewed) { toast('Bekräfta att sekretessprövningen är gjord.', 'fel'); return; }
    setBusy(true);
    try {
      const { downloadPdf } = await import('../components/pdf');
      const r = await downloadPdf(doc);
      if (r === 'failed') { toast('Det gick inte att spara PDF-filen här. Använd Skriv ut och välj Spara som PDF.', 'fel'); setBusy(false); return; }
      if (r === 'declined') { setBusy(false); return; }
      if (typ === 'allman') logDisclosure(n.id, `${doc.meta.find((m) => m.key === 'meta:dnr')?.value ?? ''}: ${masked.size} uppgifter maskerade${reason ? `, ${reason}` : ''}`);
    } catch { toast('Det gick inte att skapa PDF-filen.', 'fel'); }
    setBusy(false);
  };
  const print = () => {
    if (typ === 'allman' && !reviewed) { toast('Bekräfta att sekretessprövningen är gjord.', 'fel'); return; }
    if (typ === 'allman') logDisclosure(n.id, `Utskrift: ${masked.size} uppgifter maskerade`);
    window.print();
  };
  const toggle = (k: string) => setMasked((m) => { const x = new Set(m); if (x.has(k)) x.delete(k); else x.add(k); return x; });

  return (
    <div className="page stack-lg print-page">
      <div className="no-print stack">
        <BackButton fallback={`/behov/${n.id}`} />
        <div className="row between" style={{ alignItems: 'flex-end' }}>
          <div>
            <p className="eyebrow"><Icon name="save" size={16} /> Skriv ut eller spara</p>
            <h1 className="h1" style={{ marginTop: 4 }}>{doc.subtitle}</h1>
          </div>
          <div className="row">
            <button className="btn" onClick={print}>Skriv ut</button>
            <button className="btn btn-primary" onClick={() => void pdf()} disabled={busy}>{busy ? 'Skapar …' : 'Ladda ned PDF'}</button>
          </div>
        </div>
        <div role="tablist" aria-label="Välj handling" className="lens-tabs">
          <Link role="tab" aria-selected={typ === 'behovskort'} className="lens-tab" to={`/behov/${n.id}/utskrift/behovskort`}>Behovskort</Link>
          {n.assignment && <Link role="tab" aria-selected={typ === 'uppdragskort'} className="lens-tab" to={`/behov/${n.id}/utskrift/uppdragskort`}>Uppdragskort</Link>}
          {canDisclose(me) && n.registry && <Link role="tab" aria-selected={typ === 'allman'} className="lens-tab" to={`/behov/${n.id}/utskrift/allman`}>Som allmän handling</Link>}
        </div>
        {typ === 'allman' && (
          <section className="card card-wait stack" aria-labelledby="sekr">
            <h2 id="sekr" className="h2" style={{ fontSize: 19 }}>Sekretessprövning före utlämnande</h2>
            <p className="small">Utgångspunkten är de diarieförda delarna: det inkomna behovet och beskedet. Arbetsmaterial som anteckningar och bedömningar ingår inte. Pröva varje uppgift och markera det som ska tas bort.{n.registry?.secrecyCheck ? <b> Servern har flaggat att texten kan innehålla uppgifter som behöver prövas.</b> : ''}</p>
            <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0 }}>
              <legend className="small" style={{ fontWeight: 700 }}>Ta bort efter prövning</legend>
              {maskable(publicRecord(db, n, { masked: new Set(), reason: '', by: me!.id })).map((r) => (
                <label key={r.key} className="check small"><input type="checkbox" checked={masked.has(r.key)} onChange={() => toggle(r.key)} /> <span><b>{r.label}:</b> {r.value.length > 140 ? `${r.value.slice(0, 140)} …` : r.value}</span></label>
              ))}
            </fieldset>
            {masked.size > 0 && <div className="field"><label htmlFor="skal">Skäl för att ta bort uppgifter</label><input id="skal" type="text" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Till exempel lagrum i offentlighets- och sekretesslagen" /><span className="hint">Ett beslut att inte lämna ut fattas av myndigheten och ska kunna överklagas. Följ regionens rutin för det.</span></div>}
            <label className="check small"><input type="checkbox" checked={reviewed} onChange={(e) => setReviewed(e.target.checked)} /> Jag har prövat sekretessen för varje uppgift.</label>
            <p className="xs muted">Utlämnandet loggas med diarienummer och antal borttagna uppgifter.</p>
          </section>
        )}
      </div>

      <article className="paper" aria-label={`${doc.subtitle}: ${doc.title}`}>
        <p className="paper-kicker">Region Uppsala · {doc.subtitle}</p>
        <h2 className="paper-title">{doc.title}</h2>
        <dl className="paper-meta">{doc.meta.map((m) => <div key={m.key}><dt>{m.label}</dt><dd>{m.value}</dd></div>)}</dl>
        {doc.sections.map((s) => (
          <section key={s.heading} className="paper-section">
            <h3>{s.heading}</h3>
            {s.note && <p className="paper-note">{s.note}</p>}
            <dl>{s.rows.map((r) => <div key={r.key}><dt>{r.label}</dt><dd className={r.value.startsWith('[Uppgiften') ? 'masked' : ''}>{r.value}</dd></div>)}</dl>
          </section>
        ))}
        <footer className="paper-footer">{doc.footer.map((f, i) => <p key={i}>{f}</p>)}</footer>
      </article>
    </div>
  );
}
