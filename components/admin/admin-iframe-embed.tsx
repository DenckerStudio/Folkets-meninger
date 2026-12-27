'use client';

import { useState, type ReactNode } from 'react';
import { ExternalLink } from 'lucide-react';
import { cn } from '@/lib/utils';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';

type AdminIframeEmbedProps = {
  title: string;
  src: string;
  openInNewTabLabel?: string;
  loadingMessage?: string;
  /** Valgfri forklaring over iframe (desktop). */
  desktopNotice?: ReactNode;
  className?: string;
};

function OpenToolLink({ href, label }: { href: string; label: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        'inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-brand px-4 text-sm font-medium text-brand-foreground hover:bg-brand/90 sm:w-auto',
        VURDER_FOCUS_RING,
      )}
    >
      <ExternalLink className="h-4 w-4" aria-hidden />
      {label}
    </a>
  );
}

/** Innebygd iframe på desktop; tydelig lenke på mobil (unngår tunge rammer). */
export function AdminIframeEmbed({
  title,
  src,
  openInNewTabLabel = 'Åpne verktøyet',
  loadingMessage = 'Laster …',
  desktopNotice,
  className,
}: AdminIframeEmbedProps) {
  const [iframeState, setIframeState] = useState<'loading' | 'ready' | 'error'>('loading');

  return (
    <div className={cn('flex flex-col gap-3', className)}>
      <div className="md:hidden">
        <div className="space-y-3 rounded-xl border border-border bg-card p-4">
          <h2 className="text-sm font-semibold text-foreground">{title}</h2>
          {desktopNotice ? (
            <div className="text-sm text-muted-foreground">{desktopNotice}</div>
          ) : (
            <p className="text-sm text-muted-foreground">
              For best ytelse på mobil åpner du verktøyet i full skjerm i stedet for innebygd visning.
            </p>
          )}
          <OpenToolLink href={src} label={openInNewTabLabel} />
        </div>
      </div>

      <div className="hidden min-h-[min(60vh,40rem)] flex-col gap-3 md:flex">
        {desktopNotice}
        <div className="relative min-h-[min(60vh,40rem)] flex-1 overflow-hidden rounded-xl border border-border bg-card">
          {iframeState === 'loading' ? (
            <p
              className="absolute inset-0 flex items-center justify-center text-sm text-muted-foreground"
              role="status"
            >
              {loadingMessage}
            </p>
          ) : null}
          {iframeState === 'error' ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
              <p className="text-sm text-destructive" role="alert">
                Kunne ikke laste innebygd visning.
              </p>
              <OpenToolLink href={src} label={openInNewTabLabel} />
            </div>
          ) : null}
          <iframe
            title={title}
            src={src}
            className={cn(
              'h-full min-h-[min(60vh,40rem)] w-full border-0',
              iframeState === 'ready' ? 'opacity-100' : 'opacity-0',
            )}
            loading="lazy"
            onLoad={() => setIframeState('ready')}
            onError={() => setIframeState('error')}
          />
        </div>
        <a
          href={src}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            'inline-flex min-h-11 items-center gap-2 self-start rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground hover:bg-muted/50',
            VURDER_FOCUS_RING,
          )}
        >
          <ExternalLink className="h-4 w-4" aria-hidden />
          Åpne i ny fane
        </a>
      </div>
    </div>
  );
}