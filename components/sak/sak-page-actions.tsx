'use client';

import Link from 'next/link';
import { ShareTrigger } from '@/components/share/share-trigger';
import { useChatOverlay } from '@/components/chat/chat-overlay-context';
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion';
import { routes } from '@/lib/routes';
import { scrollToSakStanceSection } from '@/lib/sak/scroll-to-sak-stance';

type SakPageActionsProps = {
  sakId: string;
  title: string;
  description?: string;
  className?: string;
};

export function SakPageActions({ sakId, title, description, className = '' }: SakPageActionsProps) {
  const { openChat } = useChatOverlay();
  const prefersReducedMotion = usePrefersReducedMotion();
  const sakUrl = routes.sak(sakId);

  return (
    <nav
      aria-label="Sakshandlinger"
      className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-sm ${className}`.trim()}
    >
      <ShareTrigger
        label="Del sak"
        dialogTitle="Del saken"
        url={sakUrl}
        title={title}
        text={`Se denne saken på Folkets Meninger: ${title}`}
        description={description}
        previewImageUrl={`${sakUrl}/opengraph-image`}
      />
      <button
        type="button"
        onClick={() => scrollToSakStanceSection(document, { prefersReducedMotion })}
        className="inline-flex min-h-11 items-center rounded-xl px-3 text-brand transition-colors hover:bg-brand/10 hover:underline"
      >
        Si din mening
      </button>
      <button
        type="button"
        onClick={() => openChat({ issueId: sakId, issueTitle: title })}
        className="inline-flex min-h-11 items-center rounded-xl px-3 text-brand transition-colors hover:bg-brand/10 hover:underline"
      >
        Spør Stemme+
      </button>
      <Link
        href={routes.stemmePlus}
        className="inline-flex min-h-11 items-center rounded-xl px-3 text-muted-foreground transition-colors hover:bg-muted/60 hover:text-brand hover:underline"
      >
        Om Stemme+
      </Link>
    </nav>
  );
}
