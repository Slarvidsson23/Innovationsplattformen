import { useEffect, useMemo, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../store/StoreContext';
import { LearnNav } from '../components/SubNav';
import { MedalSvg, PageHeader } from '../components/kit';
import { Icon } from '../components/ui';
import { TIER_LABEL, medalsFor, unseen } from '../domain/achievements';

/** Medaljer: tre nivåer per förmåga, räknade på det personen har gjort. Bara för personen själv. */
export default function MedalsPage() {
  const { db, me, prefs, setPrefs } = useStore();
  const states = useMemo(() => (me ? medalsFor(db, me.id, prefs) : []), [db, me, prefs]);
  const fresh = useMemo(() => new Set(unseen(states, prefs).map((m) => m.def.id)), [states]); // eslint-disable-line react-hooks/exhaustive-deps
  // Markera nya medaljer som sedda efter att animeringen har visats.
  useEffect(() => {
    if (!me || !prefs.gamification || fresh.size === 0) return;
    const t = window.setTimeout(() => setPrefs({ medalsSeen: [...new Set([...(prefs.medalsSeen ?? []), ...states.filter((m) => m.tier !== 'ingen').map((m) => `${m.def.id}:${m.tier}`)])] }), 2500);
    return () => window.clearTimeout(t);
  }, [me?.id, fresh.size]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!me) return <div className="page page-narrow"><PageHeader eyebrow="Medaljer" icon="medal" title="Logga in för att se dina medaljer" /></div>;
  if (!prefs.gamification) {
    return (
      <div className="page page-narrow stack-lg">
        <LearnNav />
        <PageHeader eyebrow="Medaljer" icon="medal" title="Spelinslagen är avstängda" lead="Du har valt bort milstolpar, märken och medaljer. Du kan slå på dem igen när du vill."
          primary={<button className="btn btn-primary" onClick={() => setPrefs({ gamification: true })}>Slå på spelinslag</button>} />
      </div>
    );
  }
  const earned = states.filter((m) => m.tier !== 'ingen');
  const nextUp = [...states].filter((m) => m.next).sort((a, b) => b.progress - a.progress)[0];

  return (
    <div className="page stack-lg">
      <LearnNav />
      <PageHeader eyebrow="Medaljer" icon="medal" title={earned.length ? `Du har ${earned.length} av ${states.length} medaljer` : 'Din första medalj väntar'}
        lead="Medaljerna visar vad du har lärt dig genom att göra. De syns bara för dig, jämförs aldrig med andra och ger inga poäng."
        primary={nextUp ? <Link to={nextUp.def.how.to} className="btn btn-primary"><Icon name="arrow" size={18} /> {nextUp.def.how.text}</Link> : undefined}
        secondary={<Link to="/profil" className="btn btn-ghost">Stäng av spelinslag</Link>} />

      {nextUp && (
        <section className="card card-tint row" style={{ gap: 18, alignItems: 'center' }} aria-label="Närmast nästa nivå">
          <MedalSvg tier={nextUp.tier === 'ingen' ? 'brons' : nextUp.tier === 'brons' ? 'silver' : 'guld'} icon={nextUp.def.icon} size={56} />
          <div className="stack" style={{ gap: 6, flex: '1 1 260px' }}>
            <span className="eyebrow">Närmast nästa nivå</span>
            <b>{nextUp.def.name}: {nextUp.count} av {nextUp.next} {nextUp.def.unit}</b>
            <div className="progress-line" aria-hidden="true"><span style={{ width: `${nextUp.progress * 100}%` }} /></div>
            <span className="small muted"><i>{nextUp.def.why}</i></span>
          </div>
        </section>
      )}

      <section className="medals" aria-label="Alla medaljer">
        {states.map((m, i) => (
          <article key={m.def.id} className={`medal-card ${m.tier === 'ingen' ? 'locked' : ''} ${fresh.has(m.def.id) ? 'new' : ''}`} style={{ '--i': i } as CSSProperties}
            aria-label={`${m.def.name}, ${TIER_LABEL[m.tier]}. ${m.count} ${m.def.unit}.`}>
            <MedalSvg tier={m.tier} icon={m.def.icon} i={i} />
            <b style={{ fontSize: '1.05rem' }}>{m.def.name}</b>
            <span className="chip" style={m.tier === 'ingen' ? undefined : { background: 'var(--lilja-t)', color: 'var(--lilja-dd)' }}>{TIER_LABEL[m.tier]}</span>
            <span className="medal-steps" aria-hidden="true">{m.def.steps.map((s, j) => <i key={s} className={m.count >= s ? 'on' : ''} title={`${['Brons', 'Silver', 'Guld'][j]}: ${s}`} />)}</span>
            <span className="small">{m.def.what}</span>
            <span className="xs muted tabular">{m.count} {m.def.unit}{m.next ? ` · nästa nivå vid ${m.next}` : ' · högsta nivån'}</span>
            {m.next && <Link to={m.def.how.to} className="link-tertiary">{m.def.how.text} <Icon name="arrow" size={14} /></Link>}
          </article>
        ))}
      </section>

      <p className="tertiary"><Icon name="shield" size={14} /> Medaljerna räknas på det som redan registreras i arbetet. Chefer och stödteam ser dem aldrig. Forskningen om märken i arbetslivet visar att de stärker motivationen när de upplevs som erkännande av lärande, inte som kontroll.</p>
    </div>
  );
}
