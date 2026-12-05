// Inloggning med engångslänk via e-post (Supabase). Utan server visas demonstrationen direkt.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Session, SupabaseClient } from '@supabase/supabase-js';
import { getSupabase, serverActive, useDemo } from '../store/supabase';
import type { RemoteRepository } from '../store/remote';
import { StoreProvider } from '../store/StoreContext';
import { Icon } from './ui';

export function AuthGate({ children }: { children: ReactNode }) {
  const [sb, setSb] = useState<SupabaseClient | null>(null);
  const [Remote, setRemote] = useState<typeof RemoteRepository | null>(null);
  const [session, setSession] = useState<Session | null | undefined>(serverActive ? undefined : null);
  useEffect(() => {
    if (!serverActive) return;
    let off = () => {};
    let alive = true;
    // Klienten och serverkopplingen laddas parallellt, bara när servern används.
    void Promise.all([getSupabase(), import('../store/remote')]).then(([c, m]) => {
      if (!alive || !c) return;
      setSb(c); setRemote(() => m.RemoteRepository);
      void c.auth.getSession().then(({ data }) => setSession(data.session));
      const { data } = c.auth.onAuthStateChange((_e, s) => setSession(s));
      off = () => data.subscription.unsubscribe();
    });
    return () => { alive = false; off(); };
  }, []);
  const repo = useMemo(() => (sb && Remote && session ? new Remote(sb, session.user.id, (msg) => window.dispatchEvent(new CustomEvent('innov-fel', { detail: msg }))) : undefined), [sb, Remote, session?.user.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!serverActive) return <StoreProvider>{children}</StoreProvider>;
  if (session === undefined || !sb) return <div className="page page-narrow"><p className="lead">Laddar …</p></div>;
  if (!session) return <Login sb={sb} />;
  if (!repo) return <div className="page page-narrow"><p className="lead">Laddar …</p></div>;
  return <StoreProvider key={session.user.id} repository={repo}>{children}</StoreProvider>;
}

function Login({ sb }: { sb: SupabaseClient }) {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const send = async () => {
    setBusy(true); setError('');
    const { error: e } = await sb.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: window.location.origin + window.location.pathname } });
    setBusy(false);
    if (e) setError(e.message); else setSent(true);
  };
  return (
    <>
      <header className="topbar"><div className="topbar-in"><span className="brand"><span className="brand-mark"><Icon name="hub" size={20} /></span><span><b>Innovationsplattformen</b><small>Region Uppsala</small></span></span></div></header>
      <main className="page page-narrow stack-lg">
        <div className="stack" style={{ gap: 8 }}>
          <span className="eyebrow"><Icon name="user" size={16} /> Logga in</span>
          <h1 className="h1">{sent ? 'Kolla din e-post' : 'Logga in med en länk i e-posten'}</h1>
          <p className="lead">{sent ? <>Vi har skickat en inloggningslänk till <b>{email}</b>. Öppna den i den här webbläsaren. Länken går bara att använda en gång.</> : 'Skriv din e-postadress. Du får en länk som loggar in dig, utan lösenord.'}</p>
        </div>
        {!sent && (
          <form className="card stack" onSubmit={(e) => { e.preventDefault(); void send(); }}>
            <div className="field"><label htmlFor="epost">E-postadress</label><input id="epost" type="text" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="fornamn.efternamn@regionuppsala.se" /></div>
            {error && <p className="small card card-tight card-wait" role="alert">{error}</p>}
            <button className="btn btn-primary" disabled={busy || !/.+@.+\..+/.test(email)}>{busy ? 'Skickar …' : 'Skicka inloggningslänk'}</button>
          </form>
        )}
        <section className="tertiary-box stack" style={{ gap: 6 }}>
          <b className="small">Vill du bara titta?</b>
          <p className="small">Demonstrationen har påhittade personer och behov och sparar bara i din webbläsare.</p>
          <button className="btn btn-small" style={{ alignSelf: 'flex-start' }} onClick={() => useDemo(true)}>Öppna demonstrationen</button>
        </section>
        <p className="tertiary"><Icon name="shield" size={14} /> Det du skriver sparas hos regionens leverantör inom EU. Skriv inga patient- eller personuppgifter. <a href="#/om">Om verktyget och dina uppgifter</a></p>
      </main>
    </>
  );
}
