import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const forbidden = ['#001433', '#00205b', '#ba0c2f', 'bg-white'];

const files = [
  'app/nyhetsbrev/page.tsx',
  'app/nyhetsbrev/bekreftet/page.tsx',
  'app/nyhetsbrev/avmeldt/page.tsx',
  'app/nyhetsbrev/ugyldig/page.tsx',
  'components/newsletter-form.tsx',
];

for (const rel of files) {
  const src = readFileSync(path.join(process.cwd(), rel), 'utf8');
  for (const token of forbidden) {
    assert.equal(src.includes(token), false, `${rel} must not use hardcoded ${token}`);
  }
}

const formSrc = readFileSync(path.join(process.cwd(), 'components/newsletter-form.tsx'), 'utf8');
for (const required of [
  'border-border',
  'bg-card',
  'text-foreground',
  'text-muted-foreground',
  'bg-brand',
  'text-brand-foreground',
  'text-destructive',
]) {
  assert.match(formSrc, new RegExp(required), `newsletter-form.tsx should use ${required}`);
}

const pageSrc = readFileSync(path.join(process.cwd(), 'app/nyhetsbrev/page.tsx'), 'utf8');
assert.match(pageSrc, /text-brand-accent/);
assert.match(pageSrc, /text-foreground/);
assert.match(pageSrc, /text-muted-foreground/);

console.log('lib/newsletter/nyhetsbrev-theme.test.ts: ok');