'use client';

import * as HoverCard from '@radix-ui/react-hover-card';
import Link from 'next/link';
import { motion, useReducedMotion } from 'motion/react';
import { PartyLogo } from '@/components/politikere/party-logo';
import { PARTY_BLOC } from '@/lib/partikartet/party-pair-agreement';
import { partyBlocLabelNb } from '@/lib/partikartet/copy';
import { partyInlineDisplayName } from '@/lib/saker/party-inline-match';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';

type PartyInlinePreviewProps = {
  partyId: string;
  children: React.ReactNode;
  className?: string;
};

function partikartetHref(partyId: string): string {
  return `${routes.partikartet}?parti=${encodeURIComponent(partyId)}`;
}

export function PartyInlinePreview({ partyId, children, className }: PartyInlinePreviewProps) {
  const reduceMotion = useReducedMotion();
  const displayName = partyInlineDisplayName(partyId);
  const bloc = PARTY_BLOC[partyId];
  const blocLabel = bloc ? partyBlocLabelNb(bloc) : null;

  return (
    <HoverCard.Root openDelay={160} closeDelay={120}>
      <HoverCard.Trigger asChild>
        <button
          type="button"
          className={cn(
            'inline min-h-11 cursor-help rounded-sm border-b border-dotted border-brand/50 bg-brand/5 px-0.5 font-medium text-foreground transition-colors',
            'hover:border-brand hover:bg-brand/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            className,
          )}
        >
          {children}
        </button>
      </HoverCard.Trigger>
      <HoverCard.Portal>
        <HoverCard.Content
          side="top"
          align="center"
          sideOffset={8}
          collisionPadding={12}
          className="z-[100] w-[min(300px,calc(100vw-2rem))] outline-none"
        >
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: reduceMotion ? 0 : 0.16, ease: 'easeOut' }}
            className="rounded-xl border border-border bg-card p-4 shadow-lg ring-1 ring-border/70"
          >
            <div className="flex items-start gap-3">
              <PartyLogo partyName={displayName} decorative className="h-10 w-10 shrink-0" />
              <div className="min-w-0 space-y-1">
                <p className="text-sm font-semibold leading-snug text-foreground">{displayName}</p>
                {blocLabel ? (
                  <p className="text-xs text-muted-foreground">
                    Blokk: <span className="font-medium text-foreground">{blocLabel}</span>
                  </p>
                ) : null}
              </div>
            </div>
            <Link
              href={partikartetHref(partyId)}
              className="mt-3 inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-brand/20 bg-brand/5 px-3 text-sm font-medium text-brand transition-colors hover:bg-brand/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Se på Partikartet
            </Link>
          </motion.div>
          <HoverCard.Arrow className="fill-card stroke-border" />
        </HoverCard.Content>
      </HoverCard.Portal>
    </HoverCard.Root>
  );
}