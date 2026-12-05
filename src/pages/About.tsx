import { ResetButton } from '../components/ResetButton';
import { useStore } from '../store/StoreContext';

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
        <ol className="stack small" style={{ margin: 0, paddingLeft: 18 }}>
          <li>Logga in som <strong>Lina</strong> och beskriv ett behov med egna ord. Be om besked.</li>
          <li>Logga in som <strong>Erik</strong>. Öppna Samordning, lämna besked på Linas behov.</li>
          <li>Logga in som <strong>Anna</strong>. Svara ”inte nu” på frågan om visningslägen.</li>
          <li>Logga in som <strong>Erik</strong> igen och lämna tillbaka frågan med besked.</li>
          <li>Logga in som <strong>Sara</strong>. Välj en annan väg och bekräfta.</li>
          <li>Logga in som <strong>Jonas</strong>. Ta det föreslagna steget, markera det klart, och när Erik föreslagit avslut: bekräfta att ni tar över eller be om mer stöd.</li>
        </ol>
      </section>
      <section className="card card-wait stack">
        <h2 className="h2">Börja om</h2>
        <ResetButton onReset={resetDemo} />
      </section>
    </div>
  );
}
