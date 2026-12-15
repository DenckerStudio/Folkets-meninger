import Link from 'next/link';
import { TrustDocLayout } from '@/components/trust/trust-doc-layout';
import { AI_SUMMARY_LABEL, PLATFORM_AI_PIPELINES } from '@/lib/trust/ai-transparency';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { routes } from '@/lib/routes';

export const metadata = buildPageMetadata({
  title: 'AI og modeller',
  description:
    'Hvordan Folkets Meninger bruker lokale språkmodeller og regelbasert behandling, med redaksjonell gjennomgang av sammendrag.',
  canonicalPath: routes.omAi,
});

export default function OmAiPage() {
  return (
    <TrustDocLayout
      title="AI og modeller"
      description="Transparens om automatiserte sammendrag, søk i dokumenter og valgfri Stemme+-chat."
    >
      <section className="rounded-2xl border border-brand/20 bg-brand/5 p-5 text-sm">
        <p className="font-semibold text-foreground">{AI_SUMMARY_LABEL}</p>
        <p className="mt-2 leading-relaxed">
          Sammendrag på sakssider er generert av en språkmodell som kjører på våre egne servere. De er ikke
          offisielle Stortinget-tekster. I appen merkes de «{AI_SUMMARY_LABEL}» med lenker til
          originaldokumenter på stortinget.no der vi har dem.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-bold text-foreground">Slik brukes automatisert tekstbehandling</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Saksammendrag lages med lokale språkmodeller på egne servere og gjennomgås av redaksjonen før det
          publiseres som blogg eller vises der vi markerer det tydelig. Tekniske modellnavn vises ikke
          offentlig.
        </p>
        <p className="mt-2 text-xs text-muted-foreground">Tabellen kan scrolles sidelengs på smale skjermer.</p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[32rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
                <th className="py-2 pr-3 font-semibold">Funksjon</th>
                <th className="py-2 pr-3 font-semibold">Behandling</th>
                <th className="py-2 pr-3 font-semibold">Hvor</th>
              </tr>
            </thead>
            <tbody>
              {PLATFORM_AI_PIPELINES.map((row) => (
                <tr key={row.feature} className="border-b border-border align-top">
                  <td className="py-3 pr-3 font-medium text-foreground">{row.feature}</td>
                  <td className="py-3 pr-3">{row.model}</td>
                  <td className="py-3 pr-3">{row.where}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="text-xl font-bold text-foreground">Kilder</h2>
        <p className="mt-2 text-sm leading-relaxed">
          Sammendrag og søk bygger på saksdokumenter fra{' '}
          <a
            href="https://data.stortinget.no"
            className="font-medium text-brand underline-offset-2 hover:underline"
            rel="noopener noreferrer"
            target="_blank"
          >
            data.stortinget.no
          </a>
          . Vi henter ikke innhold fra lukkede kilder uten at det ligger i Stortingets åpne data eller
          dokumentlenker.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-bold text-foreground">Personvern</h2>
        <p className="mt-2 text-sm">
          <Link href={routes.personvern} className="font-medium text-brand underline-offset-2 hover:underline">
            Personvern og infrastruktur
          </Link>{' '}
          beskriver hosting, database og underleverandører.
        </p>
      </section>
    </TrustDocLayout>
  );
}
