// Knapp och ruta för AI-förslag. Visar alltid varifrån förslaget kommer, och att personen avgör.
import { useState } from 'react';
import { askAI, SOURCE_LABEL, type AiResult, type AiTask } from '../domain/aiService';
import { Icon } from './ui';

export function AiButton({ label, task, input, onResult, small = true }: { label: string; task: AiTask; input: string; onResult: (text: string) => void; small?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<AiResult | null>(null);
  return (
    <span className="ai-wrap">
      <button type="button" className={`btn btn-ai ${small ? 'btn-small' : ''}`} disabled={busy || !input.trim()} onClick={async () => { setBusy(true); const r = await askAI(task, input); setBusy(false); setRes(r); }}>
        <Icon name="ai" size={16} /> {busy ? 'Tänker …' : label}
      </button>
      {res && (
        <span className="ai-result card card-tight stack" role="status">
          <span className="xs ai-source"><Icon name="ai" size={12} /> {SOURCE_LABEL[res.source]}. Granska innan du använder det.</span>
          <span className="small" style={{ whiteSpace: 'pre-wrap' }}>{res.text}</span>
          <span className="row" style={{ gap: 6 }}>
            <button type="button" className="btn btn-small btn-primary" onClick={() => { onResult(res.text); setRes(null); }}>Använd</button>
            <button type="button" className="btn btn-small btn-ghost" onClick={() => setRes(null)}>Stäng</button>
          </span>
        </span>
      )}
    </span>
  );
}

/** Rådruta som bara visar förslaget, utan att ändra något. */
export function AiAdvice({ label, task, input }: { label: string; task: AiTask; input: string }) {
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<AiResult | null>(null);
  return (
    <div className="stack" style={{ gap: 6 }}>
      <button type="button" className="btn btn-small btn-ai" style={{ alignSelf: 'flex-start' }} disabled={busy || !input.trim()} onClick={async () => { setBusy(true); setRes(await askAI(task, input)); setBusy(false); }}>
        <Icon name="ai" size={16} /> {busy ? 'Tänker …' : label}
      </button>
      {res && (
        <div className="card card-tight ai-advice" role="status">
          <p className="xs ai-source"><Icon name="ai" size={12} /> {SOURCE_LABEL[res.source]}. Du avgör.</p>
          <p className="small" style={{ whiteSpace: 'pre-wrap' }}>{res.text}</p>
        </div>
      )}
    </div>
  );
}
