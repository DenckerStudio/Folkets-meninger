import assert from 'node:assert/strict';
import { resolveSakMetadataDescription } from '@/lib/issue-content-drafts/metadata-description';

const fallback = 'Fallback beskrivelse for saken.';

assert.equal(resolveSakMetadataDescription(null, fallback), fallback);
assert.equal(resolveSakMetadataDescription('  ', fallback), fallback);
assert.equal(resolveSakMetadataDescription('  Publisert SEO  ', fallback), 'Publisert SEO');