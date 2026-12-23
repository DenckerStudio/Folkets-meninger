import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const srcPath = path.join(process.cwd(), 'components/ui/modern-timeline.tsx');
const src = readFileSync(srcPath, 'utf8');

const forbidden = ['#001433', '#00205b', '#ba0c2f', 'text-slate-', 'bg-white'];
for (const token of forbidden) {
  assert.equal(src.includes(token), false, `modern-timeline.tsx must not use hardcoded ${token}`);
}

for (const required of [
  'text-foreground',
  'text-muted-foreground',
  'text-brand-accent',
  'bg-brand-accent-soft',
  'palette="brand"',
]) {
  assert.match(src, new RegExp(required.replace(/"/g, '\\"')), `expected ${required} in modern-timeline.tsx`);
}

console.log('veikart-timeline-theme.test.ts: ok');