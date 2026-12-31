import type { PolitikerOversikt } from '@/lib/stortinget';
import type { PolitikerSakItem } from '@/lib/politiker-profile-data';
import { getPolitikerStemmerBundle } from '@/lib/politiker-profile-stemmer';
import { PolitikerStemmerView } from '@/components/politikere/politiker-stemmer-view';
import { loadPolitikerOrdVsHandlingRows } from '@/lib/politiker-profile-ord-vs-handling';
import { getServerSupabase } from '@/lib/supabase-server';

type PolitikerStemmerServerPanelProps = {
  rep: PolitikerOversikt;
  saker: PolitikerSakItem[];
};

export async function PolitikerStemmerServerPanel({ rep, saker }: PolitikerStemmerServerPanelProps) {
  const supabase = await getServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const bundle = await getPolitikerStemmerBundle(rep, saker, {
    pollClient: supabase,
    viewerUserId: user?.id ?? null,
  });
  const ordVsHandling =
    bundle.status === 'ok' && bundle.rows.length > 0
      ? await loadPolitikerOrdVsHandlingRows(String(rep.id), bundle.rows, { supabase })
      : [];
  const repName = [rep.fornavn, rep.etternavn].filter(Boolean).join(' ').trim();
  return (
    <PolitikerStemmerView
      repId={String(rep.id)}
      repName={repName}
      bundle={bundle}
      ordVsHandling={ordVsHandling}
    />
  );
}