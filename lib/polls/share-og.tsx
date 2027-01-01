import { ImageResponse } from 'next/og';
import { pollBallotAltTextPhrase } from '@/lib/polls/ballot-buttons';
import { hasHistoricalPollBackground, HISTORICAL_POLL_BACKGROUND_LABEL } from '@/lib/polls/historical-background';
import { isPollVotingOpen } from '@/lib/polls/format';
import { redactPollTotalsForViewer } from '@/lib/polls/poll-distribution-reveal';
import type { PollRecord, PollTotals } from '@/lib/polls/types';
import { isPollOgTotalsOnlyReveal } from '@/lib/polls/share-og-bar';
import { loadOgHorizontalLogoDataUrl, OgHorizontalBrandLogo } from '@/lib/seo/og-brand-logo';
import { loadOgFonts, OG_FONT_FAMILY } from '@/lib/seo/og-fonts';
import {
  SHARE_OG_FALLBACK_CACHE_CONTROL,
  SHARE_OG_LIVE_CACHE_CONTROL,
  SHARE_OG_REVALIDATE_SECONDS,
} from '@/lib/seo/share-og';
import {
  buildPollOgBarSegments,
  formatPollOgResultsLine,
  pollOgImageAltText,
  showPollOgProportionalBar,
} from '@/lib/polls/share-og-bar';
import {
  layoutPollOgTitleLines,
  loadPollOgTitleMeasurer,
  POLL_OG_TITLE_MAX_LINES,
  type PollOgTitleMeasurer,
} from '@/lib/polls/share-og-title-measure';

export const POLL_OG_CTA_LINE = 'Stem på folkets-meninger.no';

export const OG_IMAGE_SIZE = { width: 1200, height: 630 } as const;
export const OG_IMAGE_CONTENT_TYPE = 'image/png';
export const OG_IMAGE_ALT = `Folkets Meninger med spørsmålet og svarene ${pollBallotAltTextPhrase()}`;
export const OG_IMAGE_REVALIDATE_SECONDS = SHARE_OG_REVALIDATE_SECONDS;
export const OG_IMAGE_CACHE_CONTROL = SHARE_OG_LIVE_CACHE_CONTROL;

const OG_TEXT_MIN_PX = 28;
const OG_TITLE_MAX_PX = 52;
const BAR_OUTLINE = '2px solid rgba(255,255,255,0.55)';
const BAR_SEGMENT_GAP = '2px solid rgba(255,255,255,0.65)';
/** Extra space between the title block and ingress / result bar (added to flex gap). */
export const POLL_OG_TITLE_TO_BAR_EXTRA_GAP_PX = 12;
/** Hard limit on raw poll title length before sizing bands. */
export const POLL_OG_TITLE_RAW_MAX = 130;
const CARD_PADDING_Y = 44;
const CARD_PADDING_BOTTOM = 32;
const CARD_PADDING_X = 64;

/** Muted bar fills when totals are below proportional threshold (no opacity on navy). */
const LOW_SAMPLE_BAR_SEGMENT: Record<'nei' | 'blank' | 'ja', { background: string }> = {
  nei: { background: '#7a3848' },
  blank: { background: '#e8ecf4' },
  ja: { background: '#4a6a9e' },
};

export function pollOgImageAlt(title: string, totals: PollTotals): string {
  return pollOgImageAltText(title, totals);
}

export function clampPollOgText(value: string, max: number): string {
  const trimmed = value.replace(/\s+/g, ' ').trim();
  if (trimmed.length <= max) return trimmed;
  const cut = trimmed.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(' ');
  const body = (lastSpace > 20 ? cut.slice(0, lastSpace) : cut).trimEnd();
  if (body.length === 0) return '…';
  return `${body}…`;
}

/** True when clampPollOgText added an ellipsis at a word boundary (not a hard slice). */
export function pollOgTitleEndsWithWordBoundaryEllipsis(title: string): boolean {
  if (!title.endsWith('…')) return true;
  const core = title.slice(0, -1).trimEnd();
  if (core.length === 0) return false;
  return !/\s$/.test(core);
}

export function pickPollOgTitleFontSize(raw: string, measurer: PollOgTitleMeasurer): number {
  if (raw.length <= 48 && measurer.fitsTwoLines(raw, OG_TITLE_MAX_PX)) return OG_TITLE_MAX_PX;
  if (measurer.fitsTwoLines(raw, 46)) return 46;
  return 40;
}

const POLL_OG_ELLIPSIS = '…';

