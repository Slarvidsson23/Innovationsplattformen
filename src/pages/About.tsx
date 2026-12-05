import { ResetButton } from '../components/ResetButton';
import { useStore } from '../store/StoreContext';
import { Icon } from '../components/ui';
import { serverActive, serverConfigured, useDemo } from '../store/supabase';

export default function About() {
  const { resetDemo } = useStore();
  return (
    <div className="page page-narrow stack-lg">
      <div>
        <h1 className="h1">Om demonstrationen</h1>
        <p className="lead">Det här är en fungerande demonstration av Innovationsplattformen. Den visar hur ett behov kommer vidare när flera hjälper till, utan att ansvaret blir otydligt.</p>
      </div>
      <section className="card stack">
        <h2 className="h2">Var dina uppgifter sparas</h2>
        <ul className="stack" style={{ margin: 0, paddingLeft: 18 }}>
          <li><strong>Utan inloggning</strong> sparas utkast bara på den här enheten, i webbläsaren. Ingen annan ser dem.</li>
          <li><strong>Med inloggning</strong> sparas allt också bara i den här webbläsaren. ”Inloggningen” är ett val av person för att kunna prova olika roller.</li>
          <li>Ingenting skickas till någon server. Om du rensar webbläsarens data försvinner allt.</li>
        </ul>
        <p className="small muted">Skriv därför inga patient- eller personuppgifter, och inget du inte vill förlora.</p>
      </section>
      <section className="card stack">
        <h2 className="h2">Så provar du hela fallet</h2>
        <p className="small"><b>Enklast:</b> starta starthandledningen med knappen <b>?</b> uppe till höger. Den leder dig genom stegen nedan, byter roll åt dig och kan göra varje steg åt dig.</p>
        <ol className="stack small" style={{ margin: 0, paddingLeft: 18 }}>
          <li>Logga in som <strong>Lina</strong> och beskriv ett behov med egna ord. Be om besked.</li>
          <li>Logga in som <strong>Erik</strong>. Öppna Samordning, lämna besked på Linas behov.</li>
          <li>Logga in som <strong>Anna</strong>. Svara ”inte nu” på frågan om visningslägen.</li>
          <li>Logga in som <strong>Erik</strong> igen och lämna tillbaka frågan med besked.</li>
          <li>Logga in som <strong>Sara</strong>. Välj en annan väg och bekräfta.</li>
          <li>Logga in som <strong>Jonas</strong>. Ta det föreslagna steget, markera det klart, och när Erik föreslagit avslut: bekräfta att ni tar över eller be om mer stöd.</li>
        </ol>
      </section>
      <section id="ai" className="card stack" style={{ scrollMarginTop: 20 }}>
        <span className="eyebrow"><Icon name="ai" size={16} /> AI i verktyget</span>
        <h2 className="h2">Så kan AI hjälpa, och var gränsen går</h2>
        <p className="small">Tema, förvaltning och liknande behov räknas fram med regler i webbläsaren. Knapparna märkta med AI är <b>inbyggda i plattformen</b>. Ingen behöver logga in på någon AI-tjänst eller ha ett eget konto. I demonstrationen svarar plattformens egna regler, som körs i webbläsaren och aldrig skickar text någonstans. I drift kan samma knappar använda en språkmodell som regionen godkänt enligt Policy för digitalisering och AI, via plattformens egen server. Text som ser ut att innehålla personnummer skickas aldrig.</p>
        <div className="grid">
          {[
            ['pen', 'Beskriva behovet', 'Förslag på tema och förvaltning. Varning när ett behov beskrivs som en lösning, och när texten ser ut att innehålla personnummer.'],
            ['search', 'Hitta det som redan finns', 'Liknande behov, fall och kollegor som gjort något liknande, med de ord som är gemensamma.'],
            ['flag', 'Förbereda besked', 'En sammanfattning av behovskortet inför stödteamets gemensamma bedömning.'],
            ['chart', 'Se mönster', 'Signaler när flera behov liknar varandra eller väntar hos samma funktion.'],
            ['ai', 'Göra svaren tydligare', 'Följdfrågor i behovsguiden när ett svar är vagt, beskriver en lösning eller bygger på antaganden. Svaren kan också talas in.'],
            ['link', 'Formulera överlämningen', 'Förslag på en konkret fråga och önskat besked till en specialistfunktion.'],
            ['compass', 'Pröva framtider', 'Två scenarier utifrån en signal, med vilka grupper som berörs.'],
            ['doc', 'Skriva underlag', 'Ett kort veckobrev till ledningen utifrån veckans genomgång, och en problemformulering i verktygen.'],
          ].map(([icon, t, d]) => <div key={t} className="card card-tight stack" style={{ gap: 4 }}><Icon name={icon as 'pen'} size={20} color="var(--lilja)" /><b>{t}</b><span className="small muted">{d}</span></div>)}
        </div>
        <ul className="small stack" style={{ margin: 0, paddingLeft: 18 }}>
          <li><b>Personen avgör alltid.</b> Förslag är märkta och ändrar aldrig något i tysthet.</li>
          <li><b>Inga beslut fattas av AI.</b> Besked, prioriteringar och beslut om tester fattas av människor.</li>
          <li><b>Bara det man får se.</b> Förslag bygger bara på behov och fall som personen har rätt att se.</li>
          <li><b>Inga patient- eller personuppgifter</b> skickas till en språkmodell. Det krävs en konsekvensbedömning innan drift.</li>
        </ul>
      </section>
      {serverConfigured && !serverActive && (
        <section className="card card-accent stack">
          <h2 className="h2">Logga in på riktigt</h2>
          <p className="small">Du tittar på demonstrationen. Med inloggning delar du behov och notiser med kollegor.</p>
          <button className="btn btn-primary" style={{ alignSelf: 'flex-start' }} onClick={() => useDemo(false)}>Till inloggningen</button>
        </section>
      )}
      <section className="card card-wait stack">
        <h2 className="h2">Börja om</h2>
        <ResetButton onReset={resetDemo} />
      </section>
    </div>
  );
}
