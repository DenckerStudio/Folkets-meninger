'use client';

import Link from 'next/link';
import { WebAnimatedGroup } from '@/components/motion/web/web-animated-group';
import { WebMagicCard } from '@/components/motion/web/web-magic-card';
import {
  ArrowLeftRight,
  ArrowRight,
  FileText,
  Landmark,
  Scale,
  Users,
  Vote,
} from 'lucide-react';
import { FRONTPAGE_EXPLORE_CARDS, FRONTPAGE_SECTION } from '@/lib/landing/frontpage-copy';
import { cn } from '@/lib/utils';
import { routes } from '@/lib/routes';
import { FrontpageSection, frontpageFocusRing } from '@/components/frontpage/frontpage-section';

const ICONS = {
  saker: Landmark,
  politikere: Users,
  sammenlign: ArrowLeftRight,
  valgomat: Scale,
  blogg: FileText,
} as const;

export function FrontpageExploreSection() {
  return (
    <FrontpageSection
      id="frontpage-explore"
      title={FRONTPAGE_SECTION.exploreTitle}
      description="Snarveier til det du vil gjøre på Folkets Meninger."
    >
      <WebAnimatedGroup
        as="div"
        asChild="div"
        preset="slide"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
      >
        {FRONTPAGE_EXPLORE_CARDS.map((card) => {
          const Icon = ICONS[card.key as keyof typeof ICONS] ?? Vote;
          return (
            <WebMagicCard key={card.key} className="rounded-2xl">
            <Link
              href={card.href}
              className={cn(
                frontpageFocusRing,
                'group flex min-h-11 flex-col rounded-[inherit] bg-card p-5 transition-colors hover:border-brand/35 hover:bg-muted/30',
              )}
            >
              <Icon className="h-6 w-6 text-brand" aria-hidden />
              <h3 className="mt-3 text-lg font-semibold text-foreground group-hover:text-brand">{card.title}</h3>
              <p className="mt-2 flex-1 text-sm text-muted-foreground">{card.description}</p>
              <span className="mt-4 inline-flex min-h-11 items-center text-sm font-semibold text-brand">
                Åpne <ArrowRight className="ml-1 h-4 w-4" aria-hidden />
              </span>
            </Link>
            </WebMagicCard>
          );
        })}
      </WebAnimatedGroup>
      <nav aria-label="Delta i demokratiet" className="flex flex-wrap gap-x-6 gap-y-2">
        <Link href={routes.folketsMeninger} className={cn(frontpageFocusRing, 'inline-flex min-h-11 items-center text-sm font-semibold text-brand hover:underline')}>Delta i diskusjonen <ArrowRight className="ml-1 h-4 w-4" aria-hidden /></Link>
        <Link href={routes.avstemninger} className={cn(frontpageFocusRing, 'inline-flex min-h-11 items-center text-sm font-semibold text-brand hover:underline')}>Utforsk avstemninger <ArrowRight className="ml-1 h-4 w-4" aria-hidden /></Link>
        <Link href={routes.horinger} className={cn(frontpageFocusRing, 'inline-flex min-h-11 items-center text-sm font-semibold text-brand hover:underline')}>Høringer <ArrowRight className="ml-1 h-4 w-4" aria-hidden /></Link>
      </nav>
    </FrontpageSection>
  );
}