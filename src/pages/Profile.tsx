import { useState } from 'react';
import { LoginHint } from '../components/hint';
import { Link } from 'react-router-dom';
import { ResetButton } from '../components/ResetButton';
import { useStore } from '../store/StoreContext';
import { DEFAULT_PREFS } from '../store/seed';
import { answerSuggestion, derivedLens, exportProfile, inferences, LENS_LABEL } from '../domain/adapt';
import type { Preferences, RoleLens } from '../domain/types';
import { METHODS } from '../content/methods';
import { experiencesOf } from '../domain/colleagues';
import { OrgForm } from '../components/OrgForm';
import { MyDataPanel } from '../components/MyDataPanel';

const EXP_LABEL = { ny: 'Ny', nagon: 'Viss erfarenhet', van: 'Van' } as const;
const KIND_METHOD: Record<string, string> = { test: 'test', aterblick: 'beslutsanteckning', infor: 'oversikt' };

export default function Profile() {
  const { me, prefs, setPrefs, resetDemo, db, toast } = useStore();
  const [showExport, setShowExport] = useState(false);
  if (!me) return <div className="page page-narrow"><h1 className="h1">Min profil</h1><p className="lead"><LoginHint /> för att se din profil.</p></div>;

  const radio = <K extends 'detail' | 'tips' | 'digest' | 'representation' | 'language' | 'channel'>(k: K, options: [Preferences[K], string][]) => (
    <div className="stack" role="radiogroup">
      {options.map(([v, label]) => (
        <label key={String(v)} className={`checkbox ${prefs[k] === v ? 'checked' : ''}`}>
          <input type="radio" name={k} checked={prefs[k] === v} onChange={() => setPrefs({ [k]: v } as Partial<Preferences>)} /> <span>{label}</span>
        </label>
      ))}
    </div>
  );
  const all = inferences(prefs);
  const themes = [...new Set(db.needs.filter((n) => n.status !== 'utkast').map((n) => n.theme))].sort();
  // Förslag att uppdatera självskattningen efter genomförda moment. Personen avgör.
  const done = new Set(experiencesOf(db, me.id).map((e) => KIND_METHOD[e.kind]).filter(Boolean));
  const expSuggest = [...done].filter((id) => !prefs.experience[id] || prefs.experience[id] === 'ny');
  const json = exportProfile(me.name, prefs);

  return (
    <div className="page page-narrow stack-lg">
      <div>
        <h1 className="h1">Min profil</h1>
        <p className="lead">{me.name}, {me.title}, {me.unit}</p>
        <p className="small muted" style={{ marginTop: 6 }}>Din profil syns bara för dig. Chefer ser den aldrig, och den används aldrig för att jämföra eller bedöma personer.</p>
      </div>

      <OrgForm key={me.id} />
      {me.isCoordinator && <AwayForm />}

      <section className="card stack" aria-labelledby="startvy">
        <h2 id="startvy" className="h2">Din startsida</h2>
        <p className="small muted">Verktyget föreslår {LENS_LABEL[derivedLens(db, me.id)].title.toLowerCase()} utifrån din roll i behoven. Du kan välja själv.</p>
        <select className="input" aria-labelledby="startvy" value={prefs.lens} onChange={(e) => setPrefs({ lens: e.target.value as '' | RoleLens })}>
          <option value="">Låt verktyget välja ({LENS_LABEL[derivedLens(db, me.id)].title})</option>
          {(Object.keys(LENS_LABEL) as RoleLens[]).map((k) => <option key={k} value={k}>{LENS_LABEL[k].title}: {LENS_LABEL[k].focus.toLowerCase()}</option>)}
        </select>
      </section>

      <section className={`card stack ${prefs.learningConsent === 'ej_tillfragad' ? 'card-accent' : ''}`} aria-labelledby="inlarning">
        <h2 id="inlarning" className="h2">Får verktyget lära sig hur du arbetar?</h2>
        <p className="small">Om du säger ja sparar verktyget vilka vyer du väljer, till exempel lista eller tidslinje, och föreslår ändringar. Det ändrar aldrig något utan att fråga. Om du säger nej sparas inga sådana val.</p>
        <div className="row">
          <button className={`btn ${prefs.learningConsent === 'ja' ? 'btn-primary' : ''}`} aria-pressed={prefs.learningConsent === 'ja'} onClick={() => setPrefs({ learningConsent: 'ja' })}>Ja, lär dig</button>
          <button className={`btn ${prefs.learningConsent === 'nej' ? 'btn-primary' : ''}`} aria-pressed={prefs.learningConsent === 'nej'} onClick={() => setPrefs({ learningConsent: 'nej', viewChoices: {}, inferenceAccepted: prefs.inferenceAccepted.filter((id) => !all.find((i) => i.id === id)?.learned) })}>Nej tack</button>
        </div>
        <p className="xs muted">{prefs.learningConsent === 'ja' ? 'Du har sagt ja. Du kan ändra dig när som helst, och då raderas det som sparats.' : prefs.learningConsent === 'nej' ? 'Du har sagt nej. Inga användningsmönster sparas.' : 'Du har inte svarat än. Tills dess sparas inga användningsmönster.'} Verktyget tolkar aldrig känslor.</p>
      </section>

      <section className="card stack" aria-labelledby="forslag">
        <h2 id="forslag" className="h2">Förslag från verktyget</h2>
        {all.length === 0 ? <p className="small muted">Inga förslag just nu. De kommer när du gör samma val flera gånger, bedömer tips eller gör övningar.</p> : (
          <ul className="stack" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {all.map((i) => {
              const yes = prefs.inferenceAccepted.includes(i.id), no = prefs.inferenceOff.includes(i.id);
              return (
                <li key={i.id} className="card card-tight stack" style={{ gap: 6 }}>
                  <span className="small"><b>{i.question}</b></span>
                  <span className="xs muted">{i.because} {i.learned ? 'Inlärt ur dina val.' : 'Bygger på något du själv gjort.'}</span>
                  <div className="row">
                    {yes ? <><span className="chip chip-good">Godkänt: {i.text.toLowerCase()}</span><button className="btn btn-small" onClick={() => setPrefs(answerSuggestion(prefs, i.id, false))}>Ångra</button></>
                      : no ? <><span className="chip">Avböjt</span><button className="btn btn-small" onClick={() => setPrefs(answerSuggestion(prefs, i.id, true))}>Godkänn ändå</button></>
                      : <><button className="btn btn-small btn-primary" onClick={() => setPrefs(answerSuggestion(prefs, i.id, true))}>Ja</button><button className="btn btn-small" onClick={() => setPrefs(answerSuggestion(prefs, i.id, false))}>Nej tack</button></>}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="card stack"><h2 className="h2">Bild eller text</h2>{radio('representation', [['auto', 'Låt mig välja i stunden'], ['visuell', 'Visa översikter som bilder och diagram'], ['text', 'Visa översikter som text och tabeller']])}</section>
      <section className="card stack"><h2 className="h2">Detaljnivå</h2>{radio('detail', [['kort', 'Kort: det viktigaste först, resten går att fälla ut'], ['utforlig', 'Utförlig: visa mer direkt']])}</section>
      <section className="card stack">
        <h2 className="h2">Språk</h2>
        {radio('language', [['klarsprak', 'Klarspråk'], ['lattlast', 'Lättläst svenska'], ['engelska', 'Engelska']])}
        <p className="xs muted">{prefs.language === 'lattlast' ? 'I demonstrationen gäller lättläst svenska behovsguiden.' : prefs.language === 'engelska' ? 'Engelska finns inte i demonstrationen ännu. Texterna visas på klarspråk.' : 'Alla texter skrivs på klarspråk.'}</p>
      </section>

      <section className="card stack"><h2 className="h2">Tips i arbetet</h2><p className="small muted">Tips visas där du arbetar, kopplade till det du gör just då. Högst ett tips per vy.</p>{radio('tips', [['manga', 'Visa tips när de passar'], ['fa', 'Visa färre tips'], ['av', 'Inga tips']])}</section>

      <section className="card stack" aria-labelledby="erfarenhet">
        <h2 id="erfarenhet" className="h2">Din erfarenhet</h2>
        <p className="small muted">Styr hur mycket stöd som visas. Ny ger mer handledning, van ger mindre. Det är din egen bedömning och visas inte för någon annan.</p>
        {expSuggest.length > 0 && <div className="card card-tight card-tint small">Du har gjort {expSuggest.map((id) => METHODS.find((m) => m.id === id)?.action.toLowerCase()).join(' och ')} i ett behov. Vill du uppdatera din erfarenhet? <button className="btn btn-small" style={{ marginLeft: 8 }} onClick={() => setPrefs({ experience: { ...prefs.experience, ...Object.fromEntries(expSuggest.map((id) => [id, 'nagon'])) } })}>Ja, sätt viss erfarenhet</button></div>}
        <div className="stack" style={{ gap: 6 }}>
          {METHODS.map((m) => (
            <div key={m.id} className="row between exp-row">
              <span className="small">{m.action}</span>
              <div className="seg" role="group" aria-label={`Erfarenhet: ${m.action}`}>
                {(Object.keys(EXP_LABEL) as (keyof typeof EXP_LABEL)[]).map((k) => <button key={k} aria-pressed={(prefs.experience[m.id] ?? 'ny') === k} onClick={() => setPrefs({ experience: { ...prefs.experience, [m.id]: k } })}>{EXP_LABEL[k]}</button>)}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="card stack" aria-labelledby="intressen">
        <h2 id="intressen" className="h2">Intresseområden</h2>
        <p className="small muted">Fall, signaler och utmaningar inom dina intresseområden visas först.</p>
        <div className="row">
          {themes.map((t) => {
            const on = prefs.interests.includes(t);
            return <button key={t} className={`btn btn-small ${on ? 'btn-primary' : ''}`} aria-pressed={on} onClick={() => setPrefs({ interests: on ? prefs.interests.filter((x) => x !== t) : [...prefs.interests, t] })}>{t}</button>;
          })}
        </div>
      </section>

      <section className="card stack">
        <h2 className="h2">Notiser</h2>
        {radio('channel', [['verktyget', 'Bara i verktyget'], ['epost', 'Även med e-post (finns inte i demonstrationen)']])}
        {radio('digest', [['direkt', 'Direkt'], ['dagligen', 'Samlat en gång om dagen'], ['veckovis', 'Samlat en gång i veckan']])}
        <p className="xs muted">Verktyget skickar aldrig påminnelser som pressar eller räknar svitar.</p>
      </section>

      <section className="card stack">
        <h2 className="h2">Spelinslag</h2>
        <label className={`checkbox ${prefs.gamification ? 'checked' : ''}`}><input type="checkbox" checked={prefs.gamification} onChange={(e) => setPrefs({ gamification: e.target.checked, milestones: e.target.checked })} /> <span>Visa milstolpar, lärandemärken, utmaningar som teamet väljer och upptäcktskartan.</span></label>
        <p className="xs muted">Inga poäng, topplistor eller svitar. Allt fungerar likadant utan spelinslag.</p>
      </section>

      <section className="card stack">
        <h2 className="h2">Frivillig övning</h2>
        <p className="small muted">En fråga om dagen, vald efter din roll och det du arbetar med. Skild från tipsen.</p>
        <label className={`checkbox ${prefs.exercises ? 'checked' : ''}`}><input type="checkbox" checked={prefs.exercises} onChange={(e) => setPrefs({ exercises: e.target.checked })} /> <span>Visa dagens övning</span></label>
      </section>

      <section className="card stack">
        <h2 className="h2">Hitta en kollega</h2>
        <p className="small muted">Andra kan se vad du gjort i behoven och skicka en fråga. Pågående arbete visas med namn bara för dem som redan har tillgång. <Link to="/kollegor">Till Hitta en kollega</Link></p>
        <label className={`checkbox ${prefs.findable ? 'checked' : ''}`}><input type="checkbox" checked={prefs.findable} onChange={(e) => setPrefs({ findable: e.target.checked })} /> <span>Synas i Hitta en kollega</span></label>
      </section>

      <section className="card stack" aria-labelledby="vet">
        <h2 id="vet" className="h2">Det här vet verktyget om dig</h2>
        <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
          <li>Namn, titel och enhet (i en riktig version från regionens katalog)</li>
          <li>Dina val på den här sidan</li>
          <li>Tips du har dolt: {prefs.dismissedTips.length}, och bedömt: {Object.keys(prefs.tipFeedback).length}</li>
          <li>Sparade val mellan vyer: {Object.values(prefs.viewChoices).reduce((s, v) => s + v.length, 0)}{prefs.learningConsent !== 'ja' ? ' (sparas bara om du sagt ja till inlärning)' : ''}</li>
          <li>Övningar du har gjort: {Object.values(prefs.practice).reduce((s, p) => s + p.answered, 0)}</li>
        </ul>
        <div className="row">
          <button className="btn" onClick={() => { setShowExport(!showExport); try { navigator.clipboard?.writeText(json).then(() => toast('Din profil är kopierad som text.'), () => {}); } catch { /* visas nedan */ } }}>Exportera min profil</button>
          <button className="btn" onClick={() => setPrefs(DEFAULT_PREFS)}>Återställ allt</button>
        </div>
        {showExport && <pre className="export" aria-label="Din profil som text">{json}</pre>}
      </section>

      <section className="card card-wait stack">
        <h2 className="h2">Demonstrationsdata</h2>
        <p className="small">Återställ alla behov och personer till utgångsläget. Det påverkar bara den här webbläsaren.</p>
        <ResetButton onReset={resetDemo} />
      </section>
      <MyDataPanel />
    </div>
  );
}

/** Frånvaro för stödteamet: under perioden tar reserven över besked och frågor som behöver lämnas vidare. */
function AwayForm() {
  const { me, prefs, db, setAway } = useStore();
  const today = new Date().toISOString().slice(0, 10);
  const [f, setF] = useState({ from: prefs.away?.from ?? today, to: prefs.away?.to ?? today, backupId: prefs.away?.backupId ?? '' });
  const coords = db.people.filter((p) => p.isCoordinator && p.id !== me?.id);
  const backupOf = Object.entries(db.preferences).filter(([, p]) => p?.away?.backupId === me?.id && (p.away?.to ?? '') >= today).map(([pid, p]) => ({ who: db.people.find((x) => x.id === pid)?.name ?? pid, to: p!.away!.to }));
  return (
    <section className="card stack" aria-labelledby="franvaro">
      <h2 id="franvaro" className="h2">Frånvaro och reserv</h2>
      <p className="small muted">När du är borta får reserven det du håller i: nya behov som väntar på besked, frågor som ska lämnas vidare och begäran om mer stöd. Reserven blir medhjälpare i dina behov och får veta det direkt.</p>
      {prefs.away && <p className="small card card-tight card-tint">Du är borta {prefs.away.from} till {prefs.away.to}. Reserv: {db.people.find((p) => p.id === prefs.away!.backupId)?.name}. <button className="btn btn-small btn-ghost" onClick={() => setAway(null)}>Ta bort</button></p>}
      {backupOf.map((b) => <p key={b.who} className="small">Du är reserv för {b.who} till {b.to}.</p>)}
      <div className="row">
        <div className="field" style={{ flex: '1 1 150px' }}><label htmlFor="bort-fran">Från</label><input id="bort-fran" type="date" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} /></div>
        <div className="field" style={{ flex: '1 1 150px' }}><label htmlFor="bort-till">Till</label><input id="bort-till" type="date" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} /></div>
        <div className="field" style={{ flex: '1 1 200px' }}><label htmlFor="bort-reserv">Reserv</label><select id="bort-reserv" className="input" value={f.backupId} onChange={(e) => setF({ ...f, backupId: e.target.value })}><option value="">Välj …</option>{coords.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
      </div>
      <button className="btn btn-primary" style={{ alignSelf: 'flex-start' }} disabled={!f.backupId} onClick={() => setAway(f)}>Spara frånvaron</button>
    </section>
  );
}
