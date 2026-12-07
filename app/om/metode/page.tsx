import Link from 'next/link';
import { TrustDocLayout } from '@/components/trust/trust-doc-layout';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { routes } from '@/lib/routes';
import {
  METHODOLOGY_AI_SUMMARY_LABEL,
  METHODOLOGY_DISTRIBUTION_AWAITING_MESSAGE,
  METHODOLOGY_FYLKE_HIDDEN_UNTIL_VOTE,
  METHODOLOGY_FYLKE_MIN_VOTES,
  METHODOLOGY_MIN_AGGREGATE_N,
  METHODOLOGY_POLL_ANONYMITY_SNIPPET,
} from '@/lib/trust/methodology-content';

export const metadata = buildPageMetadata({
  title: 'Metode for avstemninger',
  description:
    'Hvordan avstemninger velges og publiseres på Folkets Meninger, og hvordan anonyme stemmer telles og vises.',
  canonicalPath: routes.omMetode,
});

const SECTION_LINKS = [
  { id: 'terskel', label: 'Fem-stemmers terskel' },
  { id: 'anonymitet', label: 'Anonymitet' },
  { id: 'sensitive', label: 'Sensitive temaer' },
  { id: 'ai', label: 'AI-merking' },
  { id: 'representativitet', label: 'Representativitet' },
  { id: 'valg', label: 'Valg og publisering' },
] as const;

