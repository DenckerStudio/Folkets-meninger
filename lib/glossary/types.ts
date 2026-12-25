import type { GlossaryCategory } from '@/lib/glossary/constants';

export type PoliticalGlossaryTermRow = {
  id: string;
  slug: string;
  term: string;
  aliases: string[];
  short_definition: string;
  category: GlossaryCategory;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type PublicPoliticalGlossaryTerm = {
  slug: string;
  term: string;
  aliases: string[];
  short_definition: string;
  category: GlossaryCategory;
  read_more_url?: string | null;
};