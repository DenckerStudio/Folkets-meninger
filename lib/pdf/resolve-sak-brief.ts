import { readAiSummaryFromDb } from '@/lib/ai-summary/service';
import { publicSakSummaryLead } from '@/lib/ai-summary/sak-summary-fetch';
import { formatLongDate } from '@/lib/format/date';
import { loadSakArgumentsBundle } from '@/lib/sak/arguments/load-sak-arguments';
import { formatSakDateFromRaw } from '@/lib/sak/date-format';
import { resolveSakStatusFromSources, getSakTreatmentLabel } from '@/lib/sak-status';
import {
  resolveSakTitleDisplay,
  resolveStortingetOfficialTitle,
} from '@/lib/sak/sak-title-display';
import { getSakPageBundle } from '@/lib/stortinget-page-bundle.server';
import { absoluteUrl } from '@/lib/seo/metadata';
import { routes } from '@/lib/routes';
import {
  type SakBriefPdfModel,
  renderSakBriefPdfHtml,
  sakBriefFingerprint,
  summaryHtmlFromStortinget,
  summaryHtmlFromText,
} from '@/lib/pdf/templates/sak-brief';

export type ResolvedSakBriefPdf =
  | { ok: true; model: SakBriefPdfModel; html: string; fingerprint: string; filename: string }
  | { ok: false; status: 404 | 503; error: string };

function pickArgumentTexts(items: { text: string }[], max = 6): string[] {
  return items.map((item) => item.text.trim()).filter(Boolean).slice(0, max);
}

export async function resolveSakBriefPdf(sakId: string): Promise<ResolvedSakBriefPdf> {
  const id = sakId.trim();
  if (!id) {
    return { ok: false, status: 404, error: 'Ugyldig sak' };
  }

  const bundle = await getSakPageBundle(id).catch(() => null);
  if (!bundle) {
    return { ok: false, status: 404, error: 'Saken finnes ikke' };
  }

  const titleDisplay = resolveSakTitleDisplay({
    shortTitle: bundle.issueMeta?.shortTitle,
    officialTitle: resolveStortingetOfficialTitle({
      tittel: bundle.detail?.tittel,
      sakTitle: bundle.sak.title,
    }),
  });
  const title = (titleDisplay.heading || titleDisplay.officialTitle || 'Stortingssak').trim();

  const treatmentStatus = resolveSakStatusFromSources({
    ferdigbehandlet: bundle.detail?.ferdigbehandlet,
    detailJson: bundle.detail,
    cachedStatus: bundle.issueMeta?.status ?? bundle.sak.status,
    numericStatus:
      bundle.sak.stortingetNumericStatus ??
      (typeof bundle.detail?.status === 'number' ? bundle.detail.status : null),
  });

  const summaryRead = await readAiSummaryFromDb(id);
  const lead =
    summaryRead.status === 'ok' ? publicSakSummaryLead(summaryRead.summary) : null;

  const official =
    typeof bundle.detail?.kortvedtak === 'string' && bundle.detail.kortvedtak.trim()
      ? bundle.detail.kortvedtak
      : typeof bundle.detail?.innstillingstekst === 'string'
        ? bundle.detail.innstillingstekst
        : null;

  const summaryHtml =
    summaryHtmlFromText(lead ?? '') ||
    summaryHtmlFromStortinget(official) ||
    summaryHtmlFromText(bundle.sak.summary ?? '');

  const argumentsBundle = await loadSakArgumentsBundle(id).catch(() => ({
    for: [],
    mot: [],
    emptyMessage: null,
  }));

  const generatedDateLabel = formatLongDate(new Date());
  const lastUpdatedLabel =
    (bundle.issueMeta?.lastUpdatedAt ? formatLongDate(bundle.issueMeta.lastUpdatedAt) : null) ||
    (bundle.sak.lastUpdatedAt ? formatLongDate(bundle.sak.lastUpdatedAt) : null) ||
    formatSakDateFromRaw(bundle.detail?.sist_oppdatert_dato);

  const sourceUrl = absoluteUrl(routes.sak(id));

  const model: SakBriefPdfModel = {
    title,
    statusLabel: getSakTreatmentLabel(treatmentStatus),
    reference: bundle.detail?.henvisning?.trim() || null,
    lastUpdatedLabel,
    summaryHtml,
    forArguments: pickArgumentTexts(argumentsBundle.for),
    againstArguments: pickArgumentTexts(argumentsBundle.mot),
    sourceUrl,
    generatedDateLabel,
  };

  return {
    ok: true,
    model,
    html: renderSakBriefPdfHtml(model),
    fingerprint: sakBriefFingerprint(model),
    filename: `sak-${id}-folkets-meninger.pdf`,
  };
}