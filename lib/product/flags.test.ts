import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('./flags.ts', import.meta.url), 'utf8');

assert.match(src, /FM_STEMME_PLUS_PAUSED/);
assert.match(src, /FM_AI_CHAT_ENABLED/);
assert.match(src, /FM_PUBLIC_DONATIONS_ENABLED/);
assert.match(src, /FM_USER_BYOK_ENABLED/);
assert.match(src, /defaultWhenUnset: boolean/);
assert.match(src, /isStemmePlusProductPaused\(\)[\s\S]*true/);

console.log('lib/product/flags.test.ts ok');