// Tillgänglighetsredogörelse enligt lagen (2018:1937) om tillgänglighet till digital offentlig service
// och Diggs föreskrifter: vem som står bakom, hur förenlig tjänsten är, kända brister, hur den granskats,
// hur man anmäler en brist och att man kan vända sig till Digg.
import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useStore } from '../store/StoreContext';
import { PageHeader } from '../components/kit';
import { formatDateTime, longDate } from '../domain/util';

/** Datum för den senaste bedömningen. Uppdateras när tjänsten granskas igen. */
export const ASSESSED = '2026-12-05';
export const UPDATED = '2026-12-05';

export default function AccessibilityPage() {
  const { me, reportAccessibility, toastHistory } = useStore();
  const loc = useLocation();
  const [text, setText] = useState('');
  const [page, setPage] = useState(() => (loc.state as { from?: string } | null)?.from ?? '');
  return (
    <div className="page page-narrow stack-lg prose">
      <PageHeader eyebrow="Om tjänsten" icon="shield" title="Tillgänglighetsredogörelse" lead="Region Uppsala står bakom Innovationsplattformen. Vi vill att alla medarbetare och förtroendevalda ska kunna använda den, oavsett hjälpmedel." />

      <section className="stack" aria-labelledby="hur">
        <h2 id="hur" className="h2">Hur tillgänglig är tjänsten?</h2>
        <p>Redogörelsen gäller webbtjänsten Innovationsplattformen på slarvidsson23.github.io/Innovationsplattformen, både demonstrationen och versionen med inloggning.</p>
        <p><b>Tjänsten är delvis förenlig</b> med lagen om tillgänglighet till digital offentlig service, på grund av de brister som beskrivs nedan. Vi bedömer tjänsten mot nivå AA i Web Content Accessibility Guidelines (WCAG) 2.1, som är den nivå lagen hänvisar till genom standarden EN 301 549.</p>
      </section>

      <section className="stack" aria-labelledby="brister">
        <h2 id="brister" className="h2">Innehåll som inte är tillgängligt</h2>
        <ul className="stack" style={{ paddingLeft: 20 }}>
          <li><b>Tjänsten har inte testats med skärmläsare av användare.</b> Den automatiska kontrollen hittar inga fel, men den hittar bara en del av de brister som finns. Test med NVDA, JAWS, VoiceOver och TalkBack återstår.</li>
          <li><b>PDF-filerna saknar taggad struktur</b> (WCAG 1.3.1). En skärmläsare kan läsa texten men inte rubriknivåerna. Utskriftsvyn i webbläsaren har samma innehåll och är tillgänglig. Där kan du också spara som PDF.</li>
          <li><b>Kartor och diagram</b>, som portföljlandskapet och processkartan, förmedlar en del information med placering och färg. Varje diagram har en textversion: välj <i>Visa som text</i> eller öppna listan bredvid.</li>
          <li><b>Meddelanden efter en handling</b> visas en stund och försvinner sedan (WCAG 2.2.1). De läses upp av skärmläsare, kan stängas och finns kvar under <i>Senaste meddelanden</i> längst ned på den här sidan.</li>
          <li><b>Inloggningslänken</b> i e-posten går bara att använda en gång och under en begränsad tid. Begär en ny länk om den har gått ut.</li>
        </ul>
        <p>Vi åtgärdar bristerna i den ordning de påverkar flest. Testet med skärmläsare görs tillsammans med användartesterna i provgruppen.</p>
      </section>

      <section className="stack" aria-labelledby="granskning">
        <h2 id="granskning" className="h2">Hur vi har granskat tjänsten</h2>
        <p>Vi har gjort en egen bedömning den {longDate(ASSESSED)}:</p>
        <ul style={{ paddingLeft: 20 }}>
          <li>automatisk kontroll med axe-core av alla huvudvyer, i ljust och mörkt läge</li>
          <li>kontroll i mobil bredd (390 pixlar) och med förstoring till 200 procent</li>
          <li>genomgång med bara tangentbord: fokusordning, synligt fokus och att alla funktioner går att nå</li>
          <li>kontroll av kontrast, rubrikstruktur, etiketter på formulärfält och språkangivelse</li>
        </ul>
        <p>Redogörelsen uppdaterades senast den {longDate(UPDATED)}.</p>
      </section>

      <section className="stack" aria-labelledby="anmal">
        <h2 id="anmal" className="h2">Anmäl en brist eller be om innehåll i annat format</h2>
        <p>Om något inte fungerar för dig, eller om du behöver innehåll i ett annat format, vill vi veta det. Anmälan går till dem som förvaltar verktyget.</p>
        {me ? (
          <form className="card stack" onSubmit={(e) => { e.preventDefault(); if (reportAccessibility(text, page || 'inte angivet')) { setText(''); setPage(''); } }}>
            <div className="field"><label htmlFor="a11y-sida">Var i tjänsten?</label><input id="a11y-sida" type="text" value={page} onChange={(e) => setPage(e.target.value)} placeholder="Till exempel: behovsguiden, fråga tre" /></div>
            <div className="field"><label htmlFor="a11y-text">Vad fungerade inte, eller vad behöver du?</label><textarea id="a11y-text" rows={4} value={text} onChange={(e) => setText(e.target.value)} /><span className="hint">Skriv gärna vilket hjälpmedel och vilken webbläsare du använder.</span></div>
            <button className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>Skicka anmälan</button>
          </form>
        ) : (
          <p className="card card-tight">Logga in för att skicka en anmälan i verktyget. Du kan också kontakta Region Uppsala via <a href="https://www.regionuppsala.se" rel="noreferrer">regionuppsala.se</a>.</p>
        )}
      </section>

      <section className="stack" aria-labelledby="tillsyn">
        <h2 id="tillsyn" className="h2">Kontakta tillsynsmyndigheten</h2>
        <p>Myndigheten för digital förvaltning, Digg, har ansvaret för tillsyn över lagen om tillgänglighet till digital offentlig service. Om du inte är nöjd med hur vi hanterar dina synpunkter kan du kontakta <a href="https://www.digg.se" rel="noreferrer">Digg och anmäla bristande tillgänglighet</a>.</p>
      </section>

      {toastHistory.length > 0 && (
        <section className="stack" aria-labelledby="senaste">
          <h2 id="senaste" className="h2">Senaste meddelanden</h2>
          <ul className="stack" style={{ paddingLeft: 20 }}>{toastHistory.map((t) => <li key={t.id} className="small">{t.kind === 'fel' ? <b>Fel: </b> : null}{t.text} <span className="xs muted">{formatDateTime(t.at)}</span></li>)}</ul>
        </section>
      )}
      <p className="small"><Link to="/om">Om verktyget och dina uppgifter</Link></p>
    </div>
  );
}
