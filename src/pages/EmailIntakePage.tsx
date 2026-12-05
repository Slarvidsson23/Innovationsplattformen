// Mejla in ett behov. Den som inte vill eller kan använda verktyget skickar ett mejl. Plattformen gör om det till
// behovets form, mottagningen granskar och avsändaren får svar om vad som händer och hur man kommer in i verktyget.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../store/StoreContext';
import { PageHeader } from '../components/kit';
import { Icon } from '../components/ui';
import { EMAIL_QUESTIONS, convertEmail, parseAiConversion, demoEmailOf, needToken, type ConvertedEmail } from '../domain/emailIntake';
import { aiAvailable, askAI } from '../domain/aiService';
import { formatDate } from '../domain/util';

export const INTAKE_ADDRESS = 'innovation@regionuppsala.se';

const EXAMPLE = {
  subject: 'Patienter hittar inte till nya provtagningen',
  body: 'Hej!\n\nSedan provtagningen flyttade till plan 2 kommer många patienter till fel våning. Vi har räknat till ungefär 15 personer per dag som frågar i receptionen. Äldre patienter blir stressade och några har missat sin tid. Vi har satt upp en lapp vid hissen men den syns dåligt. Vi skulle vilja att alla hittar rätt utan att behöva fråga. Vet inte vem vi ska prata med om skyltning.\n\nMed vänlig hälsning\nPetra',
};

