import type { CSSProperties } from 'react';
import { Suspense } from 'react';
import Link from 'next/link';
import { Info } from 'lucide-react';
import { LandingMeshBackground } from '@/components/landing-mesh-background';
import { HeroLiveStatsSection } from '@/components/hero-live-stats-section';
import {
  LANDING_HERO_CARD_COPY,
  LANDING_HERO_H1_KEYWORD,
  LANDING_HERO_H1_LINE_1,
  LANDING_HERO_H1_LINE_2,
  LANDING_HERO_PRIMARY_CTA,
  LANDING_HERO_SUBHEAD,
} from '@/lib/landing/homepage-copy';
import { splitHighlightPhrase } from '@/lib/landing/highlight-phrase';
import { routes } from '@/lib/routes';

const landingLinkFocusClass =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00205b] focus-visible:ring-offset-2';

const heroKeywordStyle = { '--shiny-width': '120px' } as CSSProperties;

function HeroHeadingLineTwo() {
  const parts = splitHighlightPhrase(LANDING_HERO_H1_LINE_2, LANDING_HERO_H1_KEYWORD);
  if (!parts) {
    return <span className="block">{LANDING_HERO_H1_LINE_2}</span>;
  }

  return (
    <span className="block">
      {parts.before}
      <span
        className="inline text-brand-accent motion-safe:md:animate-shiny-text motion-safe:md:bg-clip-text motion-safe:md:bg-no-repeat motion-safe:md:[background-size:var(--shiny-width)_100%] motion-safe:md:bg-gradient-to-r motion-safe:md:from-transparent motion-safe:md:via-white motion-safe:md:via-50% motion-safe:md:to-transparent"
        style={heroKeywordStyle}
      >
        {parts.match}
      </span>
      {parts.after}
    </span>
  );
}

/**
 * Server-rendered hero — LCP-tekst i første HTML uten client-motion eller data-await.
 */
export function HeroSectionStatic() {
  const sectionClass =
    'landing-hero relative z-0 flex w-full min-h-[min(88vh,52rem)] flex-col items-center justify-center overflow-hidden bg-background py-16 pb-10 text-center sm:py-20 sm:pb-12';

  return (
    <section className={sectionClass}>
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-2 bg-gradient-to-r from-[#ba0c2f] via-white to-[#00205b]"
        aria-hidden
      />
      <LandingMeshBackground />

      <div className="relative z-10 mx-auto w-full max-w-5xl px-4 sm:px-6 lg:px-8">
        <div className="inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 bg-white/90 text-[#00205b] text-sm font-medium mb-8 border border-[#00205b]/15 backdrop-blur-md shadow-sm">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#ba0c2f] motion-safe:md:animate-pulse" />
          Norsk demokrati — uavhengig plattform
        </div>

        <h1 className="text-4xl tracking-tight font-extrabold text-[#001433] sm:text-6xl md:text-7xl mb-6 drop-shadow-[0_1px_0_rgba(255,255,255,0.85)]">
          <span className="block mb-2">{LANDING_HERO_H1_LINE_1}</span>
          <HeroHeadingLineTwo />
        </h1>

        <p className="mt-6 max-w-2xl mx-auto text-lg text-[#001433]/80 sm:text-xl leading-relaxed">
          {LANDING_HERO_SUBHEAD}
        </p>

        <Suspense fallback={null}>
          <HeroLiveStatsSection />
        </Suspense>

        <div className="mt-8 sm:mt-10 max-w-sm sm:max-w-md mx-auto flex flex-col sm:flex-row sm:justify-center gap-2.5 sm:gap-3">
          <Link
            href={routes.login}
            className={`inline-flex min-h-11 w-full sm:w-auto items-center justify-center rounded-full px-5 py-2.5 text-sm font-semibold text-white bg-[#ba0c2f] shadow-md transition-colors duration-200 hover:bg-[#00205b] sm:px-7 sm:py-3 sm:text-base ${landingLinkFocusClass}`}
          >
            {LANDING_HERO_PRIMARY_CTA}
          </Link>
          <Link
            href={routes.utforsk}
            className={`inline-flex min-h-11 w-full sm:w-auto items-center justify-center rounded-full border-2 border-[#00205b]/20 bg-white/90 px-5 py-2.5 text-sm font-semibold text-[#00205b] backdrop-blur-md transition-colors duration-200 hover:border-[#00205b]/45 hover:bg-white sm:px-7 sm:py-3 sm:text-base ${landingLinkFocusClass}`}
          >
            Utforsk saker
          </Link>
        </div>

        <div className="mx-auto mt-12 flex w-full max-w-xl flex-col items-center justify-center rounded-2xl border border-[#00205b]/10 bg-white/85 px-6 py-7 text-center shadow-sm backdrop-blur-md sm:mt-14 sm:px-8 sm:py-8">
          <Info className="mb-3 h-5 w-5 shrink-0 text-[#00205b]/55" aria-hidden />
          <p className="text-pretty text-sm leading-relaxed text-[#001433]/75 sm:text-base">
            {LANDING_HERO_CARD_COPY}
          </p>
        </div>
      </div>
    </section>
  );
}