'use client';

import Link from 'next/link';
import { cn } from '@/lib/utils';
import { MessageSquarePlus } from 'lucide-react';
import { LandingLogo } from '@/components/landing-logo';
import { FlagStripe } from '@/components/motion/flag-stripe';
import { routes } from '@/lib/routes';
import { touchTargetLinkClass } from '@/lib/touch-target';
import { useAuth } from '@/hooks/use-auth';
import { isAnalyticsEnabled } from '@/lib/analytics/flags';
import { ANALYTICS_FOOTER_NOTICE } from '@/lib/analytics/collection-notice';
import { useGuestNavVisibility } from '@/components/guest-nav-visibility-provider';
import { isHrefHiddenForGuest } from '@/lib/public-pages/guest-nav-visibility';
import { LANDING_FOOTER_TAGLINE } from '@/lib/landing/homepage-copy';
import { isStemmePlusProductPausedPublic } from '@/lib/product/flags';
import { RssSubscribeButton } from '@/components/rss/rss-subscribe-button';
import { isFormbricksEnabled } from '@/lib/formbricks/flags';

const platformLinks = [
  { href: routes.saker, label: 'Saker' },
  { href: routes.denneUka, label: 'Dette skjer nå' },
  { href: routes.horinger, label: 'Høringer' },
  { href: routes.politikere, label: 'Politikere' },
  { href: routes.folketsMeninger, label: 'Folkets meninger' },
] as const;

const trustLinksBase = [
  { href: routes.hvaErAnnerledes, label: 'Hva er annerledes' },
  { href: routes.faq, label: 'Vanlige spørsmål' },
  { href: routes.personvern, label: 'Personvern' },
  { href: routes.vilkar, label: 'Brukervilkår' },
  { href: routes.omAi, label: 'AI og modeller' },
  { href: routes.omMetode, label: 'Metode for avstemninger' },
  { href: routes.apneData, label: 'Åpne data (API)' },
] as const;

function buildTrustLinks(publicDonationsEnabled: boolean): { href: string; label: string }[] {
  const links: { href: string; label: string }[] = [...trustLinksBase];
  if (isFormbricksEnabled()) {
    links.splice(2, 0, {
      href: `${routes.personvern}#tilbakemeldingsundersokelser`,
      label: 'Tilbakemeldingsundersøkelser',
    });
  }
  if (!isStemmePlusProductPausedPublic()) {
    links.splice(2, 0, { href: routes.stemmePlus, label: 'Stemme+' });
  }
  if (publicDonationsEnabled) {
    links.push({ href: routes.stott, label: 'Støtt Folkets Meninger' });
  }
  return links;
}

const signedOutAboutLinks = [
  { href: routes.omOss, label: 'Om oss' },
  { href: routes.blogg, label: 'Blogg' },
  { href: routes.newsletter, label: 'Nyhetsbrev' },
  { href: routes.login, label: 'Logg inn' },
] as const;

const signedInAboutLinks = [
  { href: routes.omOss, label: 'Om oss' },
  { href: routes.blogg, label: 'Blogg' },
  { href: routes.newsletter, label: 'Nyhetsbrev' },
  { href: routes.dashboard, label: 'Dashboard' },
] as const;

export function LandingFooter({
  publicDonationsEnabled = false,
}: {
  publicDonationsEnabled?: boolean;
}) {
  const year = new Date().getFullYear();
  const { user } = useAuth();
  const { hiddenHrefs } = useGuestNavVisibility();
  const isLoggedIn = Boolean(user);
  const visiblePlatformLinks = platformLinks.filter(
    (link) => !isHrefHiddenForGuest(link.href, hiddenHrefs, isLoggedIn),
  );
  const aboutLinks = user ? signedInAboutLinks : signedOutAboutLinks;
  const trustLinks = buildTrustLinks(publicDonationsEnabled);
  const showAnalyticsNotice = isAnalyticsEnabled();

  return (
    <footer className="mt-8 border-t border-border bg-muted/40 text-foreground">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-5 lg:gap-8">
          <div className="lg:col-span-2">
            <Link
              href={routes.home}
              aria-label="Folkets meninger – til forsiden"
              className="inline-flex rounded-md transition-opacity hover:opacity-90"
            >
              <LandingLogo appearance="auto" />
            </Link>
            <p className="mt-5 max-w-md text-sm leading-relaxed text-muted-foreground">
              {LANDING_FOOTER_TAGLINE}
            </p>
            <Link
              href={routes.innspill}
              className={cn(
                touchTargetLinkClass,
                'mt-5 gap-2 text-sm font-medium text-brand transition-colors hover:text-brand-accent',
              )}
            >
              <MessageSquarePlus className="h-4 w-4" aria-hidden />
              Kontakt oss / gi innspill
            </Link>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-accent">Plattform</h2>
            <ul className="mt-4 space-y-3">
              {visiblePlatformLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className={cn(
                      touchTargetLinkClass,
                      'text-sm text-muted-foreground transition-colors hover:text-brand-accent',
                    )}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-accent">Tillit</h2>
            <ul className="mt-4 space-y-3">
              {trustLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className={cn(
                      touchTargetLinkClass,
                      'text-sm text-muted-foreground transition-colors hover:text-brand-accent',
                    )}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-accent">Om</h2>
            <ul className="mt-4 space-y-3">
              {aboutLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className={cn(
                      touchTargetLinkClass,
                      'text-sm text-muted-foreground transition-colors hover:text-brand-accent',
                    )}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-12 space-y-3 border-t border-border pt-6">
          {showAnalyticsNotice ? (
            <p className="text-xs text-muted-foreground">
              {ANALYTICS_FOOTER_NOTICE}{' '}
              <Link
                href={routes.personvern}
                className="font-medium text-brand underline-offset-2 hover:text-brand-accent hover:underline"
              >
                Les mer
              </Link>
            </p>
          ) : null}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-muted-foreground">© {year} Folkets meninger. Alle rettigheter forbeholdt.</p>
            <div className="flex flex-wrap items-center gap-3 sm:justify-end">
              <RssSubscribeButton variant="footer" label="RSS" />
              <p className="text-xs text-muted-foreground">
                Uavhengig initiativ — vi samarbeider ikke med Regjeringen eller Stortinget.
              </p>
            </div>
          </div>
        </div>
      </div>
      <FlagStripe animate />
    </footer>
  );
}
