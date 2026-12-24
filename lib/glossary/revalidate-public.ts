import { revalidateTag } from 'next/cache';
import { POLITICAL_GLOSSARY_CACHE_TAG } from '@/lib/glossary/constants';

export function revalidatePoliticalGlossaryCache(): void {
  revalidateTag(POLITICAL_GLOSSARY_CACHE_TAG);
}