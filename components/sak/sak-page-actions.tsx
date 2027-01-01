'use client';

import { ArrowUpRight } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { PublicSiteLink } from '@/components/admin/public-site-link';
import { ShareTrigger } from '@/components/share/share-trigger';
import { resolvePublicSiteHref, useAdminPublicSiteLinks } from '@/lib/admin/public-app-links';
import { useChatOverlay } from '@/components/chat/chat-overlay-context';
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion';
import { routes } from '@/lib/routes';
import { PdfDownloadButton } from '@/components/pdf/pdf-download-button';
import { scrollToSakStanceSection } from '@/lib/sak/scroll-to-sak-stance';
import { isAiChatEnabledPublic, isStemmePlusProductPausedPublic } from '@/lib/product/flags';

type SakPageActionsProps = {
  sakId: string;
  title: string;
  description?: string;
  className?: string;
  appearance?: 'default' | 'editorial';
  showStance?: boolean;
};

export function SakPageActions({ sakId, title, description, className = '', appearance = 'default', showStance = true }: SakPageActionsProps) {
  const { openChat } = useChatOverlay();
  const prefersReducedMotion = usePrefersReducedMotion();
  const usePublicApp = useAdminPublicSiteLinks();
  const sakPath = routes.sak(sakId);
  const sakUrl = resolvePublicSiteHref(sakPath, { usePublicApp });
  const editorial = appearance === 'editorial';
  const outline = cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'h-11 min-h-11 gap-2 rounded-lg bg-card px-3 text-sm text-brand shadow-none motion-reduce:transition-none motion-reduce:transform-none');
  const primary = cn(buttonVariants({ variant: 'default', size: 'lg' }), 'h-11 min-h-11 gap-2 rounded-lg bg-brand px-3 text-brand-foreground hover:bg-brand/90 motion-reduce:transition-none motion-reduce:transform-none');
  const sharePreviewUrl = usePublicApp ? `${sakUrl}/opengraph-image` : `${sakPath}/opengraph-image`;

  return (
    <nav
      aria-label="Sakshandlinger"
      className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-sm ${className}`.trim()}
    >
      {showStance ? (
        <button
          type="button"
          onClick={() => scrollToSakStanceSection(document, { prefersReducedMotion })}
          className={editorial ? primary : 'inline-flex min-h-11 items-center rounded-xl px-3 text-brand transition-colors hover:bg-brand/10 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'}
        >
          Si din mening
          {editorial ? <ArrowUpRight aria-hidden className="size-4" /> : null}
        </button>
      ) : null}
      <ShareTrigger
        data-testid="sak-share-trigger"
        label="Del sak"
        dialogTitle="Del saken"
        openDialogOnClick
        url={sakUrl}
        title={title}
        text={`Se denne saken på Folkets Meninger: ${title}`}
        description={description}
        previewImageUrl={sharePreviewUrl}
        className={editorial ? cn(outline, '[&_svg]:size-4') : undefined}
      />
      <PdfDownloadButton
        href={`/api/pdf/sak/${encodeURIComponent(sakId)}`}
        buttonClassName={editorial ? outline : undefined}
      />
      {isAiChatEnabledPublic() ? (
        <button
          type="button"
          onClick={() => openChat({ issueId: sakId, issueTitle: title })}
          className="inline-flex min-h-11 items-center rounded-xl px-3 text-brand transition-colors hover:bg-brand/10 hover:underline"
        >
          Spør om saken
        </button>
      ) : null}
      {!isStemmePlusProductPausedPublic() ? (
        <PublicSiteLink
          href={routes.stemmePlus}
          className="inline-flex min-h-11 items-center rounded-xl px-3 text-muted-foreground transition-colors hover:bg-muted/60 hover:text-brand hover:underline"
        >
          Om Stemme+
        </PublicSiteLink>
      ) : null}
    </nav>
  );
}
