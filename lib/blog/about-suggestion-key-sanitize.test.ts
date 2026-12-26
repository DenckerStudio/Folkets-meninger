import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  ABOUT_SUGGESTION_KEY_RE,
  sanitizeAboutSuggestionKey,
} from '@/lib/blog/about-suggestion-key-sanitize';

const trafikkMigration = readFileSync(
  join(
    process.cwd(),
    'supabase/migrations/20261226160500_about_blog_suggestions_source_trafikk.sql',
  ),
  'utf8',
);

assert.match(trafikkMigration, /about_blog_suggestions_source_check/);
assert.match(trafikkMigration, /'trafikk'/);

const norwegian = sanitizeAboutSuggestionKey('trafikk:politikere:ÆøÅ Test');
assert.match(norwegian, ABOUT_SUGGESTION_KEY_RE);
assert.equal(norwegian, 'trafikk:politikere:aeoa-test');

const spaced = sanitizeAboutSuggestionKey('TRAFIKK:  Saken  med  mellomrom');
assert.match(spaced, ABOUT_SUGGESTION_KEY_RE);
assert.ok(spaced.startsWith('trafikk:'));

const longRaw = `trafikk:${'a'.repeat(200)}`;
const long = sanitizeAboutSuggestionKey(longRaw);
assert.equal(long.length, 160);
assert.match(long, ABOUT_SUGGESTION_KEY_RE);

const garbage = sanitizeAboutSuggestionKey('!!!', { fallbackIndex: 3 });
assert.equal(garbage, 'trafikk:ai-3');
assert.match(garbage, ABOUT_SUGGESTION_KEY_RE);

console.log('lib/blog/about-suggestion-key-sanitize.test.ts ok');