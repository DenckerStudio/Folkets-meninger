import { metaRow, wrapPdfDocument } from '@/lib/pdf/templates/document';
import { escapeHtml } from '@/lib/pdf/escape';

export type HoringUtkastPdfModel = {
  hearingTitle: string;
  hearingReference: string | null;
  sakReference: string | null;
  deadlineLabel: string | null;
  senderName: string | null;
  body: string;
  sourceUrl: string;
  generatedDateLabel: string;
};

export function renderHoringUtkastPdfHtml(model: HoringUtkastPdfModel): string {
  const meta = [
    metaRow('Høring', model.hearingTitle),
    model.hearingReference ? metaRow('Referanse', model.hearingReference) : '',
    model.sakReference ? metaRow('Sak', model.sakReference) : '',
    model.deadlineLabel ? metaRow('Innspillsfrist', model.deadlineLabel) : '',
    model.senderName ? metaRow('Avsender', model.senderName) : '',
    metaRow('Dokumentdato', model.generatedDateLabel),
  ]
    .filter(Boolean)
    .join('');

  const paragraphs = model.body
    .trim()
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, '<br />')}</p>`)
    .join('');

  const inner = `<main>
    <dl class="meta-grid">${meta}</dl>
    <h2>Innspill</h2>
    ${paragraphs || '<p><em>(Tomt utkast)</em></p>'}
  </main>`;

  return wrapPdfDocument(inner, {
    title: `Høringsinnspill – ${model.hearingTitle}`,
    sourceLabel: model.sourceUrl,
    sourceUrl: model.sourceUrl,
    generatedDateLabel: model.generatedDateLabel,
  });
}