import { FrontpageCommunitySection } from '@/components/frontpage/frontpage-community-section';
import { FrontpageExploreSection } from '@/components/frontpage/frontpage-explore-section';
import { FrontpageHeroSection } from '@/components/frontpage/frontpage-hero-section';
import { FrontpageVoteringStrip } from '@/components/frontpage/frontpage-votering-strip';
import { SupportPoolSection } from '@/components/stemme-plus/support-pool-section';
import { WebSectionReveal } from '@/components/motion/web/web-section-reveal';
import { fetchFrontpageData } from '@/lib/landing/frontpage-data';

export async function FrontpageView() {
  const data = await fetchFrontpageData();

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-14 px-4 pb-16 pt-8 sm:px-6 sm:pt-10 lg:gap-16">
      <header className="sr-only">
        <h1>Folkets forside</h1>
        <p>Levende oversikt over Stortinget og debatten i Folkets Meninger.</p>
      </header>

      <WebSectionReveal>
        <FrontpageHeroSection
          hero={data.hero}
          secondarySaker={data.secondarySaker}
          loadFailed={!data.loadFlags.hero}
        />
      </WebSectionReveal>

      <WebSectionReveal>
        <FrontpageVoteringStrip
          items={data.voteringer}
          loadFailed={!data.loadFlags.voteringer}
        />
      </WebSectionReveal>

      <WebSectionReveal>
      <FrontpageCommunitySection
        opinions={data.opinions}
        polls={data.polls}
        pollsSnapshot={data.pollsSnapshot}
        heroPoll={data.heroPoll}
        opinionsFailed={!data.loadFlags.opinions}
        pollsFailed={!data.loadFlags.polls}
      />
      </WebSectionReveal>

      <section aria-label="Støttemål" className="flex justify-center">
        <SupportPoolSection className="w-full max-w-md" />
      </section>

      <WebSectionReveal>
        <FrontpageExploreSection />
      </WebSectionReveal>
    </div>
  );
}