export default function EmailIntakePage() {
  const { db, me, mode, receiveEmail, emailReplyIn } = useStore();
  const [answer, setAnswer] = useState('');
  const [from, setFrom] = useState(me ? demoEmailOf(me.name) : 'petra.lund@regionuppsala.se');
  const [subject, setSubject] = useState(EXAMPLE.subject);
  const [body, setBody] = useState(EXAMPLE.body);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ id: string; reply: string; conv: ConvertedEmail; by: 'server' | 'regler' } | null>(null);
  const viaEmail = db.needs.filter((n) => n.viaEmail).sort((a, b) => b.viaEmail!.receivedAt.localeCompare(a.viaEmail!.receivedAt));

  const send = async () => {
    setBusy(true);
    let conv = convertEmail(subject, body);
    let by: 'server' | 'regler' = 'regler';
    if ((await aiAvailable()) === 'server') {
      const r = await askAI('epost', `Ämne: ${subject}\n${body}`);
      if (r.source === 'server') { conv = parseAiConversion(r.text, conv); by = 'server'; }
    }
    const out = receiveEmail({ from, subject, body }, conv, by);
    setBusy(false);
    if (out) setResult({ id: out.need.id, reply: out.reply, conv, by });
  };

  return (
    <div className="page stack-lg">
      <PageHeader eyebrow="Mejla in ett behov" icon="mail" title="Skicka ett mejl, så gör vi det till ett behov"
        lead={<>Du behöver inte använda verktyget för att få hjälp. Skriv till <b>{INTAKE_ADDRESS}</b> med egna ord: vem som har problemet, vad som händer och vad du vill ha hjälp med.</>} />

      <section className="card stack" aria-labelledby="sa-h">
        <h2 id="sa-h" className="h2">Så går det till</h2>
        <ol className="stack" style={{ margin: 0, paddingLeft: 20, gap: 8 }}>
          <li><b>Du mejlar.</b> Skriv som du skulle berätta för en kollega. Skriv inga patient- eller personuppgifter.</li>
          <li><b>Plattformen gör om mejlet till behovets sex frågor.</b> Det som inte står i mejlet blir ”det vet vi inte ännu”. Det görs av plattformens eget AI-stöd eller av dess regler. Ingen behöver ett eget AI-konto.</li>
          <li><b>Du får ett svar direkt</b> med diarienummer, när beskedet kommer och hur vi tolkade ditt mejl. Stämmer något inte svarar du bara på mejlet.</li>
          <li><b>Mottagningen granskar tolkningen</b> och lämnar ett besked inom sju dagar, med en namngiven person och vem som äger nästa steg.</li>
          <li><b>Vill du arbeta direkt i verktyget</b> loggar du in med samma e-postadress. Du får en inloggningslänk, inget lösenord. Ditt behov finns redan där.</li>
        </ol>
      </section>

      {mode !== 'server' && (
        <section className="card card-accent stack" aria-labelledby="sim-h">
          <h2 id="sim-h" className="h2">Prova: skicka ett mejl</h2>
          <p className="small muted">Simulerat. Inget mejl skickas och inget går till regionen. Behovet hamnar i demonstrationens inflöde, där du kan se det som mottagningen (Erik Nord).</p>
          <div className="field"><label htmlFor="ep-fran">Från</label><input id="ep-fran" type="email" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
          <div className="field"><label htmlFor="ep-amne">Ämne</label><input id="ep-amne" type="text" value={subject} onChange={(e) => setSubject(e.target.value)} /></div>
          <div className="field"><label htmlFor="ep-text">Mejlet</label><textarea id="ep-text" rows={8} value={body} onChange={(e) => setBody(e.target.value)} /></div>
          <button className="btn btn-primary" style={{ alignSelf: 'flex-start' }} disabled={busy} onClick={() => void send()}><Icon name="mail" size={18} /> {busy ? 'Skickar …' : 'Skicka mejlet (simulerat)'}</button>
        </section>
      )}

      {result && (
        <section className="stack" aria-labelledby="res-h" aria-live="polite">
          <h2 id="res-h" className="h2">Så blev mejlet</h2>
          <div className="grid">
            <article className="card stack" aria-label="Behovet">
              <p className="eyebrow">Behovet i inflödet · {result.by === 'server' ? 'tolkat av plattformens AI-stöd' : 'tolkat av plattformens regler'}</p>
              <b>{result.conv.title}</b>
              <dl className="check-list">{EMAIL_QUESTIONS.map((q) => <div key={q.id}><dt>{q.label}</dt><dd className="small">{result.conv.answers[q.id].unknown ? <span className="chip chip-dashed">Det vet vi inte ännu</span> : result.conv.answers[q.id].text}</dd></div>)}</dl>
              {me?.isCoordinator ? <Link className="btn btn-small" to={`/behov/${result.id}`}>Öppna behovet</Link> : <p className="xs muted">Välj rollen Innovationsrådgivare i mottagningen för att se behovet i inflödet.</p>}
            </article>
            <article className="card stack" aria-label="Svaret till avsändaren">
              <p className="eyebrow">Svaret till {from}</p>
              <p className="small"><b>Ämne:</b> Ditt behov har kommit in {needToken(result.id)}</p>
              <pre className="mail-reply" tabIndex={0} aria-label="Svaret till avsändaren">{result.reply}</pre>
              <div className="field"><label htmlFor="ep-svar">Svara på svaret (simulerat)</label><textarea id="ep-svar" rows={3} value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="Till exempel: Det gäller också provtagningen i Enköping." /></div>
              <button className="btn btn-small" style={{ alignSelf: 'flex-start' }} disabled={!answer.trim()} onClick={() => { if (emailReplyIn({ from, subject: `Sv: Ditt behov har kommit in ${needToken(result.id)}`, body: answer })) setAnswer(''); }}>Skicka svaret</button>
              <p className="xs muted">Svaret blir en komplettering i behovet, och mottagningen får veta det.</p>
            </article>
          </div>
        </section>
      )}

      {me?.isCoordinator && (
        <section className="stack" aria-labelledby="inkom-h">
          <h2 id="inkom-h" className="h2">Inkomna via e-post</h2>
          {viaEmail.length === 0 && <p className="small muted">Inga behov har kommit in med e-post ännu.</p>}
          {viaEmail.map((n) => (
            <Link key={n.id} to={`/behov/${n.id}`} className="lever">
              <b className="small">{n.title}</b>
              <span className="xs muted">{n.viaEmail!.from} · {formatDate(n.viaEmail!.receivedAt)} · {n.viaEmail!.reviewedBy ? 'tolkningen granskad' : 'tolkningen behöver granskas'}</span>
            </Link>
          ))}
        </section>
      )}
    </div>
  );
}
