import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const adminAppRoot = join(__dirname, '..');
const repoRoot = join(adminAppRoot, '..', '..');

function walk(dir: string, acc: string[] = []): string[] {
  for (const ent of readdirSync(dir)) {
    const full = join(dir, ent);
    const st = statSync(full);
    if (st.isDirectory()) {
      if (ent === 'node_modules' || ent === '.next') continue;
      walk(full, acc);
    } else if (/\.(ts|tsx)$/.test(ent)) {
      acc.push(full);
    }
  }
  return acc;
}

function isClientModule(content: string): boolean {
  return /^['"]use client['"];?\s*$/m.test(content.split('\n').slice(0, 3).join('\n'));
}

function parseLowercaseExports(content: string): Set<string> {
  const syms = new Set<string>();
  for (const m of content.matchAll(/^export (?:async )?function ([a-z]\w*)/gm)) {
    syms.add(m[1]!);
  }
  for (const m of content.matchAll(/^export const ([a-z]\w*) = /gm)) {
    syms.add(m[1]!);
  }
  for (const m of content.matchAll(/^export \{([^}]+)\}/gm)) {
    for (const part of m[1]!.split(',')) {
      const name = part.trim().split(/\s+as\s+/)[0]!.trim();
      if (/^[a-z]/.test(name)) syms.add(name);
    }
  }
  return syms;
}

function resolveImport(fromFile: string, spec: string): string | null {
  let base: string;
  if (spec.startsWith('@/')) {
    base = join(repoRoot, spec.slice(2));
  } else if (spec.startsWith('@/admin-components/')) {
    base = join(adminAppRoot, 'components', spec.slice('@/admin-components/'.length));
  } else if (spec.startsWith('.')) {
    base = join(fromFile, '..', spec);
  } else {
    return null;
  }
  for (const suffix of ['', '.ts', '.tsx', '/index.ts', '/index.tsx']) {
    const candidate = base + suffix;
    try {
      readFileSync(candidate, 'utf8');
      return candidate;
    } catch {
      // next
    }
  }
  return null;
}

const clientExports = new Map<string, Set<string>>();
for (const file of walk(repoRoot)) {
  const rel = relative(repoRoot, file);
  if (!rel.startsWith('apps/admin') && !rel.startsWith('components') && !rel.startsWith('lib')) {
    continue;
  }
  let content: string;
  try {
    content = readFileSync(file, 'utf8');
  } catch {
    continue;
  }
  if (!isClientModule(content)) continue;
  const exports = parseLowercaseExports(content);
  if (exports.size > 0) clientExports.set(file, exports);
}

const violations: { file: string; symbol: string; from: string }[] = [];

for (const file of walk(join(adminAppRoot, 'app'))) {
  const rel = relative(repoRoot, file);
  let content: string;
  try {
    content = readFileSync(file, 'utf8');
  } catch {
    continue;
  }
  if (isClientModule(content)) continue;
  const isServerEntry =
    file.endsWith('page.tsx') || file.endsWith('layout.tsx') || file.includes('/route.ts');
  if (!isServerEntry) continue;

  for (const m of content.matchAll(/^import\s+\{([^}]+)\}\s+from\s+['"]([^'"]+)['"]/gm)) {
    const names = m[1]!
      .split(',')
      .map((s) => s.trim().split(/\s+as\s+/)[0]!.trim())
      .filter(Boolean);
    const spec = m[2]!;
    const target = resolveImport(file, spec);
    if (!target) continue;
    const exported = clientExports.get(target);
    if (!exported) continue;
    for (const name of names) {
      if (exported.has(name)) {
        violations.push({ file: rel, symbol: name, from: spec });
      }
    }
  }
}

assert.deepEqual(
  violations,
  [],
  `Server-filer i apps/admin importerer ikke-funksjoner fra 'use client'-moduler:\n${violations
    .map((v) => `  ${v.file}: ${v.symbol} fra ${v.from}`)
    .join('\n')}`,
);

const usersTable = readFileSync(join(repoRoot, 'components/admin/admin-users-table.tsx'), 'utf8');
assert.doesNotMatch(
  usersTable,
  /DropdownMenuTrigger[\s\S]{0,120}render=\s*\{[\s\S]{0,40}<Button/,
  'Radhandlingsmenyen skal ikke bruke render={<Button>} på DropdownMenuTrigger',
);

console.log('apps/admin/lib/admin-server-client-boundary.test.ts: ok');