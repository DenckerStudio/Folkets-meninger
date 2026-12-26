-- Tillat datastyrte Om-forslag med source = trafikk (Steg 2).

BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.about_blog_suggestions
  DROP CONSTRAINT IF EXISTS about_blog_suggestions_source_check;

ALTER TABLE public.about_blog_suggestions
  ADD CONSTRAINT about_blog_suggestions_source_check CHECK (
    source IN ('dekning', 'endringslogg', 'veikart', 'research', 'nett', 'staende', 'trafikk')
  );

COMMIT;

NOTIFY pgrst, 'reload schema';