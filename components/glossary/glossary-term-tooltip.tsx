'use client';

import * as HoverCard from '@radix-ui/react-hover-card';
import { ExternalLink } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useId,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
} from 'react';
import { GLOSSARY_CATEGORY_LABELS } from '@/lib/glossary/constants';
import type { PublicPoliticalGlossaryTerm } from '@/lib/glossary/types';
import { cn } from '@/lib/utils';

type GlossaryTermTooltipProps = {
  term: PublicPoliticalGlossaryTerm;
  children: ReactNode;
  className?: string;
  /** Når markøren står inni et klikkbart kort/lenke: stopp bubbling og unngå nested button. */
  isolateInteraction?: boolean;
};

function useCoarsePointer(): boolean {
  const [coarse, setCoarse] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(hover: none), (pointer: coarse)');
    const update = () => setCoarse(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  return coarse;
}

export function GlossaryTermTooltip({
  term,
  children,
  className,
  isolateInteraction = false,
}: GlossaryTermTooltipProps): ReactElement {
  const tooltipId = useId();
  const touchMode = useCoarsePointer();
  const [open, setOpen] = useState(false);

  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    const onDocumentKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
      }
    };
    document.addEventListener('keydown', onDocumentKeyDown);
    return () => document.removeEventListener('keydown', onDocumentKeyDown);
  }, [open, close]);

  const onTriggerKeyDown = (event: KeyboardEvent<HTMLSpanElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      setOpen((current) => !current);
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
    }
  };

  const onTriggerClick = (event: MouseEvent<HTMLSpanElement>) => {
    if (isolateInteraction) {
      event.preventDefault();
      event.stopPropagation();
    }
    if (touchMode || isolateInteraction) {
      setOpen((current) => !current);
    }
  };

  return (
    <HoverCard.Root
      open={touchMode ? open : undefined}
      onOpenChange={touchMode ? setOpen : undefined}
      openDelay={touchMode ? 0 : 140}
      closeDelay={touchMode ? 0 : 160}
    >
      <HoverCard.Trigger asChild>
        <span
          role={isolateInteraction ? undefined : 'button'}
          tabIndex={isolateInteraction ? undefined : 0}
          data-glossary-slug={term.slug}
          aria-describedby={open ? tooltipId : undefined}
          aria-label={`Forklaring: ${term.term}`}
          className={cn(
            'cursor-help border-b border-dotted border-muted-foreground/45 decoration-clone',
            'rounded-sm outline-none transition-colors hover:border-brand/50 hover:text-foreground',
            'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
            className,
          )}
          onClick={onTriggerClick}
          onKeyDown={onTriggerKeyDown}
        >
          {children}
        </span>
      </HoverCard.Trigger>
      <HoverCard.Portal>
        <HoverCard.Content
          id={tooltipId}
          role="tooltip"
          side="top"
          align="start"
          sideOffset={10}
          collisionPadding={16}
          className="z-[80] w-[min(20rem,calc(100vw-2rem))] outline-none"
        >
          <GlossaryTooltipCard term={term} />
          <HoverCard.Arrow className="fill-card" />
        </HoverCard.Content>
      </HoverCard.Portal>
    </HoverCard.Root>
  );
}

function GlossaryTooltipCard({ term }: { term: PublicPoliticalGlossaryTerm }) {
  const categoryLabel = GLOSSARY_CATEGORY_LABELS[term.category];
  const readMore = term.read_more_url?.trim();

  return (
    <div className="pointer-events-auto rounded-xl border border-border bg-card p-4 text-card-foreground shadow-lg ring-1 ring-border/50">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm font-semibold text-foreground">{term.term}</p>
        <span className="rounded-full border border-border bg-muted/50 px-2 py-0.5 text-[0.65rem] font-medium uppercase tracking-wide text-muted-foreground">
          {categoryLabel}
        </span>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{term.short_definition}</p>
      {readMore ? (
        <a
          href={readMore}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-brand hover:underline"
        >
          Les mer
          <ExternalLink className="size-3.5 shrink-0" aria-hidden />
          <span className="sr-only"> (åpnes i ny fane)</span>
        </a>
      ) : null}
    </div>
  );
}