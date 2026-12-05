import { ResetButton } from '../components/ResetButton';
import { useStore } from '../store/StoreContext';
import { DEFAULT_PREFS } from '../store/seed';

export default function Profile() {
  const { me, prefs, setPrefs, resetDemo } = useStore();
  if (!me) return <div className="page page-narrow"><h1 className="h1">Min profil</h1><p className="lead">Logga in uppe till höger för att se din profil.</p></div>;
  const radio = <K extends 'detail' | 'tips' | 'digest'>(k: K, options: [typeof prefs[K], string][]) => (
    <div className="stack" role="radiogroup">
      {options.map(([v, label]) => (
        <label key={String(v)} className={`checkbox ${prefs[k] === v ? 'checked' : ''}`}>
          <input type="radio" name={k} checked={prefs[k] === v} onChange={() => setPrefs({ [k]: v } as never)} /> <span>{label}</span>
        </label>
      ))}
    </div>
  );
  return (
    <div className="page page-narrow stack-lg">
      <div>
        <h1 className="h1">Min profil</h1>
        <p className="lead">{me.name}, {me.title}, {me.unit}</p>
      </div>
      <section className="card stack"><h2 className="h2">Tips och handledning</h2>{radio('tips', [['manga', 'Visa tips när de passar'], ['fa', 'Visa färre tips'], ['av', 'Inga tips']])}</section>
      <section className="card stack"><h2 className="h2">Detaljnivå</h2>{radio('detail', [['kort', 'Kort: visa det viktigaste först'], ['utforlig', 'Utförlig: visa mer direkt']])}</section>
      <section className="card stack"><h2 className="h2">Notiser</h2>{radio('digest', [['direkt', 'Direkt'], ['dagligen', 'Samlat en gång om dagen'], ['veckovis', 'Samlat en gång i veckan']])}</section>
      <section className="card stack">
        <h2 className="h2">Milstolpar</h2>
        <label className={`checkbox ${prefs.milestones ? 'checked' : ''}`}><input type="checkbox" checked={prefs.milestones} onChange={(e) => setPrefs({ milestones: e.target.checked })} /> <span>Visa milstolpar, till exempel ”Första testet genomfört”. Inga poäng och inga topplistor.</span></label>
      </section>
      <section className="card stack" aria-labelledby="vet">
        <h2 id="vet" className="h2">Det här vet verktyget om dig</h2>
        <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
          <li>Namn, titel och enhet (i en riktig version från regionens katalog)</li>
          <li>Dina val på den här sidan</li>
          <li>Tips du har dolt: {prefs.dismissedTips.length}</li>
          <li>Tips du har bedömt: {Object.keys(prefs.tipFeedback).length}</li>
        </ul>
        <p className="small muted">Verktyget tolkar aldrig känslor och bedömer inte medarbetare. Din profil syns bara för dig.</p>
        <button className="btn" style={{ alignSelf: 'flex-start' }} onClick={() => setPrefs(DEFAULT_PREFS)}>Återställ mina val</button>
      </section>
      <section className="card card-wait stack">
        <h2 className="h2">Demonstrationsdata</h2>
        <p className="small">Återställ alla behov och personer till utgångsläget. Det påverkar bara den här webbläsaren.</p>
        <ResetButton onReset={resetDemo} />
      </section>
    </div>
  );
}
