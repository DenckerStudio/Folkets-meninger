-- Sentral norsk politisk begrepsliste (tooltip-grunnlag, Fase 5 Del 1).
BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TABLE IF NOT EXISTS public.political_glossary_terms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  term text NOT NULL,
  aliases text[] NOT NULL DEFAULT '{}'::text[],
  short_definition text NOT NULL,
  category text NOT NULL DEFAULT 'stortinget',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT political_glossary_terms_slug_check CHECK (
    char_length(slug) >= 2 AND char_length(slug) <= 120 AND slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'
  ),
  CONSTRAINT political_glossary_terms_term_check CHECK (
    char_length(trim(term)) >= 2 AND char_length(term) <= 120
  ),
  CONSTRAINT political_glossary_terms_short_definition_check CHECK (
    char_length(trim(short_definition)) >= 10 AND char_length(short_definition) <= 280
  ),
  CONSTRAINT political_glossary_terms_category_check CHECK (
    category IN ('stortinget', 'lovgivning', 'budsjett', 'valg', 'forvaltning')
  )
);

CREATE INDEX IF NOT EXISTS political_glossary_terms_category_active_idx
  ON public.political_glossary_terms (category, is_active, term);

DROP TRIGGER IF EXISTS political_glossary_terms_updated_at ON public.political_glossary_terms;
CREATE TRIGGER political_glossary_terms_updated_at
  BEFORE UPDATE ON public.political_glossary_terms
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.political_glossary_terms ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS political_glossary_terms_select_active ON public.political_glossary_terms;
CREATE POLICY political_glossary_terms_select_active ON public.political_glossary_terms
  FOR SELECT TO anon, authenticated
  USING (is_active = true);

REVOKE ALL ON TABLE public.political_glossary_terms FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.political_glossary_terms TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.political_glossary_terms TO service_role;

