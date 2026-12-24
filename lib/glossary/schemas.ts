import { z } from 'zod';
import { aliasesFromCommaSeparated, normalizeGlossaryAliases } from '@/lib/glossary/aliases';
import {
  GLOSSARY_CATEGORIES,
  GLOSSARY_SHORT_DEFINITION_MAX_LENGTH,
  GLOSSARY_SHORT_DEFINITION_MIN_LENGTH,
  GLOSSARY_TERM_MAX_LENGTH,
} from '@/lib/glossary/constants';
import { glossarySlugFromTerm, isValidGlossarySlug, normalizeGlossarySlug } from '@/lib/glossary/slug';

const trimmedTerm = z
  .string()
  .transform((value) => value.trim())
  .refine((value) => value.length >= 2, 'Begrepet må ha minst to tegn')
  .refine(
    (value) => value.length <= GLOSSARY_TERM_MAX_LENGTH,
    `Begrepet kan ha maks ${GLOSSARY_TERM_MAX_LENGTH} tegn`,
  );

const trimmedDefinition = z
  .string()
  .transform((value) => value.trim())
  .refine(
    (value) => value.length >= GLOSSARY_SHORT_DEFINITION_MIN_LENGTH,
    `Forklaringen må ha minst ${GLOSSARY_SHORT_DEFINITION_MIN_LENGTH} tegn`,
  )
  .refine(
    (value) => value.length <= GLOSSARY_SHORT_DEFINITION_MAX_LENGTH,
    `Forklaringen kan ha maks ${GLOSSARY_SHORT_DEFINITION_MAX_LENGTH} tegn`,
  );

const categorySchema = z.enum(GLOSSARY_CATEGORIES);

const aliasesField = z.union([z.array(z.string()), z.string()]).transform((value, ctx) => {
  const parts = Array.isArray(value)
    ? value
    : typeof value === 'string'
      ? value.split(/[,;]+/)
      : [];
  const normalized = normalizeGlossaryAliases(parts);
  if (Array.isArray(value) && value.some((item) => typeof item !== 'string')) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Ugyldige bøyninger' });
    return z.NEVER;
  }
  return normalized;
});

const slugField = z
  .string()
  .optional()
  .transform((value) => (value?.trim() ? normalizeGlossarySlug(value) : undefined))
  .refine((value) => value === undefined || isValidGlossarySlug(value), 'Ugyldig lenke-id (slug)');

export const glossaryTermCreateSchema = z
  .object({
    term: trimmedTerm,
    slug: slugField,
    aliases: aliasesField.optional().default([]),
    short_definition: trimmedDefinition,
    category: categorySchema.default('stortinget'),
    is_active: z.boolean().optional().default(true),
  })
  .strict()
  .transform((value) => ({
    ...value,
    slug: value.slug ?? glossarySlugFromTerm(value.term),
    aliases: value.aliases,
  }))
  .refine((value) => isValidGlossarySlug(value.slug), 'Kunne ikke lage gyldig slug fra begrepet');

export const glossaryTermUpdateSchema = z
  .object({
    term: trimmedTerm.optional(),
    slug: slugField,
    aliases: aliasesField.optional(),
    short_definition: trimmedDefinition.optional(),
    category: categorySchema.optional(),
    is_active: z.boolean().optional(),
  })
  .strict()
  .refine(
    (value) =>
      value.term !== undefined ||
      value.slug !== undefined ||
      value.aliases !== undefined ||
      value.short_definition !== undefined ||
      value.category !== undefined ||
      value.is_active !== undefined,
    { message: 'Ingen felt å oppdatere' },
  );

export const glossaryAdminListQuerySchema = z
  .object({
    q: z.string().max(120).optional(),
    category: z.union([z.enum(GLOSSARY_CATEGORIES), z.literal('all')]).optional(),
    active: z.union([z.literal('true'), z.literal('false'), z.literal('all')]).optional(),
  })
  .strict();

export type GlossaryTermCreateInput = z.infer<typeof glossaryTermCreateSchema>;
export type GlossaryTermUpdateInput = z.infer<typeof glossaryTermUpdateSchema>;
export type GlossaryAdminListQuery = z.infer<typeof glossaryAdminListQuerySchema>;

/** Eksportert for tester — komma-streng til normaliserte alias. */
export function glossaryAliasesFromCommaInput(raw: string): string[] {
  return aliasesFromCommaSeparated(raw);
}