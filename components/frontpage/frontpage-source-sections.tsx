import Link from 'next/link';
import { ArrowRight, CalendarDays } from 'lucide-react';
import { FrontpageSection, frontpageFocusRing } from '@/components/frontpage/frontpage-section';
import type { FrontpageAnalysisCard, FrontpageHearingCard } from '@/lib/landing/frontpage-data';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';

function SectionLink({ href, children }: { href: string; children: string }) {
  return <Link href={href} className={cn(frontpageFocusRing, 'inline-flex min-h-11 items-center text-sm font-semibold text-brand hover:underline')}>
    {children} <ArrowRight className="ml-1 h-4 w-4" aria-hidden />
  </Link>;
}

export function FrontpageHearingsSection({ items }: { items: FrontpageHearingCard[] }) {
  if (!items.length) return null;
  return (
    <FrontpageSection id="frontpage-hearings" title="Høringer med nærmeste frist"
      description="Saker Stortinget har åpnet for innspill. Se fristen og hvordan du kan bidra.">
      <ul className="grid list-none gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {items.map(item => (
          <li key={item.id}>
            <Link href={item.href} className={cn(frontpageFocusRing, 'group flex h-full min-h-44 flex-col gap-3 rounded-2xl border border-border bg-card p-5 hover:border-brand/35')}>
              <span className="text-xs font-semibold text-brand">Åpen for innspill</span>
              <h3 className="font-semibold leading-snug text-foreground group-hover:text-brand">{item.title}</h3>
              {item.committee && <p className="text-xs text-muted-foreground">{item.committee}</p>}
              <p className="mt-auto flex items-start gap-2 text-xs text-muted-foreground"><CalendarDays aria-hidden className="h-4 w-4 shrink-0 text-brand" />Frist {item.deadlineLabel}</p>
              <span className="inline-flex items-center text-sm font-semibold text-brand">Les og gi innspill <ArrowRight aria-hidden className="ml-1 h-4 w-4" /></span>
            </Link>
          </li>
        ))}
      </ul>
      <SectionLink href={routes.horinger}>Se alle høringer</SectionLink>
    </FrontpageSection>
  );
}

export function FrontpageAnalysesSection({ items }: { items: FrontpageAnalysisCard[] }) {
  if (!items.length) return null;
  return (
    <FrontpageSection id="frontpage-analyses" title="Siste fra redaksjonen"
      description="Publiserte analyser og forklaringer som gjør politiske saker lettere å forstå.">
      <ul className="grid list-none gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map(item => (
          <li key={item.href}>
            <Link href={item.href} className={cn(frontpageFocusRing, 'group flex h-full flex-col gap-3 rounded-2xl border border-border bg-card p-5 hover:border-brand/35')}>
              <p className="text-xs text-muted-foreground">{item.category ? `${item.category} · ` : ''}{item.dateLabel}</p>
              <h3 className="font-semibold leading-snug text-foreground group-hover:text-brand">{item.title}</h3>
              {item.excerpt && <p className="line-clamp-3 flex-1 text-sm text-muted-foreground">{item.excerpt}</p>}
              <span className="mt-auto inline-flex items-center text-sm font-semibold text-brand">Les analysen <ArrowRight aria-hidden className="ml-1 h-4 w-4" /></span>
            </Link>
          </li>
        ))}
      </ul>
      <SectionLink href={routes.blogg}>Se alle artikler</SectionLink>
    </FrontpageSection>
  );
}
