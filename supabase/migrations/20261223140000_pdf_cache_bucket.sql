-- Private Supabase Storage bucket for cached public PDFs (sak/blogs). fm-web uploads via service_role only.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'pdf-cache',
  'pdf-cache',
  false,
  10485760,
  ARRAY['application/pdf']::text[]
)
ON CONFLICT (id) DO NOTHING;

-- No storage.objects policies for anon/authenticated: PDF cache is read/written only via service_role API routes.