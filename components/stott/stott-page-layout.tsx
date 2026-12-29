import { LandingSectionContainer } from '@/components/landing-section-container';

type StottPageLayoutProps = {
  children: React.ReactNode;
};

export function StottPageLayout({ children }: StottPageLayoutProps) {
  return (
    <div className="pb-16">
      <LandingSectionContainer>
        <div className="mx-auto w-full max-w-md pt-8 sm:max-w-lg sm:pt-12">
          <header className="mb-8 text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand">Støtte</p>
            <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
              Støtt Folkets Meninger
            </h1>
            <p className="mt-4 text-base leading-relaxed text-muted-foreground sm:text-lg">
              Frivillig bidrag til driften via Stripe. Du får verken abonnement, ekstra stemme eller
              betalte funksjoner — og du kan betale med eller uten innlogging.
            </p>
          </header>
          {children}
        </div>
      </LandingSectionContainer>
    </div>
  );
}