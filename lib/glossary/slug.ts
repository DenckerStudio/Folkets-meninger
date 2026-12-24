import { GLOSSARY_SLUG_MAX_LENGTH } from '@/lib/glossary/constants';

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function normalizeGlossarySlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/æ/g, 'ae')
    .replace(/ø/g, 'o')
    .replace(/å/g, 'a')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-')
    .slice(0, GLOSSARY_SLUG_MAX_LENGTH);
}

export function isValidGlossarySlug(slug: string): boolean {
  return (
    slug.length >= 2 &&
    slug.length <= GLOSSARY_SLUG_MAX_LENGTH &&
    SLUG_PATTERN.test(slug)
  );
}

export function glossarySlugFromTerm(term: string): string {
  return normalizeGlossarySlug(term);
}