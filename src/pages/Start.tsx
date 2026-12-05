import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '../store/StoreContext';
import { Icon } from '../components/ui';

export default function Start() {
  const { deviceDrafts, login, me } = useStore();
  const nav = useNavigate();
  const as = (id: string, to: string) => { login(id); nav(to); };

  return (
    <div className="page stack-lg">
      <section>
        <p className="eyebrow" style={{ color: 'var(--action)' }}>För alla som arbetar i Region Uppsala</p>
        <h1 className="h1-xl" style={{ marginTop: 10, maxWidth: 760 }}>Vad behöver fungera bättre hos er?</h1>
        <p className="lead">Få hjälp att beskriva behovet, pröva ett arbetssätt eller ta reda på vad som krävs för att införa en lösning. Börja själv, få kontakt med rätt stöd eller lär av en verksamhet som redan har gjort något liknande.</p>
      </section>

      {deviceDrafts.length > 0 && !me && (
        <section className="card card-tint row between" aria-label="Dina utkast">
          <div>
            <p style={{ fontWeight: 700 }}>Du har {deviceDrafts.length === 1 ? 'ett utkast' : `${deviceDrafts.length} utkast`} på den här enheten</p>
            <p className="small muted">Ingen annan ser det. Det är inte skickat till någon.</p>
          </div>
          <Link className="btn" to={`/guide/${deviceDrafts.at(-1)!.id}`}>Fortsätt</Link>
        </section>
      )}

      <section className="grid" aria-label="Välj hur du vill börja">
        <Link to="/guide" className="card card-link choice-primary">
          <span className="icon-box" style={{ background: 'rgba(255,255,255,.16)' }}><Icon name="pen" color="#fff" /></span>
          <h2 style={{ fontSize: 22, marginTop: 18, color: '#fff' }}>Beskriv vad som behöver fungera bättre</h2>
          <p className="muted" style={{ marginTop: 8 }}>En fråga i taget. Det går bra att svara ”det vet vi inte ännu”.</p>
          <p style={{ marginTop: 18, fontWeight: 600 }}>Börja här · ungefär 5 minuter →</p>
        </Link>
        <Link to="/stod" className="card card-link">
          <span className="icon-box" style={{ background: 'var(--action-tint)' }}><Icon name="search" color="var(--action)" /></span>
          <h2 style={{ fontSize: 22, marginTop: 18 }}>Hitta stöd</h2>
          <p className="muted" style={{ marginTop: 8 }}>Se vem som kan hjälpa till med vad, hur länge och vad det kräver av er.</p>
          <p style={{ marginTop: 18, fontWeight: 600, color: 'var(--action)' }}>Stöd och metoder →</p>
        </Link>
        <Link to="/fall" className="card card-link">
          <span className="icon-box" style={{ background: 'var(--progress-tint)' }}><Icon name="book" color="var(--progress)" /></span>
          <h2 style={{ fontSize: 22, marginTop: 18 }}>Se hur andra gjort</h2>
          <p className="muted" style={{ marginTop: 8 }}>Fall: vad som hände, vad verksamheten lärde sig och vad nästa team kan pröva. Varje fall visar om det är dokumenterat eller ett demoexempel.</p>
          <p style={{ marginTop: 18, fontWeight: 600, color: 'var(--progress)' }}>Läs fallen →</p>
        </Link>
      </section>

      <section className="card split" aria-labelledby="loftet">
        <div style={{ flex: '1 1 280px' }}>
          <h2 id="loftet" className="h2">Vårt löfte till dig</h2>
          <p className="muted" style={{ marginTop: 8 }}>Du får ett begripligt besked. Du vet vem som tar emot din fråga och när du hör av den personen, även när svaret är att någon annan kan hjälpa er bättre.</p>
        </div>
        <ol className="grid" style={{ flex: '2 1 520px', listStyle: 'none', padding: 0, margin: 0 }}>
          {[['Beskriv', 'Med egna ord, när det passar er.'], ['Få besked', 'Med en namngiven mottagare och ett datum.'], ['Kom vidare', 'Och se hela tiden vem som gör nästa steg.']].map(([h, t], i) => (
            <li key={h} className="stack" style={{ gap: 6 }}>
              <span className="avatar">{i + 1}</span><strong>{h}</strong><span className="small muted">{t}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="card card-tint" aria-labelledby="prova">
        <h2 id="prova" className="h2">Prova hela fallet i demonstrationen</h2>
        <p className="small" style={{ marginTop: 6 }}>Logga in som olika personer och se följden av varandras handlingar. Byt person när som helst uppe till höger.</p>
        <ol className="stack small" style={{ marginTop: 14, paddingLeft: 18 }}>
          <li><button className="btn btn-small" onClick={() => as('lina', '/guide')}>Lina, medarbetare</button> beskriver ett problem med egna ord och ber om besked.</li>
          <li><button className="btn btn-small" onClick={() => as('erik', '/samordning')}>Erik, stödsamordnare</button> ger besked och lämnar över frågor.</li>
          <li><button className="btn btn-small" onClick={() => as('anna', '/idag')}>Anna, systemförvaltningen</button> svarar ”inte nu” på en överlämning.</li>
          <li><button className="btn btn-small" onClick={() => as('sara', '/behov/behov-trafik')}>Sara, chef</button> väljer en annan väg efter beskedet.</li>
          <li><button className="btn btn-small" onClick={() => as('jonas', '/idag')}>Jonas, lokal arbetsledare</button> tar över och bekräftar avslutet.</li>
        </ol>
      </section>
    </div>
  );
}
