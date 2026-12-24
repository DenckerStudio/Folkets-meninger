'use client';

import CallToAction from '@/components/ui/call-to-action';
import { RssSubscribeButton } from '@/components/rss/rss-subscribe-button';
import { routes } from '@/lib/routes';

export function BlogCtaBand() {
  return (
    <CallToAction
      title="Få nye forklaringer rett i innboksen"
      subtitle="Én e-post i uka når nyhetsbrevet er klart. Inntil da kan du følge oss via RSS eller opprette konto for å delta i appen."
      primaryButtonText="Følg RSS"
      primaryButtonLink="/blogg/rss.xml"
      secondaryButtonText="Opprett konto"
      secondaryButtonLink={routes.login}
      primaryAction={
        <RssSubscribeButton
          defaultFeed="blogg"
          showIcon={false}
          className="inline-flex min-h-11 items-center justify-center rounded-full bg-[#ba0c2f] px-7 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#00205b]"
        >
          Følg RSS
        </RssSubscribeButton>
      }
      className="bg-[#00205b] text-white [&_h2]:text-white [&_p]:text-white/80 [&_a:last-of-type]:border-white/30 [&_a:last-of-type]:text-white"
    />
  );
}