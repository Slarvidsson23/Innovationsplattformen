// PDF av behovskort och uppdragskort. Laddas först när någon ber om en PDF, så att första sidan går snabbt.
import { jsPDF } from 'jspdf';
import type { PrintDoc } from '../domain/printout';

const MM = { left: 20, right: 20, top: 22, bottom: 20 };

export function renderPdf(doc: PrintDoc): Blob {
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
  pdf.setProperties({ title: `${doc.subtitle}: ${doc.title}`, subject: doc.subtitle, author: 'Region Uppsala', creator: 'Innovationsplattformen', keywords: doc.meta.find((m) => m.key === 'meta:dnr')?.value ?? '' });
  pdf.setLanguage('sv');
  const W = pdf.internal.pageSize.getWidth();
  const H = pdf.internal.pageSize.getHeight();
  const width = W - MM.left - MM.right;
  let y = MM.top;

  const ensure = (h: number) => { if (y + h > H - MM.bottom - 8) { pdf.addPage(); y = MM.top; } };
  const text = (s: string, size: number, style: 'normal' | 'bold' | 'italic' = 'normal', color: [number, number, number] = [31, 26, 32], gap = 1.5, indent = 0) => {
    pdf.setFont('helvetica', style); pdf.setFontSize(size); pdf.setTextColor(...color);
    const lines = pdf.splitTextToSize(s, width - indent) as string[];
    const lh = size * 0.42;
    for (const line of lines) { ensure(lh); pdf.text(line, MM.left + indent, y); y += lh; }
    y += gap;
  };

  // Sidhuvud: liljeröd linje och vad handlingen är.
  pdf.setFillColor(158, 24, 99); pdf.rect(0, 0, W, 6, 'F');
  text(`Region Uppsala · ${doc.subtitle}`, 10, 'bold', [158, 24, 99], 2);
  text(doc.title, 18, 'bold', [31, 26, 32], 4);
  for (const m of doc.meta) text(`${m.label}: ${m.value}`, 10.5, 'normal', [70, 62, 72], 0.6);
  y += 4;

  for (const s of doc.sections) {
    // Rubriken hamnar aldrig ensam längst ned på en sida.
    ensure(30);
    pdf.setDrawColor(220, 212, 218); pdf.line(MM.left, y - 2, W - MM.right, y - 2);
    y += 3;
    text(s.heading, 13, 'bold', [31, 26, 32], 2);
    if (s.note) text(s.note, 9.5, 'italic', [100, 92, 102], 2);
    for (const r of s.rows) {
      text(r.label, 9.5, 'bold', [100, 92, 102], 0.4);
      text(r.value, 11, 'normal', [31, 26, 32], 3);
    }
    y += 2;
  }
  y += 4;
  for (const f of doc.footer) text(f, 9, 'italic', [100, 92, 102], 1);

  const pages = pdf.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    pdf.setPage(i); pdf.setFont('helvetica', 'normal'); pdf.setFontSize(8.5); pdf.setTextColor(120, 112, 122);
    const dnr = doc.meta.find((m) => m.key === 'meta:dnr')?.value;
    pdf.text(`${dnr ? `Dnr ${dnr} · ` : ''}Sida ${i} av ${pages}`, W - MM.right, H - 10, { align: 'right' });
  }
  return pdf.output('blob');
}

export function downloadPdf(doc: PrintDoc): void {
  const url = URL.createObjectURL(renderPdf(doc));
  const a = document.createElement('a');
  a.href = url; a.download = doc.fileName; document.body.appendChild(a); a.click(); a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}
