// Tala in svaret med datorns egen diktering. Den är inbyggd i Windows och macOS, kräver inget konto
// och fungerar i alla textfält, även i plattformen.
import { Hint } from './hint';

const mac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

export function DictateButton(_: { onText?: (text: string) => void }) {
  return (
    <span className="xs muted row" style={{ gap: 6 }}>
      Vill du hellre prata? Använd datorns diktering: {mac ? 'Fn två gånger' : 'Windows + H'}
      <Hint label="Så dikterar du">{mac ? 'Ställ markören i rutan och tryck två gånger på Fn-tangenten (eller Globe). Slå på diktering under Systeminställningar, Tangentbord, om det inte fungerar.' : 'Ställ markören i rutan och tryck Windows-tangenten + H. Diktering finns i Windows 10 och 11.'}</Hint>
    </span>
  );
}