function truncatePollOgTitleNoSpaces(
  text: string,
  fontSize: number,
  measurer: PollOgTitleMeasurer,
): string {
  if (measurer.fitsTwoLines(text, fontSize)) return text;

  let lo = 0;
  let hi = text.length;
  let best = POLL_OG_ELLIPSIS;
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    const candidate = `${text.slice(0, mid)}${POLL_OG_ELLIPSIS}`;
    if (measurer.fitsTwoLines(candidate, fontSize)) {
      best = candidate;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return best;
}

export function truncatePollOgTitleToTwoLines(
  text: string,
  fontSize: number,
  measurer: PollOgTitleMeasurer,
): string {
  if (measurer.fitsTwoLines(text, fontSize)) return text;
  if (!/\s/.test(text)) {
    return truncatePollOgTitleNoSpaces(text, fontSize, measurer);
  }
  for (let max = text.length; max >= 15; max -= 1) {
    const candidate = clampPollOgText(text, max);
    if (measurer.fitsTwoLines(candidate, fontSize)) return candidate;
  }
  return clampPollOgText(text, 15);
}

export type PollOgTitleLayout = {
  fontSize: number;
  title: string;
  /** Lines drawn in Satori (max 2); matches layoutPollOgTitleLines. */
  titleLines: string[];
  charCap: number;
};

export function buildPollOgTitleRenderLines(
  title: string,
  fontSize: number,
  measurer: PollOgTitleMeasurer,
): string[] {
  return layoutPollOgTitleLines(title, fontSize, measurer).slice(0, POLL_OG_TITLE_MAX_LINES);
}

export function resolvePollOgTitleDisplayWithMeasurer(
  rawTitle: string,
  measurer: PollOgTitleMeasurer,
): PollOgTitleLayout {
  const raw = clampPollOgText(rawTitle, POLL_OG_TITLE_RAW_MAX);
  const fontSize = pickPollOgTitleFontSize(raw, measurer);
  const title = truncatePollOgTitleToTwoLines(raw, fontSize, measurer);
  const titleLines = buildPollOgTitleRenderLines(title, fontSize, measurer);
  return { fontSize, title, titleLines, charCap: title.length };
}

export function shouldShowPollOgNeutralSummary(
  titleLines: string[],
  neutralSummary: string | null | undefined,
): boolean {
  return titleLines.length === 1 && Boolean(neutralSummary?.trim());
}

/** Measure with Noto Sans 700 and clamp on word boundaries before Satori line-clamp. */
export async function resolvePollOgTitleDisplay(rawTitle: string): Promise<PollOgTitleLayout> {
  const measurer = await loadPollOgTitleMeasurer();
  return resolvePollOgTitleDisplayWithMeasurer(rawTitle, measurer);
}

function pollOgTitleBlock(titleLines: string[], fontSize: number) {
  const size = Math.min(fontSize, OG_TITLE_MAX_PX);
  const lineHeight = 1.2;
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        fontSize: size,
        fontWeight: 700,
        lineHeight,
        maxWidth: 1060,
      }}
    >
      {titleLines.map((line, index) => (
        <div key={index} style={{ display: 'flex' }}>
          {line}
        </div>
      ))}
    </div>
  );
}

function segmentSeparatorStyle(isLast: boolean) {
  return isLast ? {} : { borderRight: BAR_SEGMENT_GAP };
}

function pollResultsBar(totals: PollTotals, historicalBackground = false) {
  const totalsOnly = isPollOgTotalsOnlyReveal(totals);
  const segments = buildPollOgBarSegments(totals);
  const proportional = showPollOgProportionalBar(totals);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {totalsOnly ? null : (
      <div
        style={{
          display: 'flex',
          width: '100%',
          height: 44,
          borderRadius: 14,
          overflow: 'hidden',
          border: BAR_OUTLINE,
          background: 'rgba(255,255,255,0.08)',
        }}
      >
        {proportional ? (
          segments
            .filter((segment) => segment.percent > 0)
            .map((segment, index, visible) => (
              <div
                key={segment.choice}
                style={{
                  display: 'flex',
                  width: `${segment.percent}%`,
                  minWidth: 8,
                  height: '100%',
                  background: segment.background,
                  ...(segment.choice === 'blank'
                    ? { border: '2px solid rgba(255,255,255,0.55)' }
                    : {}),
                  ...segmentSeparatorStyle(index === visible.length - 1),
                }}
              />
            ))
        ) : (
          segments.map((segment, index) => {
            const lowStyle = LOW_SAMPLE_BAR_SEGMENT[segment.choice];
            return (
              <div
                key={segment.choice}
                style={{
                  display: 'flex',
                  flex: 1,
                  height: '100%',
                  background: lowStyle.background,
                  ...(segment.choice === 'blank'
                    ? { border: '2px solid rgba(255,255,255,0.55)' }
                    : {}),
                  ...segmentSeparatorStyle(index === segments.length - 1),
                }}
              />
            );
          })
        )}
      </div>
      )}
      <div style={{ display: 'flex', fontSize: OG_TEXT_MIN_PX, fontWeight: 700, lineHeight: 1.25 }}>
        {formatPollOgResultsLine(totals)}
      </div>
      <div
        style={{
          display: 'flex',
          marginTop: 4,
          fontSize: OG_TEXT_MIN_PX,
          fontWeight: 700,
          color: '#ff9fb1',
        }}
      >
        {historicalBackground ? 'Se resultatet på folkets-meninger.no' : POLL_OG_CTA_LINE}
      </div>
    </div>
  );
}

