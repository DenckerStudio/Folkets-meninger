import Link from 'next/link';
import { LandingSectionContainer } from '@/components/landing-section-container';
import { isStemmePlusProductPaused } from '@/lib/product/flags';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';

type TrustDocLayoutProps = {
  eyebrow?: string;
  title: string;
  description: string;
  children: React.ReactNode;
  className?: string;
  /** Unikt landemerke når siden også har hovednavigasjon i header. */
  relatedNavAriaLabel?: string;
};

function TrustDocHeroBand({
  eyebrow,
  title,
  description,
  relatedNavAriaLabel,
  hideStemmePlusLink,
}: {
  eyebrow: string;
  title: string;
  description: string;
  relatedNavAriaLabel: string;
  hideStemmePlusLink: boolean;
}) {
  return (
    <div className="border-b border-[#00205b]/10 bg-[#f7f8fb]/90 pb-10 pt-6">
      <LandingSectionContainer>
        <div className="mx-auto max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand">{eyebrow}</p>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">{title}</h1>
          <p className="mt-4 text-lg leading-relaxed text-muted-foreground">{description}</p>
          <nav
            aria-label={relatedNavAriaLabel}
            className="mt-6 flex flex-wrap gap-x-4 gap-y-2 text-sm font-medium text-brand"
          >
            {hideStemmePlusLink ? null : (
              <Link href={routes.stemmePlus} className="hover:text-brand/80">Stemme+</Link>
            )}
            <Link href={routes.personvern} className="hover:text-brand/80">Personvern og infrastruktur</Link>
            <Link href={routes.omMetode} className="hover:text-brand/80">Metode for avstemninger</Link>
            <Link href={routes.omAi} className="hover:text-brand/80">AI og modeller</Link>
            <Link href={routes.omOss} className="hover:text-brand/80">Om oss</Link>
            <Link href={routes.faq} className="hover:text-brand/80">Vanlige spørsmål</Link>
            <Link href={routes.innspill} className="hover:text-brand/80">Gi innspill</Link>
          </nav>
        </div>
      </LandingSectionContainer>
    </div>
  );
}

export async function TrustDocLayout({
  eyebrow = 'Tillit og åpenhet',
  title,
  description,
  children,
  className,
  relatedNavAriaLabel = 'Tillit og åpenhet – relaterte sider',
}: TrustDocLayoutProps) {
  const hideStemmePlusLink = isStemmePlusProductPaused();
  return (
    <div className={cn('pb-16', className)}>
      <TrustDocHeroBand
        eyebrow={eyebrow}
        title={title}
        description={description}
        relatedNavAriaLabel={relatedNavAriaLabel}
        hideStemmePlusLink={hideStemmePlusLink}
      />
      <LandingSectionContainer>
        <div className="mx-auto max-w-3xl pt-10">
          <div className="space-y-6 text-muted-foreground">{children}</div>
        </div>
      </LandingSectionContainer>
    </div>
  );
}