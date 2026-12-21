import type { SporsmalType } from '@/lib/stortinget';
import type { StortingetSporsmal } from '@/lib/stortinget-sporsmal';
import { mapStortingetSporsmalDbRow } from '@/lib/stortinget-sporsmal/db-map';
import {
  sporsmalTypeFromDb,
  sporsmalTypeToDb,
  type StortingetSporsmalDbRow,
} from '@/lib/stortinget-sporsmal/db-types';
import { getAnonSupabase } from '@/lib/supabase';

function sporsmalDbConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim(),
  );
}

export async function isStortingetSporsmalDbPopulated(): Promise<boolean> {
  if (!sporsmalDbConfigured()) return false;

  const supabase = getAnonSupabase();
  const { count, error } = await supabase
    .from('stortinget_sporsmal')
    .select('id', { count: 'exact', head: true });

  if (error) {
    console.warn('stortinget_sporsmal count failed, falling back to live API', error.message);
    return false;
  }
  return (count ?? 0) > 0;
}

function mapRows(data: unknown[] | null): StortingetSporsmal[] {
  return ((data ?? []) as StortingetSporsmalDbRow[]).map(mapStortingetSporsmalDbRow);
}

export async function loadSporsmalListeFromDb(args: {
  type: SporsmalType;
  sesjonId: string;
  status?: string;
}): Promise<StortingetSporsmal[] | null> {
  if (!sporsmalDbConfigured()) return null;

  const supabase = getAnonSupabase();
  let query = supabase
    .from('stortinget_sporsmal')
    .select(
      'id, legacy_id, sesjon_id, sporsmal_type, status, title, question_text, begrunnelse, answer_text, followups, referat_id, sporsmal_fra_id, sporsmal_fra_navn, sporsmal_fra_parti, sporsmal_til_id, sporsmal_til_navn, besvart_av_id, besvart_av_navn, besvart_av_tittel, datert_dato, besvart_dato, emner, related_issue_ids, synced_at, updated_at',
    )
    .eq('sesjon_id', args.sesjonId)
    .eq('sporsmal_type', sporsmalTypeToDb(args.type))
    .order('datert_dato', { ascending: false, nullsFirst: false });

  if (args.status?.trim()) {
    query = query.eq('status', args.status.trim());
  }

  const { data, error } = await query.limit(2000);

  if (error) {
    console.warn('stortinget_sporsmal list read failed, falling back to live API', error.message);
    return null;
  }

  const rows = data ?? [];
  if (rows.length === 0) return null;

  return mapRows(rows);
}

export async function findSporsmalByIdFromDb(
  id: string,
): Promise<{ item: StortingetSporsmal; type: SporsmalType } | null> {
  if (!sporsmalDbConfigured()) return null;

  const numericId = Number(id);
  if (!Number.isFinite(numericId)) return null;

  const supabase = getAnonSupabase();
  const { data, error } = await supabase
    .from('stortinget_sporsmal')
    .select(
      'id, legacy_id, sesjon_id, sporsmal_type, status, title, question_text, begrunnelse, answer_text, followups, referat_id, sporsmal_fra_id, sporsmal_fra_navn, sporsmal_fra_parti, sporsmal_til_id, sporsmal_til_navn, besvart_av_id, besvart_av_navn, besvart_av_tittel, datert_dato, besvart_dato, emner, related_issue_ids, synced_at, updated_at',
    )
    .eq('id', numericId)
    .maybeSingle();

  if (error || !data) return null;

  const row = data as StortingetSporsmalDbRow;
  const item = mapStortingetSporsmalDbRow(row);
  return { item, type: sporsmalTypeFromDb(row.sporsmal_type) };
}

export async function loadSporsmalForSesjonFromDb(sesjonId: string): Promise<StortingetSporsmal[] | null> {
  if (!sporsmalDbConfigured()) return null;

  const supabase = getAnonSupabase();
  const { data, error } = await supabase
    .from('stortinget_sporsmal')
    .select(
      'id, legacy_id, sesjon_id, sporsmal_type, status, title, question_text, begrunnelse, answer_text, followups, referat_id, sporsmal_fra_id, sporsmal_fra_navn, sporsmal_fra_parti, sporsmal_til_id, sporsmal_til_navn, besvart_av_id, besvart_av_navn, besvart_av_tittel, datert_dato, besvart_dato, emner, related_issue_ids, synced_at, updated_at',
    )
    .eq('sesjon_id', sesjonId)
    .order('datert_dato', { ascending: false, nullsFirst: false })
    .limit(5000);

  if (error) {
    console.warn('stortinget_sporsmal session read failed', error.message);
    return null;
  }

  const rows = data ?? [];
  if (rows.length === 0) return null;

  return mapRows(rows);
}