export function pollOgSummaryForPreview(poll: PollRecord, titleLines: string[]): string {
  const source = hasHistoricalPollBackground(poll) ? HISTORICAL_POLL_BACKGROUND_LABEL : poll.neutralSummary;
  return shouldShowPollOgNeutralSummary(titleLines, source) ? clampPollOgText(source, 88) : '';
}

/**
 * Renders the 1200×630 social preview for a shareable poll: question, live Nei/Blank/Ja
 * result bar, and Folkets Meninger branding. Callers should use the branded fallback when
 * the poll is missing or not shareable (never cache a generic image under a real poll id).
 */
export async function renderPollShareOgImage(
  poll: PollRecord,
  totals: PollTotals,
  cacheControl: string = OG_IMAGE_CACHE_CONTROL,
): Promise<ImageResponse> {
  const votingOpen = isPollVotingOpen(poll);
  const ogTotals = redactPollTotalsForViewer(totals, votingOpen, false);
  const fonts = await loadOgFonts();
  const brandLogoSrc = await loadOgHorizontalLogoDataUrl('dark');
  const measurer = await loadPollOgTitleMeasurer();
  const { fontSize: titleSize, titleLines } = resolvePollOgTitleDisplayWithMeasurer(
    poll.title,
    measurer,
  );
  const historicalBackground = hasHistoricalPollBackground(poll);
  const summary = pollOgSummaryForPreview(poll, titleLines);

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          padding: `${CARD_PADDING_Y}px ${CARD_PADDING_X}px ${CARD_PADDING_BOTTOM}px ${CARD_PADDING_X}px`,
          fontFamily: OG_FONT_FAMILY,
          color: '#ffffff',
          background: 'linear-gradient(135deg, #001a4a 0%, #00205b 55%, #0a3d9e 100%)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <OgHorizontalBrandLogo dataUrl={brandLogoSrc} height={40} />
          <div
            style={{
              display: 'flex',
              marginLeft: 16,
              padding: '6px 16px',
              borderRadius: 999,
              background: 'rgba(255,255,255,0.14)',
              fontSize: OG_TEXT_MIN_PX,
              fontWeight: 700,
            }}
          >
            {historicalBackground ? 'Avsluttet avstemning' : 'Hva mener du?'}
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            flex: 1,
            flexDirection: 'column',
            justifyContent: 'center',
            minHeight: 0,
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', marginBottom: POLL_OG_TITLE_TO_BAR_EXTRA_GAP_PX }}>
              {pollOgTitleBlock(titleLines, titleSize)}
            </div>
            {summary ? (
              <div
                style={{
                  display: 'flex',
                  fontSize: OG_TEXT_MIN_PX,
                  lineHeight: 1.3,
                  color: 'rgba(255,255,255,0.82)',
                  maxWidth: 980,
                  maxHeight: Math.round(OG_TEXT_MIN_PX * 1.3 * 2),
                  overflow: 'hidden',
                }}
              >
                {summary}
              </div>
            ) : null}
            {pollResultsBar(ogTotals, historicalBackground)}
          </div>
        </div>
      </div>
    ),
    {
      ...OG_IMAGE_SIZE,
      fonts,
      headers: { 'cache-control': cacheControl },
    },
  );
}

export async function renderPollShareOgFallback(
  cacheControl: string = SHARE_OG_FALLBACK_CACHE_CONTROL,
): Promise<ImageResponse> {
  const fonts = await loadOgFonts();
  const brandLogoSrc = await loadOgHorizontalLogoDataUrl('dark');
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: `${CARD_PADDING_Y}px ${CARD_PADDING_X}px`,
          fontFamily: OG_FONT_FAMILY,
          color: '#ffffff',
          background: 'linear-gradient(135deg, #001a4a 0%, #00205b 55%, #0a3d9e 100%)',
        }}
      >
        <OgHorizontalBrandLogo dataUrl={brandLogoSrc} height={40} />
        <div style={{ display: 'flex', fontSize: OG_TITLE_MAX_PX, fontWeight: 700, lineHeight: 1.12 }}>
          Les saker, følg høringer og si din mening.
        </div>
        <div style={{ display: 'flex', fontSize: OG_TEXT_MIN_PX, color: 'rgba(255,255,255,0.72)' }}>
          folkets-meninger.no
        </div>
      </div>
    ),
    {
      ...OG_IMAGE_SIZE,
      fonts,
      headers: { 'cache-control': cacheControl },
    },
  );
}
