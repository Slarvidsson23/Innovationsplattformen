import { useStore } from '../store/StoreContext';
import { apiIndex, casesFeed, methodsFeed } from '../domain/openData';

export default function OpenData() {
  const { db } = useStore();
  const cases = casesFeed(db);
  const example = JSON.stringify(cases[0], null, 2);
  return (
    <div className="page page-narrow stack-lg">
      <div>
        <h1 className="h1">Öppna data</h1>
        <p className="lead" style={{ marginTop: 6 }}>Fall och metoder från plattformen finns som öppna JSON-filer, så att andra system, regioner och kommuner kan använda dem. Fallen innehåller inga personuppgifter.</p>
      </div>
      <section className="card stack">
        <h2 className="h2" style={{ fontSize: 18 }}>Filer</h2>
        <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
          <li><a href="api/index.json">api/index.json</a>: beskrivning och version {apiIndex().version}</li>
          <li><a href="api/fall.json">api/fall.json</a>: {cases.length} fall med problembild, test, vardagsförändring, uppföljning och lärdom</li>
          <li><a href="api/metoder.json">api/metoder.json</a>: {methodsFeed().length} metodkort med tips, övning, mall och kunskapsgrund</li>
        </ul>
        <p className="xs muted">Filerna skapas vid varje bygge och ligger bredvid sidan, till exempel på GitHub Pages. Fältet ursprung visar om ett fall är verifierat av verksamheten eller ett demoexempel. Med server finns ett API som bara lämnar ut verifierade fall, beskrivet i <a href="api/openapi.json">api/openapi.json</a>.</p>
      </section>
      <section className="card stack">
        <h2 className="h2" style={{ fontSize: 18 }}>Licens</h2>
        <p className="small">Öppna data är fria att använda, även kommersiellt och utan att ange källa, enligt <a href="https://creativecommons.org/publicdomain/zero/1.0/deed.sv">CC0 1.0</a>. Koden till verktyget är licensierad under <a href="https://joinup.ec.europa.eu/collection/eupl/eupl-text-eupl-12">EUPL 1.2</a>.</p>
      </section>
      <section className="card stack">
        <h2 className="h2" style={{ fontSize: 18 }}>Exempel: ett fall</h2>
        <pre className="export" style={{ maxHeight: 420 }}>{example}</pre>
      </section>
    </div>
  );
}
