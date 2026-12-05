import { useState } from 'react';

export function ResetButton({ onReset }: { onReset: () => void }) {
  const [armed, setArmed] = useState(false);
  return armed ? (
    <span className="row">
      <button className="btn btn-primary" onClick={() => { onReset(); setArmed(false); }}>Ja, återställ allt</button>
      <button className="btn" onClick={() => setArmed(false)}>Avbryt</button>
    </span>
  ) : <button className="btn" style={{ alignSelf: 'flex-start' }} onClick={() => setArmed(true)}>Återställ demonstrationen</button>;
}

/** Försöker skriva ut. I miljöer där utskrift är blockerad kopieras texten i stället. */
export function printOrCopy(text: string, onCopied: (msg: string) => void) {
  try {
    window.print();
  } catch { /* blockerad */ }
  try {
    navigator.clipboard?.writeText(text).then(() => onCopied('Texten är kopierad. Klistra in den i ert mötesunderlag.'), () => {});
  } catch { /* ignoreras */ }
}