export default function OmMetodePage() {
  return (
    <TrustDocLayout
      title="Slik velges avstemninger og slik regnes tallene"
      description="Kort forklaring av terskler, anonymitet og hva tallene betyr — uten at det er en meningsmåling for hele Norge."
      relatedNavAriaLabel="Metode – relaterte tillitssider"
    >
      <aside
        aria-label="Metode – innhold på siden"
        className="rounded-2xl border border-border bg-muted/30 p-4 text-sm"
      >
        <p className="font-semibold text-foreground">På denne siden</p>
        <nav aria-label="Metode – hopp til avsnitt" className="mt-3">
          <ul className="space-y-2">
            {SECTION_LINKS.map((item) => (
              <li key={item.id}>
                <a
                  href={`#${item.id}`}
                  className="font-medium text-brand underline-offset-2 hover:underline"
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </aside>

      <section id="terskel" className="scroll-mt-24">
        <h2 className="text-xl font-bold text-foreground">Fem-stemmers terskel</h2>
        <p className="mt-2 text-sm leading-relaxed">
          Offentlige prosenter og fordeling mellom Nei, Blank og Ja vises først når minst{' '}
          {METHODOLOGY_MIN_AGGREGATE_N} anonyme stemmer er registrert på avstemningen. Under den
          grensen kan du likevel se at det finnes stemmer (for eksempel «3 stemmer»), men ikke
          hvordan de fordeler seg.
        </p>
        <p className="mt-3 text-sm leading-relaxed">
          Mens en avstemning er åpen, vises fordelingen bare til deg som har stemt — eller til alle
          når avstemningen er avsluttet. I begge tilfeller gjelder minimum terskel: uten minst{' '}
          {METHODOLOGY_MIN_AGGREGATE_N} stemmer vises meldingen «{METHODOLOGY_DISTRIBUTION_AWAITING_MESSAGE}»
        </p>
        <p className="mt-3 text-sm leading-relaxed">
          Per fylke bruker vi samme anonymitetsgulv ({METHODOLOGY_FYLKE_MIN_VOTES} stemmer per fylke
          før Ja/Nei/Blank vises der). Når avstemningen er åpen og du ikke har stemt, er fylkeslisten
          skjult («{METHODOLOGY_FYLKE_HIDDEN_UNTIL_VOTE}»). Serveren returnerer ikke små grupper som
          kan identifisere enkeltpersoner.
        </p>
      </section>

      <section id="anonymitet" className="scroll-mt-24">
        <h2 className="text-xl font-bold text-foreground">Anonymitet</h2>
        <p className="mt-2 text-sm leading-relaxed">
          {METHODOLOGY_POLL_ANONYMITY_SNIPPET} Stemmen din er knyttet til brukerkontoen din i
          databasen slik at du kan se egen historikk og endre stemme der reglene tillater det.
        </p>
        <p className="mt-3 text-sm leading-relaxed">
          Andre brukere ser aldri hvem som stemte hva. Offentlig vises bare summeringer uten navn
          og uten kobling til enkeltprofiler.{' '}
          <Link href={routes.personvern} className="font-medium text-brand underline-offset-2 hover:underline">
            Personvernerklæringen
          </Link>{' '}
          beskriver lagring, formål og dine rettigheter.
        </p>
      </section>

      <section id="sensitive" className="scroll-mt-24">
        <h2 className="text-xl font-bold text-foreground">Sensitive temaer</h2>
        <p className="mt-2 text-sm leading-relaxed">
          I det interne arbeidet med signaler og research (aksjonsfangst) kan tema klassifiseres med
          en sensitiv kategori for vurdering i admin — for eksempel når innholdet krever ekstra
          redaksjonelt skjønn før noe publiseres.
        </p>
        <p className="mt-3 text-sm leading-relaxed">
          På den offentlige siden listes avstemninger med spor «Stortinget» som er åpne eller
          avsluttet. Kladder og arkiverte avstemninger er ikke synlige i den offentlige listen.
          Sensitiv merking brukes i arbeidsflyten; den endrer ikke at anonyme tall fortsatt må
          passere fem-stemmers terskelen før fordeling vises.
        </p>
      </section>

      <section id="ai" className="scroll-mt-24">
        <h2 className="text-xl font-bold text-foreground">AI-merking</h2>
        <p className="mt-2 text-sm leading-relaxed">
          Noen tekster på sakssider er generert av språkmodell og merkes «{METHODOLOGY_AI_SUMMARY_LABEL}»
          med lenke til kildedokumenter. Avstemningsspørsmål og stemmeresultater er ikke merket som
          AI-generert; de bygger på redaksjonelle spørsmål og brukernes stemmer.
        </p>
        <p className="mt-3 text-sm">
          <Link href={routes.omAi} className="font-medium text-brand underline-offset-2 hover:underline">
            AI og modeller
          </Link>{' '}
          forklarer hvilke funksjoner som bruker modeller og hvor de kjører.
        </p>
      </section>

      <section id="representativitet" className="scroll-mt-24">
        <h2 className="text-xl font-bold text-foreground">Representativitet</h2>
        <p className="mt-2 text-sm leading-relaxed">
          Tallene viser hva brukere av Folkets Meninger har stemt — ikke et representativt utvalg av
          hele befolkningen. Plattformen er ikke en offisiell meningsmåling og erstatter ikke
          Stortingets voteringer eller profesjonelle galluper.
        </p>
        <p className="mt-3 text-sm leading-relaxed">
          Der vi viser aggregater, oppgir vi dette som «blant brukerne» og viser gjerne antall stemmer,
          slik at du kan vurdere tyngden selv.
        </p>
      </section>

      <section id="valg" className="scroll-mt-24">
        <h2 className="text-xl font-bold text-foreground">Hvordan avstemninger velges og opprettes</h2>
        <p className="mt-2 text-sm leading-relaxed">
          Offentlige avstemninger du finner under Avstemninger er knyttet til Stortinget-saker
          (spor «Stortinget»). De opprettes og oppdateres av administratorer — for eksempel fra
          sakssiden i admin med tittel, nøytralt sammendrag og eventuell frist.
        </p>
        <p className="mt-3 text-sm leading-relaxed">
          Nye avstemninger starter som kladd til de publiseres (åpnes) via admin. Systemgenererte
          kladder fra tidligere Reels-flyt er avviklet i den offentlige appen; det som gjelder nå er
          manuelt godkjente Stortinget-avstemninger.
        </p>
        <p className="mt-3 text-sm leading-relaxed">
          Avstemninger som er åpne eller nylig avsluttet kan du stemme i når du er innlogget. Valgene
          er Nei, Blank og Ja — i den rekkefølgen de vises i grensesnittet.
        </p>
      </section>
    </TrustDocLayout>
  );
}