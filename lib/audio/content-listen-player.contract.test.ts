import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync('components/audio/content-listen-player.tsx', 'utf8');

assert.match(src, /sourceGenerationRef/);
assert.doesNotMatch(src, /useState\(0\).*sourceGeneration|sourceGeneration.*useState/);
assert.match(src, /fetchAbortRef/);
assert.match(src, /AbortController/);
assert.match(src, /signal: abortController\.signal/);
assert.match(src, /audio\.load\(\)/);
assert.match(src, /isAutoplayNotAllowedError/);
assert.match(src, /Opplesningen er klar – trykk for å spille av\./);
assert.match(src, /disabled=\{busy\}/);
assert.doesNotMatch(src, /disabled=\{busy \|\| state === 'error'\}/);

console.log('lib/audio/content-listen-player.contract.test.ts: ok');