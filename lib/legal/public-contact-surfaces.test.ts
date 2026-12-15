import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

const SCAN_DIRS = ['app', 'components', 'lib'] as const;
const SKIP_DIR_NAMES = new Set(['node_modules', '.next', 'dist', '.git']);
const SKIP_FILE = /\.test\.ts$/;

function collectTsFilesUnder(absDir: string, relativePrefix: string, acc: string[]) {
  if (!fs.existsSync(absDir)) return;
  for (const ent of fs.readdirSync(absDir, { withFileTypes: true })) {
    const rel = relativePrefix ? `${relativePrefix}/${ent.name}` : ent.name;
    const full = path.join(absDir, ent.name);
    if (ent.isDirectory()) {
      if (SKIP_DIR_NAMES.has(ent.name)) continue;
      collectTsFilesUnder(full, rel, acc);
    } else if (ent.isFile() && /\.(tsx|ts)$/.test(ent.name) && !SKIP_FILE.test(rel)) {
      acc.push(rel);
    }
  }
}

const files: string[] = [];
for (const dir of SCAN_DIRS) {
  collectTsFilesUnder(path.join(ROOT, dir), dir, files);
}

const failures: string[] = [];
for (const relativePath of [...new Set(files)].sort()) {
  const source = fs.readFileSync(path.join(ROOT, relativePath), 'utf8');
  if (/kontakt@/i.test(source)) {
    failures.push(relativePath);
  }
}

assert.equal(
  failures.length,
  0,
  `kontakt@ skal ikke finnes i app/, components/ eller lib/:\n${failures.join('\n')}`,
);

console.log(`lib/legal/public-contact-surfaces.test.ts: ok (${files.length} files)`);