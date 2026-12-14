import { InnspillForm } from '@/components/innspill-form';
import { LandingSectionContainer } from '@/components/landing-section-container';
import { PublicContactEmail } from '@/lib/legal/public-contact';
import { INNSPILL_PAGE_INTRO, INNSPILL_PAGE_POINTS } from '@/lib/innspill/public-page-copy';
import { buildPageMetadata } from '@/lib/seo/metadata';

export const metadata = buildPageMetadata({
  title: 'Gi innspill',
  description: 'Send idéer, feilmeldinger og tilbakemeldinger til Folkets Meninger.',
  canonicalPath: '/innspill',
});

type InnspillPageProps = {
  searchParams: Promise<{ kategori?: string; side?: string }>;
};

export default async function InnspillPage({ searchParams }: InnspillPageProps) {
  const params = await searchParams;

  return (
    <div className="border-b border-[#00205b]/10 bg-[#f7f8fb]/80 pb-12 pt-6">
      <LandingSectionContainer>
        <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:items-start lg:gap-16">
          <div className="space-y-8">
            <div className="space-y-4">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-accent">Kontakt</p>
              <h1 className="text-balance text-3xl font-extrabold tracking-tight text-[#001433] sm:text-4xl">
                Gi innspill
              </h1>
              <p className="max-w-xl text-lg leading-relaxed text-[#001433]/70">
                Idé, feil eller spørsmål — vi leser meldingen og følger opp når det trengs.
              </p>
            </div>
            <div className="space-y-4 text-sm leading-relaxed text-[#001433]/75 sm:text-base">
              <p>{INNSPILL_PAGE_INTRO}</p>
              <p className="font-medium text-[#001433]">Typiske henvendelser:</p>
              <ul className="list-disc space-y-2 pl-5">
                {INNSPILL_PAGE_POINTS.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-2xl border border-[#00205b]/10 bg-white/70 p-5 text-sm leading-relaxed text-[#001433]/75">
              <p className="font-semibold text-[#001433]">E-post</p>
              <p className="mt-2">
                Du kan også skrive til{' '}
                <PublicContactEmail className="font-medium text-[#00205b] underline-offset-2 hover:text-[#ba0c2f] hover:underline" />
                .
              </p>
            </div>
          </div>

          <InnspillForm
            embedded
            initialCategory={params.kategori}
            initialPagePath={params.side}
          />
        </div>
      </LandingSectionContainer>
    </div>
  );
}