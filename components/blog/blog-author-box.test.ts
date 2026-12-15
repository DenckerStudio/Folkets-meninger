import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BLOG_AI_ASSISTED_AUTHOR_NOTE } from '@/lib/ai/public-display-text';

const authorBoxSrc = readFileSync(
  join(process.cwd(), 'components/blog/blog-author-box.tsx'),
  'utf8',
);

assert.doesNotMatch(
  authorBoxSrc,
  /ai_model_family|modelFamily|model_family/,
  'Forfatterboksen skal ikke lese eller vise modellfamilie',
);

assert.doesNotMatch(authorBoxSrc, /gemma4/, 'Forfatterboksen skal ikke referere til gemma4');

assert.match(
  authorBoxSrc,
  /BLOG_AI_ASSISTED_AUTHOR_NOTE/,
  'Forfatterboksen skal bruke felles offentlig formulering',
);

assert.equal(
  BLOG_AI_ASSISTED_AUTHOR_NOTE,
  'Utkast laget med AI-støtte, gjennomgått og godkjent av redaksjonen.',
);

console.log('components/blog/blog-author-box.test.ts: ok');