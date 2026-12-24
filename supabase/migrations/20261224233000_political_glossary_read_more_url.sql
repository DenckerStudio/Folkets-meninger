-- Valgfri «Les mer»-lenke på offentlige begrepsforklaringer (Fase 5 Del 2).
BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.political_glossary_terms
  ADD COLUMN IF NOT EXISTS read_more_url text;

ALTER TABLE public.political_glossary_terms
  DROP CONSTRAINT IF EXISTS political_glossary_terms_read_more_url_check;

ALTER TABLE public.political_glossary_terms
  ADD CONSTRAINT political_glossary_terms_read_more_url_check CHECK (
    read_more_url IS NULL
    OR (
      char_length(trim(read_more_url)) >= 8
      AND char_length(read_more_url) <= 500
      AND read_more_url ~ '^https://'
    )
  );

COMMIT;