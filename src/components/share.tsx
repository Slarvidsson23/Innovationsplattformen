// Kopiera, skriva ut och ladda ned. Fungerar på webbplatsen och i demonstrationen i Claude,
// där filer sparas via plattformens nedladdningsstöd.
import { useState } from 'react';
import { Icon } from './ui';

type ClaudeRuntime = { use: (name: string) => Promise<unknown> };
const runtime = (): ClaudeRuntime | undefined => (window as unknown as { claude?: ClaudeRuntime }).claude;

/** Plattformens förmåga, om sidan körs i Claude. Annars null. */
export async function capability<T>(name: string): Promise<T | null> {
  const c = runtime();
  if (!c?.use) return null;
  try { return (await Promise.race([c.use(name), new Promise((r) => window.setTimeout(() => r(null), 4000))])) as T | null; } catch { return null; }
}

export async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* prova reservvägen */ }
  try {
    const t = document.createElement('textarea');
    t.value = text; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0';
    document.body.appendChild(t); t.select();
    const ok = document.execCommand('copy'); t.remove(); return ok;
  } catch { return false; }
}

/** Sparar en fil. I Claude via nedladdningsstödet, annars som en vanlig nedladdning i webbläsaren. */
export async function saveFile(filename: string, data: string | Blob, mime = 'text/plain'): Promise<'saved' | 'declined' | 'failed'> {
  const dl = await capability<{ save: (r: { filename: string; data: string | Blob }) => Promise<unknown> }>('downloads');
  if (dl) {
    try { await dl.save({ filename, data }); return 'saved'; } catch (e) { return (e as { code?: string }).code === 'declined' ? 'declined' : 'failed'; }
  }
  try {
    const blob = typeof data === 'string' ? new Blob([data], { type: `${mime};charset=utf-8` }) : data;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
    return 'saved';
  } catch { return 'failed'; }
}

/** Skriver ut en text. Texten läggs i ett eget utskriftsblad, så att bara den kommer med. */
export function printText(title: string, text: string): boolean {
  const sheet = document.createElement('div');
  sheet.className = 'print-sheet';
  const h = document.createElement('h1'); h.textContent = title; sheet.appendChild(h);
  const pre = document.createElement('div'); pre.className = 'print-sheet-body'; pre.textContent = text; sheet.appendChild(pre);
  document.body.appendChild(sheet); document.body.classList.add('printing-sheet');
  let ok = true;
  try { window.print(); } catch { ok = false; }
  window.setTimeout(() => { sheet.remove(); document.body.classList.remove('printing-sheet'); }, 500);
  return ok;
}

/** Tre tydliga val i stället för ett: kopiera, skriv ut och ladda ned. */
export function ShareActions({ title, text, filename, onMessage, compact }: { title: string; text: string; filename: string; onMessage: (m: string, kind?: 'ok' | 'fel') => void; compact?: boolean }) {
  const [busy, setBusy] = useState(false);
  return (
    <div className="row share-actions" role="group" aria-label={`Dela ${title.toLowerCase()}`}>
      <button type="button" className={`btn ${compact ? 'btn-small' : ''}`} onClick={async () => onMessage(await copyText(text) ? 'Texten är kopierad. Klistra in den där du vill.' : 'Det gick inte att kopiera här. Ladda ned texten i stället.', 'ok')}><Icon name="doc" size={16} /> Kopiera</button>
      <button type="button" className={`btn ${compact ? 'btn-small' : ''}`} onClick={() => { if (!printText(title, text)) onMessage('Utskrift fungerar inte här. Ladda ned texten och skriv ut den.', 'fel'); }}><Icon name="save" size={16} /> Skriv ut</button>
      <button type="button" className={`btn ${compact ? 'btn-small' : ''}`} disabled={busy} onClick={async () => { setBusy(true); const r = await saveFile(filename, `${title}\n\n${text}`); setBusy(false); if (r === 'saved') onMessage('Filen är sparad.'); else if (r === 'failed') onMessage('Det gick inte att spara filen här.', 'fel'); }}><Icon name="down" size={16} /> Ladda ned</button>
    </div>
  );
}
