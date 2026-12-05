// Diktering: tala in svaret i stället för att skriva. Finns i demonstrationen i Claude, i webbläsare som stöder det.
import { useEffect, useRef, useState } from 'react';
import { capability } from './share';
import { Icon } from './ui';

type Dict = { start: () => Promise<void>; stop: () => Promise<void>; onPartial: (f: (e: { text: string }) => void) => void; onFinal: (f: (e: { text: string }) => void) => void; onState: (f: (e: { state: string }) => void) => void };

export function DictateButton({ onText }: { onText: (text: string) => void }) {
  const ref = useRef<Dict | null>(null);
  const [ready, setReady] = useState(false);
  const [listening, setListening] = useState(false);
  const [partial, setPartial] = useState('');
  const cb = useRef(onText); cb.current = onText;
  useEffect(() => {
    let alive = true;
    void capability<Dict>('dictation').then((d) => {
      if (!alive || !d) return;
      ref.current = d; setReady(true);
      d.onPartial(({ text }) => setPartial(text));
      d.onFinal(({ text }) => { setPartial(''); if (text.trim()) cb.current(text.trim()); });
      d.onState(({ state }) => setListening(state === 'listening'));
    });
    return () => { alive = false; };
  }, []);
  if (!ready) return null;
  return (
    <span className="row" style={{ gap: 8 }}>
      <button type="button" className={`btn btn-small ${listening ? 'btn-primary' : ''}`} aria-pressed={listening}
        onClick={() => { const d = ref.current; if (!d) return; if (listening) void d.stop(); else d.start().catch(() => setReady(false)); }}>
        <Icon name="spark" size={16} /> {listening ? 'Sluta lyssna' : 'Tala in svaret'}
      </button>
      {partial && <span className="xs muted" aria-live="polite">{partial}</span>}
    </span>
  );
}
