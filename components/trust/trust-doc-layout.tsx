import { LandingSectionContainer } from '@/components/landing-section-container';
import { TrustDocNav } from '@/components/trust/trust-doc-nav';
import { isStemmePlusProductPaused } from '@/lib/product/flags';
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
    <div className="border-b border-border bg-gradient-to-b from-muted/50 to-background pb-8 pt-6 dark:from-muted/30">
      <LandingSectionContainer>
        <div className="mx-auto max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand">{eyebrow}</p>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">{title}</h1>
          <p className="mt-4 text-lg leading-relaxed text-muted-foreground">{description}</p>
          <div className="mt-8">
            <TrustDocNav ariaLabel={relatedNavAriaLabel} hideStemmePlusLink={hideStemmePlusLink} />
          </div>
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
          <div className="space-y-8 text-muted-foreground">{children}</div>
        </div>
      </LandingSectionContainer>
    </div>
  );
}