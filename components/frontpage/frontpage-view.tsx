import { FrontpageCommunitySection } from '@/components/frontpage/frontpage-community-section';
import { FrontpageExploreSection } from '@/components/frontpage/frontpage-explore-section';
import { FrontpageHearingsSection, FrontpageAnalysesSection } from '@/components/frontpage/frontpage-source-sections';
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

      {data.hearings.length > 0 && (
        <WebSectionReveal><FrontpageHearingsSection items={data.hearings} /></WebSectionReveal>
      )}

      {data.voteringer.length > 0 && (
        <WebSectionReveal><FrontpageVoteringStrip items={data.voteringer} /></WebSectionReveal>
      )}

      {(data.opinions.length > 0 || data.polls.length > 0) && (
        <WebSectionReveal>
          <FrontpageCommunitySection
            opinions={data.opinions}
            polls={data.polls}
            pollsSnapshot={data.pollsSnapshot}
            heroPoll={data.heroPoll}
          />
        </WebSectionReveal>
      )}

      {data.analyses.length > 0 && (
        <WebSectionReveal><FrontpageAnalysesSection items={data.analyses} /></WebSectionReveal>
      )}

      <SupportPoolSection className="mx-auto w-full max-w-md" />

      <WebSectionReveal>
        <FrontpageExploreSection />
      </WebSectionReveal>
    </div>
  );
}