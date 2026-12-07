import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { routes } from '@/lib/routes';
import { formatNumber } from '@/lib/utils';
import type { LandingOpenPollsSnapshot } from '@/lib/landing/home-data';

const landingLinkFocusClass =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00205b] focus-visible:ring-offset-2';

export function HeroLiveStats({ snapshot }: { snapshot: LandingOpenPollsSnapshot }) {
  if (snapshot.openCount <= 0) return null;

  return (
    <Link
      href={routes.avstemninger}
      className={`mx-auto mt-8 flex w-full max-w-xl min-h-11 flex-col gap-2 rounded-2xl border border-[#ba0c2f]/25 bg-white/90 px-4 py-4 text-sm text-[#001433] shadow-sm backdrop-blur-md transition-colors hover:border-[#00205b]/35 hover:bg-white sm:flex-row sm:flex-wrap sm:items-center sm:justify-center sm:gap-x-6 sm:gap-y-1 ${landingLinkFocusClass}`}
    >
      <span className="inline-flex items-center justify-center gap-2 font-semibold text-[#00205b]">
        <span className="h-2 w-2 shrink-0 rounded-full bg-[#ba0c2f]" aria-hidden />
        {formatNumber(snapshot.openCount)} åpne avstemning{snapshot.openCount === 1 ? '' : 'er'}
      </span>
      {snapshot.nearestDeadlineLabel ? (
        <span className="text-[#001433]/75">
          Nærmeste frist:{' '}
          <span className="font-medium text-[#001433]">{snapshot.nearestDeadlineLabel}</span>
        </span>
      ) : null}
      {snapshot.publicVoteCount != null ? (
        <span className="text-[#001433]/75">
          {formatNumber(snapshot.publicVoteCount)} stemmer registrert (samlet, uten navn)
        </span>
      ) : null}
      <span className="inline-flex items-center gap-1 font-semibold text-[#00205b]">
        Se avstemninger
        <ArrowRight className="h-4 w-4 shrink-0" aria-hidden />
      </span>
    </Link>
  );
}