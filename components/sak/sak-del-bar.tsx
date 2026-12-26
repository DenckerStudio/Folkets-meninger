'use client';

import { useCallback, useEffect, useState } from 'react';
import { ShareTrigger } from '@/components/share/share-trigger';
import { useIsMobile } from '@/hooks/use-mobile';
import { tryNativeShare } from '@/lib/share/native-share';
import {
  buildSakBlueskyShareUrl,
  buildSakShareText,
  buildSakXShareUrl,
  resolveSakShareUrl,
  sakCanonicalSharePath,
} from '@/lib/share/sak-share';
import { cn } from '@/lib/utils';

type SakDelBarProps = {
  sakId: string;
  title: string;
  description?: string;
  /** When true, use filled primary styling (e.g. right after voting). */
  emphasize?: boolean;
  className?: string;
};

export function SakDelBar({ sakId, title, description, emphasize = false, className }: SakDelBarProps) {
  const [copied, setCopied] = useState(false);
  const isMobile = useIsMobile();
  const sharePath = sakCanonicalSharePath(sakId);
  const shareUrl = resolveSakShareUrl(sakId);
  const shareText = buildSakShareText(title);
  const xUrl = buildSakXShareUrl(sakId, title);
  const blueskyUrl = buildSakBlueskyShareUrl(sakId, title);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2500);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const copyLink = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
    } catch {
      // Share dialog still available via «Mer»
    }
  }, [shareUrl]);

  const nativeShare = useCallback(async () => {
    const result = await tryNativeShare({ title, text: shareText, url: shareUrl });
    if (result === 'shared' || result === 'aborted') return;
    await copyLink();
  }, [copyLink, shareText, shareUrl, title]);

  const buttonClass = cn(
    'inline-flex min-h-11 flex-1 items-center justify-center rounded-xl border px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:flex-none',
    emphasize
      ? 'border-brand/30 bg-brand/10 text-brand hover:bg-brand/15'
      : 'border-border bg-card text-foreground hover:bg-muted',
  );

  return (
    <div
      className={cn(
        'flex flex-col gap-3',
        emphasize && 'rounded-2xl border border-brand/25 bg-brand/5 p-4',
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-semibold text-foreground">Del</span>
        {emphasize ? (
          <span className="text-sm text-muted-foreground">Tips andre om saken — forhåndsvisning med sakskort.</span>
        ) : null}
      </div>
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <button type="button" onClick={() => void copyLink()} className={buttonClass}>
          {copied ? 'Kopiert!' : 'Kopier lenke'}
        </button>
        <a href={xUrl} target="_blank" rel="noopener noreferrer" className={buttonClass}>
          Del på X
        </a>
        <a href={blueskyUrl} target="_blank" rel="noopener noreferrer" className={buttonClass}>
          Del på Bluesky
        </a>
        {isMobile ? (
          <button type="button" onClick={() => void nativeShare()} className={buttonClass}>
            Del …
          </button>
        ) : null}
        <ShareTrigger
          label="Mer"
          ariaLabel="Flere delingsvalg"
          url={sharePath}
          title={title}
          text={shareText}
          description={description}
          previewImageUrl={`${sharePath}/opengraph-image`}
          className={cn(buttonClass, 'sm:min-w-[4.5rem]')}
        />
      </div>
    </div>
  );
}