import { jsPDF } from 'jspdf';
import type { Question } from '@/pages/clinica/AnamneseModelos';
import { sanitizeFileName } from '@/lib/pdfDownload';

export function buildAnamneseTemplatePdf(template: { name: string; exam_type: string; questions: Question[] }) {
  const doc = new jsPDF();
  const margin = 18;
  const width = 174;
  let y = 22;
  const ensure = (height: number) => {
    if (y + height > 276) { doc.addPage(); y = 22; }
  };
  const text = (value: string, size = 11, bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    const lines = doc.splitTextToSize(value, width) as string[];
    for (const line of lines) {
      ensure(6);
      doc.text(line, margin, y);
      y += 6;
    }
  };
  doc.setProperties({ title: template.name, subject: 'Perguntas do modelo de anamnese' });
  text('ANAMNESE · QUESTIONÁRIO', 10, true);
  y += 3;
  text(template.name, 18, true);
  text(`Tipo de exame: ${template.exam_type}`, 11);
  y += 5;
  text('Nome: __________________________________________________________');
  text('Data: ____/____/________    Profissional: __________________________');
  y += 5;
  text('* Pergunta obrigatória. Preencha as perguntas aplicáveis.', 9);
  y += 5;
  (template.questions || []).forEach((q, index, questions) => {
    ensure(30);
    text(`${index + 1}. ${q.text}${q.required ? ' *' : ''}`, 11, true);
    if (q.description) text(q.description, 9);
    const conditions = q.conditions?.length ? q.conditions : q.condition?.equals && index > 0
      ? [{ questionId: questions[index - 1].id, values: [q.condition.equals] }] : [];
    conditions.forEach(c => {
      const source = questions.findIndex(source => source.id === c.questionId);
      text(`Responder se ${source >= 0 ? `a pergunta ${source + 1}` : 'a pergunta de referência'} for: ${c.values.join(' / ')}.`, 9);
    });
    if (q.type === 'sim_nao') text('[  ] Sim     [  ] Não');
    else if (q.type === 'lista' || q.type === 'multi_escolha') {
      text(q.type === 'lista' ? 'Marque uma opção:' : 'Marque as opções aplicáveis:', 9);
      (q.options || []).forEach(option => text(`[  ] ${option}`));
    } else {
      if (q.type === 'localizacao_anatomica') text('Indique a(s) região(ões) anatômica(s):', 9);
      const count = q.type === 'texto_longo' || q.type === 'localizacao_anatomica' ? 3 : 1;
      for (let line = 0; line < count; line++) {
        ensure(9);
        y += 7;
        doc.setDrawColor(180);
        doc.line(margin, y, margin + width, y);
        y += 2;
      }
    }
    y += 8;
  });
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(100);
    doc.text(`Modelo de anamnese · ${page}/${pages}`, margin, 287);
  }
  return doc;
}

export async function downloadAnamneseTemplatePdf(template: Parameters<typeof buildAnamneseTemplatePdf>[0]) {
  const blob = buildAnamneseTemplatePdf(template).output('blob');
  const filename = `${sanitizeFileName(template.name) || 'Modelo de anamnese'} - perguntas.pdf`;
  const file = new File([blob], filename, { type: 'application/pdf' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: template.name }); return; }
    catch (error) { if ((error as DOMException).name === 'AbortError') return; }
  }
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}