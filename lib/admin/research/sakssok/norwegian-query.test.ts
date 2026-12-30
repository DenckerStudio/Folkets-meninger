import assert from 'node:assert/strict';
import {
  expandCompoundMorphologyStems,
  expandNorwegianToken,
  haystackContainsVariant,
  buildCorpusVocabulary,
} from '@/lib/admin/research/sakssok/norwegian-query';

const corpus = buildCorpusVocabulary([
  'Kontantstøtte diskuteres i Stortinget',
  'Lisensfelling av ulv i Hedmark',
  'Konsesjon for vindkraft på land',
]);

const kontantVariants = expandNorwegianToken('kontantstøtte', { corpusVocabulary: corpus });
assert.ok(
  !kontantVariants.includes('kont'),
  `must not emit fragment "kont", got ${kontantVariants.join(',')}`,
);

const konsesjonVariants = expandNorwegianToken('konsesjon', { corpusVocabulary: corpus });
assert.ok(
  !konsesjonVariants.includes('konse'),
  `must not emit fragment "konse", got ${konsesjonVariants.join(',')}`,
);

assert.equal(haystackContainsVariant('Ta kontakt med oss', 'kont'), false);
assert.equal(haystackContainsVariant('Gulvbelegg i skolen', 'ulv'), false);
assert.equal(haystackContainsVariant('Ulvejakt i vinter', 'ulv'), true);
assert.equal(haystackContainsVariant('Kontantstøtte til foreldre', 'kontantstøtte'), true);

const toll = expandNorwegianToken('bompenger');
assert.ok(expandCompoundMorphologyStems('ulvejakt').includes('ulv'));
assert.ok(expandCompoundMorphologyStems('lisensfelling').includes('lisens'));
assert.ok(!expandCompoundMorphologyStems('bompenger').includes('bomp'));
assert.ok(!expandCompoundMorphologyStems('fossilreklame').includes('foss'));
assert.ok(!expandCompoundMorphologyStems('rovvilt').includes('rovv'));
assert.ok(!expandCompoundMorphologyStems('statsbudsjett').includes('stat'));
assert.ok(toll.includes('bompengar'), `expected bompengar variant, got ${toll.join(',')}`);

console.log('norwegian-query.test.ts: ok');