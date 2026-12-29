'use client';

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
};

export function SakPageActions({ sakId, title, description, className = '' }: SakPageActionsProps) {
  const { openChat } = useChatOverlay();
  const prefersReducedMotion = usePrefersReducedMotion();
  const usePublicApp = useAdminPublicSiteLinks();
  const sakPath = routes.sak(sakId);
  const sakUrl = resolvePublicSiteHref(sakPath, { usePublicApp });
  const sharePreviewUrl = usePublicApp ? `${sakUrl}/opengraph-image` : `${sakPath}/opengraph-image`;

  return (
    <nav
      aria-label="Sakshandlinger"
      className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-sm ${className}`.trim()}
    >
      <PdfDownloadButton href={`/api/pdf/sak/${encodeURIComponent(sakId)}`} />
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
      />
      <button
        type="button"
        onClick={() => scrollToSakStanceSection(document, { prefersReducedMotion })}
        className="inline-flex min-h-11 items-center rounded-xl px-3 text-brand transition-colors hover:bg-brand/10 hover:underline"
      >
        Si din mening
      </button>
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
