import { useState } from 'react';
import { useStore } from '../store/StoreContext';
import { Icon } from './ui';

/** De registrerades rättigheter: registerutdrag och borttagning av kontot. */
export function MyDataPanel() {
  const { me, exportMyData, deleteMyAccount, mode } = useStore();
  const [confirm, setConfirm] = useState('');
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!me) return null;
  const download = async () => {
    setBusy(true);
    const data = await exportMyData();
    setBusy(false);
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = `mina-uppgifter-${new Date().toISOString().slice(0, 10)}.json`; a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <section className="card stack" aria-labelledby="mina-h">
      <div><h2 id="mina-h" className="h2">Dina uppgifter</h2><p className="small muted">Du har rätt att få veta vad verktyget har om dig och att be om att kontot tas bort.</p></div>
      <div className="row">
        <button className="btn" disabled={busy} onClick={() => void download()}><Icon name="save" size={16} /> Ladda ned mina uppgifter</button>
        <button className="btn btn-ghost" onClick={() => setOpen(!open)}>Ta bort mitt konto</button>
      </div>
      {open && (
        <div className="card card-tight card-wait stack">
          <p className="small"><b>Det här händer:</b> dina inställningar, bevakningar och utkast tas bort{mode === 'server' ? ', och du loggas ut' : ''}. Behov du har skickat in är allmänna handlingar och finns kvar, men ditt namn ersätts med <i>Borttagen användare</i>.</p>
          <div className="field"><label htmlFor="radera">Skriv TA BORT för att bekräfta</label><input id="radera" type="text" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" /></div>
          <button className="btn btn-primary" style={{ alignSelf: 'flex-start' }} disabled={confirm.trim().toUpperCase() !== 'TA BORT' || busy} onClick={async () => { setBusy(true); await deleteMyAccount(); setBusy(false); }}>Ta bort kontot</button>
        </div>
      )}
      <p className="xs muted">Registerutdraget är en JSON-fil med din profil, dina inställningar, de behov du deltar i, dina notiser och dina frågor. Uttaget loggas.</p>
    </section>
  );
}
