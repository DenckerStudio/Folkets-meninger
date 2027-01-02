'use client';

import Link from 'next/link';
import { WebAnimatedGroup } from '@/components/motion/web/web-animated-group';
import { WebMagicCard } from '@/components/motion/web/web-magic-card';
import { ArrowRight } from 'lucide-react';
import type { FrontpageHero, FrontpageSakCard } from '@/lib/landing/frontpage-data';
import { FRONTPAGE_SECTION } from '@/lib/landing/frontpage-copy';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { FrontpageSection, frontpageFocusRing } from '@/components/frontpage/frontpage-section';
import { GlossaryRichText } from '@/components/glossary/glossary-rich-text';
import { FrontpageThemeChooser } from '@/components/frontpage/frontpage-theme-chooser';

type FrontpageHeroSectionProps = {
  hero: FrontpageHero | null;
  secondarySaker: FrontpageSakCard[];
  loadFailed?: boolean;
};

function HeroFeaturedCard({ hero }: { hero: FrontpageHero }) {
  return (
    <WebMagicCard className="rounded-3xl">
    <Link
      href={hero.href}
      data-testid="frontpage-featured"
      className={cn(
        frontpageFocusRing,
        'group flex flex-col rounded-[inherit] bg-card p-5 shadow-sm transition-shadow hover:shadow-md sm:p-6',
      )}
    >
      <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
        <span className="rounded-full bg-brand/10 px-2.5 py-1 text-brand">{hero.badge}</span>
        {hero.category ? (
          <span className="rounded-full border border-border px-2.5 py-1 text-muted-foreground">
            {hero.category}
          </span>
        ) : null}
        {hero.meta ? <span className="text-muted-foreground">{hero.meta}</span> : null}
      </div>
      <h3 className="mt-4 text-balance text-2xl font-bold tracking-tight text-foreground transition-colors group-hover:text-brand sm:text-3xl">
        {hero.title}
      </h3>
      <p className="mt-2 max-w-4xl text-pretty text-base leading-relaxed text-muted-foreground line-clamp-4">
        <GlossaryRichText
          text={hero.summary || (hero.kind === 'editorial' ? 'Les hele analysen.' : 'Les mer på sakssiden.')}
          isolateInteraction
        />
      </p>
      <span className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-brand">
        Les mer <ArrowRight className="ml-1 h-4 w-4" aria-hidden />
      </span>
    </Link>
    </WebMagicCard>
  );
}

function SecondarySakCard({ card }: { card: FrontpageSakCard }) {
  return (
    <WebMagicCard className="h-full rounded-2xl">
    <Link
      href={card.href}
      data-testid="frontpage-secondary-case"
      className={cn(
        frontpageFocusRing,
        'group flex h-full flex-col rounded-[inherit] bg-card p-4 transition-colors hover:border-brand/30 hover:bg-muted/30',
      )}
    >
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="font-medium text-brand">{card.statusLabel}</span>
        <span className="text-muted-foreground">{card.category}</span>
      </div>
      <h3 className="mt-2 text-lg font-semibold leading-snug text-foreground line-clamp-2 group-hover:text-brand">
        {card.title}
      </h3>
      {card.summary && <p className="mt-2 text-sm text-muted-foreground line-clamp-2">
        <GlossaryRichText text={card.summary} isolateInteraction />
      </p>}
      {card.meta ? <p className="mt-3 text-xs text-muted-foreground">{card.meta}</p> : null}
    </Link>
    </WebMagicCard>
  );
}

export function FrontpageHeroSection({ hero, secondarySaker, loadFailed }: FrontpageHeroSectionProps) {
  return (
    <FrontpageSection
      id="frontpage-hero"
      eyebrow={FRONTPAGE_SECTION.heroEyebrow}
      title={FRONTPAGE_SECTION.heroTitle}
      description="Hva Stortinget behandler nå — med direkte vei inn i sakene."
      action={<FrontpageThemeChooser />}
    >
      {hero ? (
        <div className="flex flex-col gap-4">
          <HeroFeaturedCard hero={hero} />
          {secondarySaker.length > 0 && <div className="flex flex-col gap-3">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              {FRONTPAGE_SECTION.heroSecondary}
            </p>
            <WebAnimatedGroup as="div" asChild="div" preset="slide" className={cn(
              'grid gap-3',
              secondarySaker.length === 2 && 'sm:grid-cols-2',
              secondarySaker.length > 2 && 'sm:grid-cols-3',
            )}>
              {secondarySaker.map((card) => (
                <SecondarySakCard key={card.id} card={card} />
              ))}
            </WebAnimatedGroup>
          </div>}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          {loadFailed ? 'Vi kunne ikke hente aktuelle saker akkurat nå.' : 'Ingen aktuelle saker tilgjengelig.'}{' '}
          <Link href={routes.saker} className={cn(frontpageFocusRing, 'font-semibold text-brand underline')}>Utforsk Stortingets saker</Link>.
        </p>
      )}
    </FrontpageSection>
  );
}