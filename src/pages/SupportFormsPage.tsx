// Stödformer och begrepp: vilket stöd man kan få, och vad orden i verktyget betyder.
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { SUPPORT_FORMS, TERMS, type Term } from '../content/glossary';
import { Icon } from '../components/ui';
import { PageHeader } from '../components/kit';
import { LearnNav } from '../components/SubNav';

const GROUPS: Term['group'][] = ['Stöd', 'Roller', 'Arbetet', 'Överlämning', 'Framsyn', 'Handlingar'];

export default function SupportFormsPage() {
  const [params] = useSearchParams();
  const show = params.get('visa');
  const [q, setQ] = useState('');
  const [group, setGroup] = useState<'' | Term['group']>('');
  useEffect(() => { if (show) window.setTimeout(() => document.getElementById(`form-${show}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 100); }, [show]);
  const terms = useMemo(() => TERMS.filter((t) => t.group !== 'Stöd' && (!group || t.group === group) && (!q || `${t.term} ${t.short}`.toLowerCase().includes(q.toLowerCase()))), [q, group]);
  return (
    <div className="page stack-lg">
      <LearnNav />
      <PageHeader eyebrow="Stöd" icon="book" title="Stödformer och begrepp"
        lead="När ni skickar in ett behov får ni ett besked inom sju dagar. Beskedet säger vilket stöd ni får och vem som äger nästa steg. Här är alla stödformer, från det lättaste till det mest omfattande."
        primary={<Link className="btn btn-primary" to="/guide?ny=1"><Icon name="pen" size={18} /> Beskriv ett behov</Link>} />

      <section className="stack" aria-labelledby="trappa">
        <h2 id="trappa" className="h2">Från ett samtal till ett uppdrag</h2>
        <ol className="support-ladder" aria-label="Stödformerna från minst till mest omfattande">
          {SUPPORT_FORMS.filter((f) => !['paus', 'inget_stod'].includes(f.type)).map((f, i) => (
            <li key={f.type}><a href={`#form-${f.type}`} onClick={(e) => { e.preventDefault(); document.getElementById(`form-${f.type}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }}>
              <span className="ladder-step" style={{ '--h': `${30 + i * 14}px` } as React.CSSProperties} aria-hidden="true" /><b>{f.label}</b><span className="xs muted">{f.time}</span></a></li>
          ))}
        </ol>
        <p className="small muted">Två besked står utanför trappan: <a href="#form-paus">paus med villkor</a>, när förutsättningarna saknas just nu, och <a href="#form-inget_stod">inget fortsatt stöd</a>, när stödet inte kan bidra.</p>
      </section>

      <div className="grid grid-wide">
        {SUPPORT_FORMS.map((f) => (
          <article key={f.type} id={`form-${f.type}`} className={`card stack support-form ${show === f.type ? 'support-form-on' : ''}`} aria-labelledby={`sf-${f.type}`}>
            <div className="row" style={{ gap: 10 }}><span className="icon-box"><Icon name={f.icon} size={22} /></span><h3 id={`sf-${f.type}`} className="h2" style={{ fontSize: 21 }}>{f.label}</h3></div>
            <p style={{ fontWeight: 600 }}>{f.short}</p>
            <dl className="sf-dl">
              <div><dt>När</dt><dd>{f.when}</dd></div>
              <div><dt>Det här får ni</dt><dd>{f.gets}</dd></div>
              <div><dt>Vem äger nästa steg</dt><dd>{f.owner}</dd></div>
              <div><dt>Hur lång tid</dt><dd>{f.time}</dd></div>
            </dl>
            <p className="small card card-tight card-tint"><i>Exempel:</i> {f.example}</p>
            <p className="xs muted"><b>Det är inte:</b> {f.notThis}</p>
          </article>
        ))}
      </div>

      <section className="stack" aria-labelledby="skillnad">
        <h2 id="skillnad" className="h2">Vägledning, vägvisning eller överlämning?</h2>
        <div className="table-wrap">
          <table className="ntable">
            <thead><tr><th>Fråga</th><th>Vägledning</th><th>Vägvisning</th><th>Överlämning</th></tr></thead>
            <tbody>
              <tr><th scope="row">Vem äger frågan?</th><td>Ni själva</td><td>En annan funktion</td><td>En annan funktion</td></tr>
              <tr><th scope="row">Vem tar kontakten?</th><td>Ingen behövs</td><td>Ni själva</td><td>Stödsamordnaren introducerar</td></tr>
              <tr><th scope="row">Bevakar någon att ni får svar?</th><td>Nej</td><td>Nej</td><td>Ja, tills mottagaren bekräftat</td></tr>
              <tr><th scope="row">Vad får ni?</th><td>Ett samtal och en metod</td><td>En kontaktväg</td><td>En namngiven mottagare och ett svarsdatum</td></tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="stack" aria-labelledby="ordlista">
        <h2 id="ordlista" className="h2">Ordlista</h2>
        <p className="small muted">Orden finns också i verktyget. Håll muspekaren över, eller tabba till, ett understruket ord för att se förklaringen.</p>
        <div className="row">
          <div className="field" style={{ flex: '1 1 260px' }}><label htmlFor="ord-sok">Sök</label><input id="ord-sok" type="search" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <div className="field" style={{ flex: '0 1 220px' }}><label htmlFor="ord-grupp">Område</label><select id="ord-grupp" className="input" value={group} onChange={(e) => setGroup(e.target.value as Term['group'] | '')}><option value="">Alla</option>{GROUPS.filter((g) => g !== 'Stöd').map((g) => <option key={g}>{g}</option>)}</select></div>
        </div>
        <dl className="glossary">
          {terms.map((t) => <div key={t.id} id={`term-${t.id}`}><dt>{t.term} <span className="chip">{t.group}</span></dt><dd>{t.short}</dd></div>)}
        </dl>
        {terms.length === 0 && <p className="muted">Inget ord matchar.</p>}
      </section>
    </div>
  );
}
