import { HEARING_INNSPILL_DRAFT_MAX } from '@/lib/hearing-innspill/draft';
import { formatLongDate } from '@/lib/format/date';
import { absoluteUrl } from '@/lib/seo/metadata';
import { routes } from '@/lib/routes';
import {
  fetchStortingetHoringById,
  formatHoringInnspillFristLabel,
  getHoringTitle,
} from '@/lib/stortinget-horinger';
import {
  type HoringUtkastPdfModel,
  renderHoringUtkastPdfHtml,
} from '@/lib/pdf/templates/horing-utkast';

export type HoringUtkastPdfInput = {
  hearingId: string;
  body: string;
  senderName?: string | null;
};

export type ResolvedHoringUtkastPdf =
  | { ok: true; html: string; filename: string }
  | { ok: false; status: 400 | 404; error: string };

export async function resolveHoringUtkastPdf(input: HoringUtkastPdfInput): Promise<ResolvedHoringUtkastPdf> {
  const hearingId = input.hearingId.trim();
  const body = input.body.trim();
  if (!hearingId) {
    return { ok: false, status: 400, error: 'Ugyldig høring' };
  }
  if (!body) {
    return { ok: false, status: 400, error: 'Skriv innspill før du laster ned PDF' };
  }
  if (body.length > HEARING_INNSPILL_DRAFT_MAX) {
    return { ok: false, status: 400, error: 'Innspillet er for langt for PDF-eksport' };
  }

  const hearing = await fetchStortingetHoringById(hearingId).catch(() => null);
  if (!hearing) {
    return { ok: false, status: 404, error: 'Fant ikke høringen' };
  }

  const sakInfo = hearing.horing_sak_info_liste?.[0];
  const generatedDateLabel = formatLongDate(new Date());
  const senderName = input.senderName?.trim() || null;

  const model: HoringUtkastPdfModel = {
    hearingTitle: getHoringTitle(hearing),
    hearingReference: hearing.komite?.navn?.trim() || null,
    sakReference: sakInfo?.sak_henvisning?.trim() || sakInfo?.sak_tittel?.trim() || null,
    deadlineLabel: formatHoringInnspillFristLabel(hearing),
    senderName,
    body,
    sourceUrl: absoluteUrl(routes.horing(hearingId)),
    generatedDateLabel,
  };

  return {
    ok: true,
    html: renderHoringUtkastPdfHtml(model),
    filename: `horingsinnspill-${hearingId}-folkets-meninger.pdf`,
  };
}