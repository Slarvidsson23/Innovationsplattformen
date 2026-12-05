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

