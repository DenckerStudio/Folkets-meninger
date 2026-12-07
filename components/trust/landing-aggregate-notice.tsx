import Link from 'next/link';
import { routes } from '@/lib/routes';
import { cn, formatNumber } from '@/lib/utils';

type LandingAggregateNoticeProps = {
  count?: number;
  countLabel?: string;
  countLabelSingular?: string;
  className?: string;
};

/**
 * Forsidens forbehold om aggregater: minst 14px og lesbar kontrast (WCAG AA på hvit bakgrunn).
 */
export function LandingAggregateNotice({
  count,
  countLabel = 'stemmer',
  countLabelSingular,
  className,
}: LandingAggregateNoticeProps) {
  const label = count === 1 && countLabelSingular ? countLabelSingular : countLabel;
  const countPart =
    count != null && count > 0 ? ` (${formatNumber(count)} ${label})` : '';

  return (
    <p className={cn('text-sm leading-relaxed text-[#001433]/80', className)}>
      Blant brukerne av Folkets Meninger — ikke representativt for hele befolkningen og ikke en
      meningsmåling.{countPart}{' '}
      <Link
        href={routes.omMetode}
        className="font-medium text-[#00205b] underline-offset-2 hover:text-[#ba0c2f] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00205b] focus-visible:ring-offset-2"
      >
        Slik velges avstemninger og regnes tallene
      </Link>
      .
    </p>
  );
}