import { ResetButton } from '../components/ResetButton';
import { useStore } from '../store/StoreContext';
import { DEFAULT_PREFS } from '../store/seed';
import { derivedLens, inferences, LENS_LABEL } from '../domain/adapt';
import type { RoleLens } from '../domain/types';

export default function Profile() {
  const { me, prefs, setPrefs, resetDemo, db } = useStore();
  if (!me) return <div className="page page-narrow"><h1 className="h1">Min profil</h1><p className="lead">Logga in uppe till höger för att se din profil.</p></div>;
  const radio = <K extends 'detail' | 'tips' | 'digest' | 'representation'>(k: K, options: [typeof prefs[K], string][]) => (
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
      <section className="card stack" aria-labelledby="startvy">
        <h2 id="startvy" className="h2">Din startsida</h2>
        <p className="small muted">Verktyget föreslår {LENS_LABEL[derivedLens(db, me.id)].title.toLowerCase()} utifrån vad du gör i behoven. Du kan välja själv.</p>
        <select className="input" aria-labelledby="startvy" value={prefs.lens} onChange={(e) => setPrefs({ lens: e.target.value as '' | RoleLens })}>
          <option value="">Låt verktyget välja ({LENS_LABEL[derivedLens(db, me.id)].title})</option>
          {(Object.keys(LENS_LABEL) as RoleLens[]).map((k) => <option key={k} value={k}>{LENS_LABEL[k].title}: {LENS_LABEL[k].focus.toLowerCase()}</option>)}
        </select>
      </section>
      <section className="card stack"><h2 className="h2">Bild eller text</h2>{radio('representation', [['auto', 'Låt verktyget lära sig'], ['visuell', 'Visa översikter som bilder och diagram'], ['text', 'Visa översikter som text och tabeller']])}</section>
      <section className="card stack" aria-labelledby="lart">
        <h2 id="lart" className="h2">Det här har verktyget lärt sig om dig</h2>
        {inferences(prefs).length === 0 ? <p className="small muted">Inget ännu. När du gör samma val flera gånger, eller bedömer tips, föreslår verktyget en anpassning här.</p> : (
          <ul className="stack" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {inferences(prefs).map((i) => {
              const off = prefs.inferenceOff.includes(i.id);
              return (
                <li key={i.id} className="row between card card-tight" style={{ opacity: off ? 0.6 : 1 }}>
                  <span><b className="small">{i.text}</b><br /><span className="xs muted">{i.because}</span></span>
                  <button className="btn btn-small" onClick={() => setPrefs({ inferenceOff: off ? prefs.inferenceOff.filter((x) => x !== i.id) : [...prefs.inferenceOff, i.id] })}>{off ? 'Slå på igen' : 'Stäng av'}</button>
                </li>
              );
            })}
          </ul>
        )}
        <p className="xs muted">Slutsatserna bygger bara på dina egna val i verktyget. De visas för dig och ingen annan.</p>
      </section>
      <section className="card stack"><h2 className="h2">Tips i arbetet</h2><p className="small muted">Tips visas där du arbetar, kopplade till det du gör just då.</p>{radio('tips', [['manga', 'Visa tips när de passar'], ['fa', 'Visa färre tips'], ['av', 'Inga tips']])}</section>
      <section className="card stack">
        <h2 className="h2">Hitta en kollega</h2>
        <p className="small muted">Andra kan se vad du har gjort i behoven, till exempel att du lett ett test, och skicka en fråga till dig. Pågående arbete visas med namn bara för dem som redan har tillgång till behovet.</p>
        <label className={`checkbox ${prefs.findable ? 'checked' : ''}`}><input type="checkbox" checked={prefs.findable} onChange={(e) => setPrefs({ findable: e.target.checked })} /> <span>Synas i Hitta en kollega</span></label>
      </section>
      <section className="card stack">
        <h2 className="h2">Frivillig övning</h2>
        <p className="small muted">En fråga om dagen som tar en minut, vald efter din roll och det du arbetar med. Den är skild från tipsen och kan stängas av för sig.</p>
        <label className={`checkbox ${prefs.exercises ? 'checked' : ''}`}><input type="checkbox" checked={prefs.exercises} onChange={(e) => setPrefs({ exercises: e.target.checked })} /> <span>Visa dagens övning</span></label>
      </section>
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
          <li>Dina senaste val mellan vyer: {Object.values(prefs.viewChoices).reduce((s, v) => s + v.length, 0)}</li>
          <li>Övningar du har gjort: {Object.values(prefs.practice).reduce((s, p) => s + p.answered, 0)}</li>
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
