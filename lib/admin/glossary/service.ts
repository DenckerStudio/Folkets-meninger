import type { GlossaryAdminListQuery, GlossaryTermCreateInput, GlossaryTermUpdateInput } from '@/lib/glossary/schemas';
import type { PoliticalGlossaryTermRow } from '@/lib/glossary/types';
import { escapePostgrestIlikePattern } from '@/lib/party-promises/list-params';
import { getServiceSupabase } from '@/lib/supabase';

export async function listGlossaryTermsForAdmin(
  query: GlossaryAdminListQuery,
): Promise<PoliticalGlossaryTermRow[]> {
  const service = getServiceSupabase();
  let request = service.from('political_glossary_terms').select('*').order('term', { ascending: true });

  if (query.category && query.category !== 'all') {
    request = request.eq('category', query.category);
  }

  if (query.active === 'true') {
    request = request.eq('is_active', true);
  } else if (query.active === 'false') {
    request = request.eq('is_active', false);
  }

  const q = query.q?.trim();
  if (q) {
    const pattern = `%${escapePostgrestIlikePattern(q)}%`;
    const quoted = `"${pattern.replace(/"/g, '""')}"`;
    request = request.or(
      `term.ilike.${quoted},slug.ilike.${quoted},short_definition.ilike.${quoted}`,
    );
  }

  const { data, error } = await request;
  if (error) throw error;
  return (data ?? []) as PoliticalGlossaryTermRow[];
}

export async function createGlossaryTerm(
  input: GlossaryTermCreateInput,
): Promise<PoliticalGlossaryTermRow> {
  const service = getServiceSupabase();
  const { data, error } = await service
    .from('political_glossary_terms')
    .insert({
      slug: input.slug,
      term: input.term,
      aliases: input.aliases,
      short_definition: input.short_definition,
      category: input.category,
      is_active: input.is_active,
    })
    .select('*')
    .single();
  if (error) throw error;
  return data as PoliticalGlossaryTermRow;
}

export async function updateGlossaryTerm(
  id: string,
  input: GlossaryTermUpdateInput,
): Promise<PoliticalGlossaryTermRow> {
  const service = getServiceSupabase();
  const patch: Record<string, unknown> = {};
  if (input.term !== undefined) patch.term = input.term;
  if (input.slug !== undefined) patch.slug = input.slug;
  if (input.aliases !== undefined) patch.aliases = input.aliases;
  if (input.short_definition !== undefined) patch.short_definition = input.short_definition;
  if (input.category !== undefined) patch.category = input.category;
  if (input.is_active !== undefined) patch.is_active = input.is_active;

  const { data, error } = await service
    .from('political_glossary_terms')
    .update(patch)
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw error;
  return data as PoliticalGlossaryTermRow;
}

export async function deleteGlossaryTerm(id: string): Promise<void> {
  const service = getServiceSupabase();
  const { error } = await service.from('political_glossary_terms').delete().eq('id', id);
  if (error) throw error;
}