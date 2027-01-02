'use client';

import { AlertTriangle, ChevronDown, FileText } from 'lucide-react';
import { RedaksjonspultFaktakvitteringPanel } from '@/components/admin/redaksjonspult-faktakvittering-panel';
import type { ParsedEditorialFactReceipt } from '@/lib/admin/redaksjonspult/fact-receipt-display';
import { filterBlogEvidenceLinks, summarizeBlogEvidence } from '@/lib/admin/redaksjonspult/blog-evidence-review';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';
import { cn } from '@/lib/utils';

type Props = {
  parsed: ParsedEditorialFactReceipt;
  sourceLinks: Array<{ label: string; url: string }>;
  rawReceipt?: string | null;
  compact?: boolean;
};

export function BlogEvidenceReview({ parsed, sourceLinks, rawReceipt, compact = false }: Props) {
  const evidence = summarizeBlogEvidence(parsed, sourceLinks);
  const safeLinks = filterBlogEvidenceLinks(parsed, sourceLinks);
  const shownFlags = evidence.flags.slice(0, compact ? 1 : 4);
  return (
    <section aria-label="Kilder og faktagrunnlag" data-testid="blog-evidence-review" className={cn(
      'min-w-0 space-y-3 rounded-2xl border border-border bg-card p-3 sm:p-4',
      compact && 'bg-muted/20',
    )}>
      <div className="flex items-start gap-2">
        <FileText className="mt-0.5 h-5 w-5 shrink-0 text-brand" aria-hidden />
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-foreground">Kilder og faktagrunnlag</h2>
          <p data-testid="blog-evidence-receipt-label" className="mt-1 text-xs text-muted-foreground">{evidence.receiptLabel}</p>
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-2 text-xs">
        <div className="min-w-0 rounded-xl border border-border bg-muted/20 p-2.5">
          <dt className="text-muted-foreground">Unike nettlenker i utkastet</dt>
          <dd className="mt-1 text-lg font-semibold tabular-nums text-foreground" data-testid="blog-evidence-draft-links">{evidence.draftLinkCount}</dd>
        </div>
        <div className="min-w-0 rounded-xl border border-border bg-muted/20 p-2.5">
          <dt className="text-muted-foreground">Unike nettlenker i notatet</dt>
          <dd className="mt-1 text-lg font-semibold tabular-nums text-foreground" data-testid="blog-evidence-receipt-links">{evidence.receiptLinkCount}</dd>
        </div>
      </dl>
      {evidence.recordedClaims > 0 ? (
        <p className="text-xs text-muted-foreground">{evidence.recordedClaims === 1 ? '1 registrert tall eller dato' : `${evidence.recordedClaims} registrerte tall eller datoer`} i notatet.</p>
      ) : null}
      <p className="text-xs leading-relaxed text-muted-foreground">
        Dette er vedlagt materiale, ikke en uavhengig faktasjekk. Lenkenes tilgjengelighet er ikke kontrollert her. Åpne kildene og sammenhold dem med utkastet før godkjenning.
      </p>
      {shownFlags.length > 0 ? (
        <div className="min-w-0 rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-xs dark:border-amber-900/60 dark:bg-amber-950/30" data-testid="blog-evidence-attention">
          <p className="flex items-center gap-2 font-semibold text-foreground">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-800 dark:text-amber-200" aria-hidden />
            Merknader til gjennomgang
          </p>
          <ul className="mt-2 list-disc space-y-1 break-words pl-4 text-foreground">
            {shownFlags.map((flag, i) => <li key={i}>{flag}</li>)}
          </ul>
          {evidence.flags.length > shownFlags.length ? <p className="mt-2 text-muted-foreground">{evidence.flags.length - shownFlags.length === 1 ? '1 merknad til under.' : `${evidence.flags.length - shownFlags.length} flere merknader under.`}</p> : null}
        </div>
      ) : null}
      <details className="group min-w-0 rounded-xl border border-border bg-card">
        <summary className={cn('flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm font-medium text-foreground [&::-webkit-details-marker]:hidden', VURDER_FOCUS_RING)}>
          Åpne kilder og faktakvittering
          <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
        </summary>
        <div className="min-w-0 space-y-4 border-t border-border p-3 [&_a]:break-all">
          {evidence.flags.length > shownFlags.length ? (
            <ul className="list-disc space-y-1 break-words pl-4 text-xs text-foreground">
              {evidence.flags.slice(shownFlags.length).map((flag, i) => <li key={i}>{flag}</li>)}
            </ul>
          ) : null}
          <RedaksjonspultFaktakvitteringPanel parsed={safeLinks.parsed} sourceLinks={safeLinks.sourceLinks} />
          {rawReceipt && parsed.kind !== 'plain' ? (
            <details className="min-w-0 rounded-xl border border-border bg-muted/20 p-3">
              <summary className={cn('min-h-11 cursor-pointer text-sm font-medium text-foreground', VURDER_FOCUS_RING)}>Originalt grunnlagsnotat (internt)</summary>
              <pre className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap break-all text-xs text-muted-foreground">{rawReceipt}</pre>
            </details>
          ) : null}
        </div>
      </details>
    </section>
  );
}
