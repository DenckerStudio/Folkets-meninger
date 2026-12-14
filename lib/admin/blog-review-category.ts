import type { PayloadCategory } from '@/lib/cms/types';

export function resolvePayloadCategorySlug(
  category: PayloadCategory | string | null | undefined,
): string | null {
  if (!category) return null;
  if (typeof category === 'string') return category.trim() || null;
  const slug = category.slug?.trim();
  return slug || null;
}