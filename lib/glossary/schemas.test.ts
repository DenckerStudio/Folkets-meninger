import assert from 'node:assert/strict';
import {
  glossaryAliasesFromCommaInput,
  glossaryTermCreateSchema,
  glossaryTermUpdateSchema,
} from '@/lib/glossary/schemas';

const created = glossaryTermCreateSchema.parse({
  term: 'Kortvedtak',
  aliases: 'kortvedtaket, kortvedtakene',
  short_definition:
    'Et kort stortingsvedtak som ofte gjelder en enkel sak eller detalj, uten lang lovprosess.',
  category: 'stortinget',
  is_active: true,
});

assert.equal(created.slug, 'kortvedtak');
assert.deepEqual(created.aliases, ['kortvedtaket', 'kortvedtakene']);

assert.throws(() =>
  glossaryTermCreateSchema.parse({
    term: 'X',
    short_definition: 'for kort',
    category: 'stortinget',
  }),
);

const updated = glossaryTermUpdateSchema.parse({
  short_definition: 'Oppdatert forklaring som fortsatt er tilstrekkelig lang til validering.',
});
assert.ok(updated.short_definition);

assert.throws(() => glossaryTermUpdateSchema.parse({}));

assert.equal(glossaryAliasesFromCommaInput('a, a, B').length, 2);

console.log('lib/glossary/schemas.test.ts: ok');