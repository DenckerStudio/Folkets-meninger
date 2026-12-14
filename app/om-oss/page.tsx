import Link from 'next/link';
import { TrustDocLayout } from '@/components/trust/trust-doc-layout';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { routes } from '@/lib/routes';
import {
  formatStemmePlusMonthlyPrice,
  STEMME_PLUS_NON_INFLUENCE_NOTE,
} from '@/lib/stemme-plus/public-page';

export const metadata = buildPageMetadata({
  title: 'Om oss',
  description:
    'Hvem som står bak Folkets Meninger, hvordan tjenesten finansieres, og hvordan du melder feil i saker eller sammendrag.',
  canonicalPath: routes.omOss,
});

export default function OmOssPage() {
  const stemmePlusPrice = formatStemmePlusMonthlyPrice();

  return (
    <TrustDocLayout
      eyebrow="Om oss"
      title="Om Folkets Meninger"
      description="Folkets Meninger er en uavhengig tjeneste for å følge Stortinget, si sin mening og sammenligne med faktiske voteringer. Her er hvem som står bak, hvordan vi finansieres og hvordan vi retter feil."
      relatedNavAriaLabel="Om oss – relaterte sider"
    >
      <section className="space-y-3 text-sm leading-relaxed text-foreground">
        <h2 className="text-xl font-bold text-foreground">Hvem står bak</h2>
        <p>
          Folkets Meninger drives og utvikles av Mathias Dencker, som er ansvarlig for tjenesten.
          Vi er ikke en offentlig myndighet og presenterer ikke meningsmålinger på vegne av hele
          Norge.
        </p>
      </section>

      <section className="space-y-3 text-sm leading-relaxed text-foreground">
        <h2 className="text-xl font-bold text-foreground">Uavhengighet</h2>
        <p>
          Tjenesten er ikke knyttet til noe politisk parti, Regjeringen eller Stortinget som
          institusjon. Vi samarbeider heller ikke med interesseorganisasjoner som styrer innholdet
          vårt. Saksdata og dokumenter hentes fra Stortingets åpne kilder og vises slik du kan lese
          og vurdere dem selv.
        </p>
        <p>
          AI-genererte sammendrag og hjelpetekster er tydelig merket i appen. De er ment som støtte
          til lesing, ikke som offisiell forklaring fra Stortinget.
        </p>
      </section>

      <section className="space-y-3 text-sm leading-relaxed text-foreground">
        <h2 className="text-xl font-bold text-foreground">Finansiering</h2>
        <p>
          Tjenesten drives privat av den ansvarlige. Kjernefunksjonene — blant annet å lese saker,
          stemme i avstemninger når du er innlogget, og se offentlig statistikk — er gratis å bruke.
        </p>
        <p>
          Vi tilbyr et valgfritt betalt abonnement, Stemme+ ({stemmePlusPrice}), for de som vil
          støtte videre utvikling og få ekstra fordeler som støttemerke og rikere varsler.{' '}
          {STEMME_PLUS_NON_INFLUENCE_NOTE}
        </p>
      </section>

      <section className="space-y-3 text-sm leading-relaxed text-foreground">
        <h2 className="text-xl font-bold text-foreground">Korrigeringspolicy</h2>
        <p>
          Feil i saksinformasjon, sammendrag, tall eller annen synlig tekst kan skje når data
          hentes automatisk eller genereres med hjelp av modeller. Vi tar slike meldinger på alvor.
        </p>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            Bruk kontaktskjemaet på{' '}
            <Link className="font-medium text-brand underline" href={routes.innspill}>
              Gi innspill
            </Link>
            . Velg kategorien «Feil» når noe er faktisk galt, eller «Skjevhet» når et sammendrag eller
            en konsekvens-tekst virker vinklet.
          </li>
          <li>
            Oppgi gjerne hvilken side eller sak det gjelder, og hva som bør rettes. Vi leser
            innspillene og retter innholdet eller datakilden når feilen er bekreftet.
          </li>
          <li>
            Alvorlige feil i personvern eller behandling av opplysninger kan også meldes via samme
            skjema med kategorien «Personvern».
          </li>
        </ul>
        <p>
          Vi kan ikke garantere svar på alle henvendelser, men feil som påvirker tillit eller
          sikkerhet prioriteres.
        </p>
      </section>

      <section className="space-y-3 text-sm leading-relaxed text-foreground">
        <h2 className="text-xl font-bold text-foreground">Kontakt</h2>
        <p>
          Vi har ikke publisert e-postadresse. Ta kontakt via{' '}
          <Link className="font-medium text-brand underline" href={routes.innspill}>
            kontaktskjemaet på Gi innspill
          </Link>
          .
        </p>
        <p className="text-muted-foreground">
          For personvern og behandling av opplysninger, se også{' '}
          <Link className="font-medium text-brand underline" href={routes.personvern}>
            personvernerklæringen
          </Link>
          .
        </p>
      </section>
    </TrustDocLayout>
  );
}