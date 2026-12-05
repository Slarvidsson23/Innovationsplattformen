import { Link, useNavigate } from 'react-router-dom';
import { useTour } from '../components/TourMenu';
import { useStore } from '../store/StoreContext';
import { Icon } from '../components/ui';
import { ProcessMap, Tag } from '../components/kit';
import { isCase } from './Cases';

export default function Start() {
  const { deviceDrafts, login, me, db, mode } = useStore();
  const tour = useTour();
  const featured = db.needs.find((n) => isCase(n) && !['Akademiska sjukhuset', 'Lasarettet i Enköping', 'Nära vård och hälsa', 'Folktandvården'].includes(n.unit));
  const nav = useNavigate();
  const as = (id: string, to: string) => { login(id); nav(to); };

  return (
    <div className="page stack-lg">
      <section>
        <p className="eyebrow" style={{ color: 'var(--action)' }}>För alla som arbetar i Region Uppsala</p>
        <h1 className="display" style={{ marginTop: 10, maxWidth: 760 }}>Vad behöver fungera bättre hos er?</h1>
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
          <h2 style={{ fontSize: 22, marginTop: 18, color: '#fff' }}>Beskriv ett problem</h2>
          <p className="muted" style={{ marginTop: 8 }}>En fråga i taget. Det går bra att svara ”det vet vi inte ännu”.</p>
          <p style={{ marginTop: 18, fontWeight: 600 }}>Börja här · ungefär 5 minuter →</p>
        </Link>
        <Link to="/stod" className="card card-link">
          <span className="icon-box" style={{ background: 'var(--action-tint)' }}><Icon name="search" color="var(--action)" /></span>
          <h2 style={{ fontSize: 22, marginTop: 18 }}>Hitta stöd</h2>
          <p className="muted" style={{ marginTop: 8 }}>Se vem som kan hjälpa till med vad, hur länge och vad det kräver av er. Läs också fall från andra verksamheter.</p>
          <p style={{ marginTop: 18, fontWeight: 600, color: 'var(--action)' }}>Stöd, metoder och fall →</p>
        </Link>
        <Link to="/behov" className="card card-link">
          <span className="icon-box" style={{ background: 'var(--progress-tint)' }}><Icon name="layers" color="var(--progress)" /></span>
          <h2 style={{ fontSize: 22, marginTop: 18 }}>Följ mina behov</h2>
          <p className="muted" style={{ marginTop: 8 }}>Se beskedet, vem som gör nästa steg och vad som väntar på dig. Avslutade behov finns kvar och kan väckas igen.</p>
          <p className="start-progress-link" style={{ marginTop: 18, fontWeight: 600 }}>Mina behov →</p>
        </Link>
      </section>
      <p className="small" style={{ marginTop: -12 }}><Icon name="book" size={16} /> <Link to="/metoder"><b>Metodbanken</b></Link>: metoder för att förstå problemet, pröva i liten skala och besluta, med steg och verktyg. <span style={{ marginLeft: 12 }} /><Icon name="mail" size={16} /> Hellre mejla? Skriv till <b>innovation@regionuppsala.se</b>, så gör vi det till ett behov och svarar direkt. <Link to="/epost">Så går det till</Link></p>

      <section className="card stack-lg" aria-labelledby="loftet">
        <div className="section-h">
          <div className="stack" style={{ gap: 6 }}>
            <span className="eyebrow"><Icon name="route" size={16} /> Så fungerar det</span>
            <h2 id="loftet" className="h2" style={{ fontSize: '1.5rem' }}>Ett begripligt besked inom en vecka, och sedan vet du alltid vem som gör nästa steg</h2>
          </div>
          <Link to="/process" className="link-tertiary">Hela processen <Icon name="arrow" size={14} /></Link>
        </div>
        <ProcessMap linkTo={(x) => `/process?steg=${x}`} />
      </section>

      {featured && (
        <section className="split" aria-labelledby="fall-h">
          <div className="main stack" style={{ gap: 6 }}>
            <span className="eyebrow"><Icon name="map" size={16} /> Ett fall utanför vården</span>
            <h2 id="fall-h" className="h2" style={{ fontSize: '1.5rem' }}>{featured.title}</h2>
            <p className="lead" style={{ fontSize: '1.05rem' }}><span className="muted">Först trodde de:</span> <i>{featured.formulations[0]?.text}</i>. <span className="muted">Lärdom:</span> <b>{featured.assignment?.nextTimeAnswer}</b></p>
            <span className="row" style={{ gap: 4 }}><Tag value={featured.unit} /><Tag value={featured.theme} /></span>
          </div>
          <div className="side stack"><Link to={`/fall/${featured.id}`} className="btn">Läs fallet <Icon name="arrow" size={16} /></Link><Link to="/fall" className="link-tertiary">Alla fall</Link></div>
        </section>
      )}

      <section className="card card-tint" aria-labelledby="prova">
        <h2 id="prova" className="h2">Prova hela fallet i demonstrationen</h2>
        <p className="small" style={{ marginTop: 6 }}>Prova olika roller och se följden av varandras handlingar. Byt roll när som helst under Prova en roll uppe till höger.</p>
        {mode !== 'server' && <p style={{ marginTop: 10 }}><button className="btn btn-primary btn-small" onClick={() => tour.start()}>Låt en guidad tur visa dig, fem minuter</button> <span className="xs muted">Turen byter roll åt dig och kan göra varje steg.</span></p>}
        <ol className="stack small" style={{ marginTop: 14, paddingLeft: 18 }}>
          <li><button className="btn btn-small" onClick={() => as('lina', '/guide')}>Lina, medarbetare</button> beskriver ett problem med egna ord och ber om besked.</li>
          <li><button className="btn btn-small" onClick={() => as('erik', '/samordning')}>Erik, samordnare</button> ger besked och lämnar över frågor.</li>
          <li><button className="btn btn-small" onClick={() => as('anna', '/idag')}>Anna, IT-centrum</button> svarar ”inte nu” på en överlämning.</li>
          <li><button className="btn btn-small" onClick={() => as('sara', '/behov/behov-trafik')}>Sara, chef</button> väljer en annan väg efter beskedet.</li>
          <li><button className="btn btn-small" onClick={() => as('jonas', '/idag')}>Jonas, arbetsledare</button> tar över och bekräftar avslutet.</li>
          <li><button className="btn btn-small" onClick={() => as('malin', '/matt')}>Malin, förvaltningsdirektör</button> följer mål och mått och beslutar om hinder.</li>
          <li><button className="btn btn-small" onClick={() => as('bengt', '/oversikt/paverkan')}>Bengt, politiker i regionstyrelsen</button> ser ledningsunderlaget, aldrig enskilda personer.</li>
        </ol>
      </section>
    </div>
  );
}