INSERT INTO public.political_glossary_terms (slug, term, aliases, short_definition, category)
VALUES
  (
    'kortvedtak',
    'Kortvedtak',
    ARRAY['kortvedtaket', 'kortvedtakene'],
    'Kort, lettlest oppsummering av selve vedtaket Stortinget fattet i en sak – ofte selve vedtaksteksten uten lang begrunnelse. Gjør det enklere å se hva som ble besluttet.',
    'stortinget'
  ),
  (
    'innstilling',
    'Innstilling',
    ARRAY['innstillingen', 'innstillingene', 'innstilt'],
    'Forslag fra stortingskomité om hvordan Stortinget bør stemme i en sak. Plenum behandler innstillingen og avgjør om den vedtas eller endres.',
    'stortinget'
  ),
  (
    'representantforslag',
    'Representantforslag',
    ARRAY['representantforslaget', 'representantforslagene'],
    'Forslag fra én eller flere stortingsrepresentanter, ofte om ny lov eller endring. Forslaget går til komitébehandling før eventuelt plenumvedtak.',
    'lovgivning'
  ),
  (
    'proposisjon',
    'Proposisjon',
    ARRAY['proposisjonen', 'proposisjonene'],
    'Et formelt forslag fra regjeringen til Stortinget om en ny lov, lovendring eller stortingsvedtak (f.eks. Prop. L eller Prop. S).',
    'lovgivning'
  ),
  (
    'stortingsmelding',
    'Stortingsmelding',
    ARRAY['stortingsmeldingen', 'stortingsmeldingene'],
    'Melding fra regjeringen til Stortinget om policy, status eller planer. Kan danne grunnlag for debatt og videre saksbehandling.',
    'stortinget'
  ),
  (
    'horing',
    'Høring',
    ARRAY['høringen', 'høringene', 'horinger'],
    'Offentlig innspillsfase før lov eller større vedtak. Myndigheter, organisasjoner og enkeltpersoner kan sende skriftlige uttalelser.',
    'lovgivning'
  ),
  (
    'votering',
    'Votering',
    ARRAY['voteringen', 'voteringene', 'stemming'],
    'Avstemning i stortingsmøte der representantene sier ja, nei eller avstår. Resultatet avgjør om forslag vedtas.',
    'stortinget'
  ),
  (
    'komite',
    'Komité',
    ARRAY['komiteen', 'komiteene', 'komiteer'],
    'Gruppe stortingsrepresentanter som forbereder saker innen et fagområde. Komiteen hører parter og lager innstilling til plenum.',
    'stortinget'
  ),
  (
    'interpellasjon',
    'Interpellasjon',
    ARRAY['interpellasjonen', 'interpellasjonene'],
    'Muntlig spørsmål fra representant til regjeringen i plenum, etterfulgt av debatt. Brukes til å utdype og kreve svar på politikk.',
    'stortinget'
  ),
  (
    'sporretime',
    'Spørretime',
    ARRAY['spørretimen', 'spørretimer'],
    'Fast, ukentlig møte i Stortinget der representanter stiller korte spørsmål til statsminister og statsråder.',
    'stortinget'
  ),
  (
    'anmodningsvedtak',
    'Anmodningsvedtak',
    ARRAY['anmodningsvedtaket', 'anmodningsvedtakene'],
    'Vedtak som ber regjeringen om å gjøre noe, uten å være lov. Stortinget kan be om tiltak, rapporter eller endret praksis.',
    'stortinget'
  ),
  (
    'lovvedtak',
    'Lovvedtak',
    ARRAY['lovvedtaket', 'lovvedtakene'],
    'Vedtak som endrer eller opphever lov. Etter stortingets vedtak må loven sanksjoneres og kunngjøres før den trer i kraft.',
    'lovgivning'
  ),
  (
    'flertallsvedtak',
    'Flertallsvedtak',
    ARRAY['flertallsvedtaket', 'flertallsvedtakene'],
    'Vedtak der mer enn halvparten av de avgitte stemmene er for. Hvilket flertall som kreves, kan variere med sakstype.',
    'stortinget'
  ),
  (
    'mindretallsforslag',
    'Mindretallsforslag',
    ARRAY['mindretallsforslaget', 'mindretallsforslagene'],
    'Forslag fra komitémedlem som ikke slutter seg til flertallets innstilling. Stortinget kan stemme over mindretallets tekst før hovedforslaget.',
    'stortinget'
  ),
  (
    'sanksjon',
    'Sanksjon',
    ARRAY['sanksjonen', 'sanksjoner', 'sanksjonert'],
    'Formell godkjenning av et stortingsvedtak fra Kongen i statsråd. Lovvedtak og enkelte andre vedtak må sanksjoneres for å bli bindende.',
    'forvaltning'
  ),
  (
    'grunnlovsforslag',
    'Grunnlovsforslag',
    ARRAY['grunnlovsforslaget', 'grunnlovsforslagene'],
    'Forslag om endring i Grunnloven. Krever et særlig flertall i Stortinget og ofte to behandlinger med valg mellom dem.',
    'lovgivning'
  ),
  (
    'mistillitsforslag',
    'Mistillitsforslag',
    ARRAY['mistillitsforslaget', 'mistillitsforslagene'],
    'Forslag i Stortinget om at regjeringen eller en enkelt statsråd ikke lenger har Stortingets tillit. Får forslaget flertall, må regjeringen eller statsråden gå av.',
    'stortinget'
  ),
  (
    'kabinettsporsmal',
    'Kabinettspørsmål',
    ARRAY['kabinettspørsmålet', 'kabinettspørsmålene'],
    'Når regjeringen gjør en votering i Stortinget til et spørsmål om tillit, og varsler at den vil gå av dersom den får flertallet mot seg.',
    'stortinget'
  ),
  (
    'statsbudsjett',
    'Statsbudsjett',
    ARRAY['statsbudsjettet', 'statsbudsjettene'],
    'Årlig forslag fra regjeringen til statens inntekter og utgifter. Stortinget behandler og vedtar budsjettet, ofte med endringer.',
    'budsjett'
  ),
  (
    'revidert-nasjonalbudsjett',
    'Revidert nasjonalbudsjett',
    ARRAY['det reviderte nasjonalbudsjettet', 'revidert budsjett', 'tilleggsproposisjon budsjett'],
    'Oppdatert budsjettforslag i løpet av året når inntekter eller utgifter avviker vesentlig fra statsbudsjettet. Stortinget vedtar justeringer.',
    'budsjett'
  ),
  (
    'plenum',
    'Plenum',
    ARRAY['plenumsmøtet', 'plenumsmøter', 'plenumsalen'],
    'Møte hvor alle stortingsrepresentanter kan delta og stemme. Her debatteres og vedtas innstillinger etter komitébehandling.',
    'stortinget'
  ),
  (
    'presidentskapet',
    'Presidentskapet',
    ARRAY['presidentene', 'stortingspresident'],
    'Stortingets tre valgte presidenter (president og to visepresidenter). Leder møter, sørger for saksgang og representerer Stortinget formelt.',
    'stortinget'
  ),
  (
    'saksordforer',
    'Saksordfører',
    ARRAY['saksordføreren', 'saksordførere'],
    'Representant utpekt av komité eller gruppe til å føre sak i plenum. Ordføreren forklarer innstillingen og begrunner linja.',
    'stortinget'
  ),
  (
    'utsettelsesforslag',
    'Utsettelsesforslag',
    ARRAY['utsettelsesforslaget', 'utsettelsesforslagene'],
    'Forslag om å utsette behandling eller votering av en sak til et senere møte. Krever votering og en enkel flertallsgrense.',
    'stortinget'
  ),
  (
    'tilleggsinnstilling',
    'Tilleggsinnstilling',
    ARRAY['tilleggsinnstillingen', 'tilleggsinnstillinger'],
    'Supplerende innstilling fra komité eller representant i tillegg til hovedinnstillingen. Kan foreslå ekstra vedtakspunkter.',
    'stortinget'
  ),
  (
    'kongelig-resolusjon',
    'Kongelig resolusjon',
    ARRAY['kongelig resolusjonen', 'kongelige resolusjoner', 'kgl. res.'],
    'Vedtak i Kongens navn, særskilt om ansettelse og avskjed av embetsmenn. Skiller seg fra sanksjon av stortingsvedtak.',
    'forvaltning'
  ),
  (
    'voteringsforklaring',
    'Voteringsforklaring',
    ARRAY['voteringsforklaringen', 'voteringsforklaringer'],
    'Kort, innsendt forklaring på hvorfor en representant stemte som de gjorde. Publiseres sammen med voteringstall i stortingsprotokollen.',
    'stortinget'
  ),
  (
    'horingsinnspill',
    'Høringsinnspill',
    ARRAY['høringsinnspill', 'høringsuttalelse', 'høringsuttalelser'],
    'Skriftlig bidrag i en høring fra virksomhet, fagmiljø eller person. Departementet og Stortinget bruker innspill ved videre utforming av forslag.',
    'lovgivning'
  ),
  (
    'dagsorden',
    'Dagsorden',
    ARRAY['dagsordenen', 'dagsordener'],
    'Plan for hva Stortinget skal behandle i et møte, med rekkefølge og tidspunkter. Presidentskapet legger opp sakene etter reglene.',
    'stortinget'
  ),
  (
    'parlamentarisme',
    'Parlamentarisme',
    ARRAY['parlamentarisk', 'parlamentarismen'],
    'Grunnleggende politisk prinsipp i Norge: regjeringen må ha Stortingets tillit for å regjere, og står til ansvar overfor Stortinget.',
    'forvaltning'
  )
ON CONFLICT (slug) DO NOTHING;

COMMIT;