import { useState } from 'react';
import { useStore } from '../store/StoreContext';
import { ALL_ORGS_FOR_FORM, NIVAER, STODROLLER, forvaltning, type Niva } from '../content/organisation';
import { canSeeOverview } from '../domain/org';

/** Personens plats i regionen: förvaltning, enhet, nivå och eventuell stödroll. */
export function OrgForm({ onboarding }: { onboarding?: boolean } = {}) {
  const { me, setOrg, mode } = useStore();
  const [f, setF] = useState(me?.forvaltningId ?? 'ledningskontoret');
  const [enhet, setEnhet] = useState(me?.enhet ?? '');
  const [level, setLevel] = useState<Niva>(me?.level ?? 'medarbetare');
  const [roll, setRoll] = useState(me?.stodrollId ?? '');
  const [job, setJob] = useState(me?.jobTitle ?? '');
  const [name, setName] = useState(me?.name ?? '');
  if (!me) return null;
  const org = forvaltning(f);
  const political = f === 'politik';
  const levels = NIVAER.filter((n) => (political ? n.id === 'politiker' || n.id === 'politiskt_stod' : n.id !== 'politiker' && n.id !== 'politiskt_stod'));
  const lvl = levels.some((n) => n.id === level) ? level : levels[0].id;
  const changed = (onboarding && name.trim().length > 1) || f !== me.forvaltningId || enhet !== (me.enhet ?? '') || lvl !== me.level || roll !== (me.stodrollId ?? '') || job !== (me.jobTitle ?? '');
  const preview = { ...me, level: lvl, isCoordinator: ['innovationsradgivare', 'innovationsledare'].includes(roll) };

  return (
    <section className="card stack" aria-labelledby="plats">
      <div>
        <h2 id="plats" className="h2">Din plats i regionen</h2>
        <p className="small muted">Förvaltningarna och rollerna är Region Uppsalas. Nivån styr vad du ser av sammanställningar över många behov. Din profil syns fortfarande bara för dig.</p>
      </div>
      <div className="form-grid">
        {onboarding && (
          <div className="field" style={{ gridColumn: '1 / -1' }}>
            <label htmlFor="org-namn">Ditt namn</label>
            <input id="org-namn" type="text" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Förnamn Efternamn" />
          </div>
        )}
        <div className="field">
          <label htmlFor="org-f">Förvaltning</label>
          <select id="org-f" className="input" value={f} onChange={(e) => { setF(e.target.value); setEnhet(''); }}>
            {ALL_ORGS_FOR_FORM.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
          {org && <span className="xs muted">{org.area}{org.organ ? `. Styrs av ${org.organ.toLowerCase().startsWith('region') ? org.organ : org.organ.charAt(0).toLowerCase() + org.organ.slice(1)}.` : ''}</span>}
        </div>
        <div className="field">
          <label htmlFor="org-e">{political ? 'Styrelse eller nämnd' : 'Avdelning, enhet eller verksamhet'}</label>
          <input id="org-e" type="text" list="org-e-list" value={enhet} onChange={(e) => setEnhet(e.target.value)} placeholder={org?.parts[0]} />
          <datalist id="org-e-list">{org?.parts.map((p) => <option key={p} value={p} />)}</datalist>
        </div>
        <div className="field">
          <label htmlFor="org-n">Nivå</label>
          <select id="org-n" className="input" value={lvl} onChange={(e) => setLevel(e.target.value as Niva)}>
            {levels.map((n) => <option key={n.id} value={n.id}>{n.label}</option>)}
          </select>
          <span className="xs muted">{NIVAER.find((n) => n.id === lvl)?.help}</span>
        </div>
        {!political && (
          <div className="field">
            <label htmlFor="org-r">Roll i en stödfunktion</label>
            <select id="org-r" className="input" value={roll} onChange={(e) => setRoll(e.target.value)}>
              <option value="">Ingen. Jag arbetar i verksamheten</option>
              {STODROLLER.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
            </select>
            <span className="xs muted">{roll ? 'Du tar emot frågor för stödfunktionen och syns som kontakt i stödkatalogen.' : 'Välj en roll om du tar emot frågor från verksamheterna.'}{mode === 'server' && ['innovationsradgivare', 'innovationsledare'].includes(roll) && !me.isCoordinator ? ' Rollen som mottagning för nya behov ges av en administratör.' : ''}</span>
          </div>
        )}
        {!political && !roll && lvl === 'medarbetare' && (
          <div className="field">
            <label htmlFor="org-j">Yrkestitel</label>
            <input id="org-j" type="text" value={job} onChange={(e) => setJob(e.target.value)} placeholder="Till exempel Sjuksköterska" />
          </div>
        )}
      </div>
      <p className="xs muted">
        {canSeeOverview(preview) ? 'Du kommer att se sammanställningar över många behov, men aldrig vad enskilda personer har gjort.' : 'Du ser de behov du deltar i. Sammanställningar över många behov är för stödteamet och ledningen, från verksamhetschef och uppåt.'}
      </p>
      <div className="row">
        <button className="btn btn-primary" disabled={!changed} onClick={() => setOrg({ name: onboarding ? name : undefined, forvaltningId: f, enhet, level: lvl, stodrollId: political ? undefined : roll || undefined, jobTitle: job })}>{onboarding ? 'Kom igång' : 'Spara'}</button>
      </div>
    </section>
  );
}
