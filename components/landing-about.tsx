'use client';

import Link from 'next/link';
import { BookOpen, Landmark, Scale } from 'lucide-react';
import { LandingHeadingRule } from '@/components/icons/civic';
import { LandingSectionContainer } from '@/components/landing-section-container';
import { LandingUserBenefits } from '@/components/landing-user-benefits';
import { BentoFeatureGrid } from '@/components/ui/bento-feature-grid';
import { SoftBlurIn } from '@/components/ui/soft-blur-in';
import { TextReveal } from '@/components/ui/text-reveal';
import { LANDING_BENEFITS_EYEBROW, LANDING_BENEFITS_TITLE } from '@/lib/landing/homepage-copy';
import { OM_INTRO, OM_LINKS, OM_WHY_POINTS } from '@/lib/landing/om-content';
import { routes } from '@/lib/routes';
import { touchTargetLinkClass } from '@/lib/touch-target';
import { cn } from '@/lib/utils';

function SectionBlock({
  eyebrow,
  title,
  children,
  className,
}: {
  eyebrow: string;
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('mt-20 border-t border-[#00205b]/10 pt-16 first:mt-0 first:border-t-0 first:pt-0', className)}>
      <SoftBlurIn>
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-brand-accent">{eyebrow}</p>
        <h3 className="mt-3 text-balance text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{title}</h3>
        <LandingHeadingRule />
      </SoftBlurIn>
      <SoftBlurIn delay={0.1} className="mt-8">
        {children}
      </SoftBlurIn>
    </div>
  );
}

/** Kort «om oss»-teaser på forsiden — detaljer på /om-oss og /faq. */
export function LandingAbout() {
  const whyTiles = OM_WHY_POINTS.map((point, i) => ({
    icon: [Landmark, Scale, BookOpen][i] ?? Landmark,
    title: point.title,
    body: point.body,
    accentClassName: i === 1 ? 'text-[#ba0c2f]' : 'text-[#00205b]',
    className: i === 0 ? 'sm:col-span-2' : undefined,
  }));

  return (
    <LandingSectionContainer>
      <section id="om-oss" className="scroll-mt-site-header">
        <div className="mx-auto max-w-3xl text-center">
          <SoftBlurIn>
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-brand-accent">Om oss</p>
          </SoftBlurIn>
          <SoftBlurIn delay={0.08}>
            <h2 className="mt-4 text-balance text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl md:text-5xl">
              Om Folkets Meninger
            </h2>
            <LandingHeadingRule className="landing-heading-rule--center" />
          </SoftBlurIn>
          <SoftBlurIn delay={0.14}>
            <TextReveal
              text={OM_INTRO}
              className="mt-5 text-lg leading-relaxed text-[#001433]/70"
              amount={0.2}
              stagger={0.04}
            />
          </SoftBlurIn>
          <SoftBlurIn delay={0.18}>
            <p className="mt-6 text-sm text-[#001433]/65">
              <Link
                href={OM_LINKS.blogg}
                className="font-semibold text-[#00205b] underline-offset-2 hover:text-[#ba0c2f] hover:underline"
              >
                Les bloggen
              </Link>
              {' '}
              for forklaringer og oppdateringer om saker og tjenesten.
            </p>
          </SoftBlurIn>
        </div>

        <div className="mx-auto mt-14 max-w-5xl">
          <BentoFeatureGrid tiles={whyTiles} />
        </div>

        <SectionBlock eyebrow={LANDING_BENEFITS_EYEBROW} title={LANDING_BENEFITS_TITLE}>
          <LandingUserBenefits />
        </SectionBlock>

        <div className="mt-16 flex flex-col items-center gap-4 text-center sm:flex-row sm:justify-center sm:gap-6">
          <Link
            href={routes.omOss}
            className={cn(
              touchTargetLinkClass,
              'inline-flex min-h-11 items-center rounded-full bg-[#00205b] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#ba0c2f]',
            )}
          >
            Les mer om oss
          </Link>
          <Link
            href={routes.faq}
            className={cn(
              touchTargetLinkClass,
              'inline-flex min-h-11 items-center text-sm font-semibold text-[#00205b] underline-offset-2 hover:text-[#ba0c2f] hover:underline',
            )}
          >
            Vanlige spørsmål
          </Link>
          <Link
            href={routes.innspill}
            className={cn(
              touchTargetLinkClass,
              'inline-flex min-h-11 items-center text-sm font-semibold text-[#00205b] underline-offset-2 hover:text-[#ba0c2f] hover:underline',
            )}
          >
            Gi innspill
          </Link>
        </div>
      </section>
    </LandingSectionContainer>
  );
}