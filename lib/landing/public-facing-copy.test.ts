import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

const SCAN_DIRS = ['app', 'components', 'lib/email'] as const;

const SCAN_LIB_PATHS = [
  'lib/landing',
  'lib/legal',
  'lib/trust',
  'lib/innspill/public-page-copy.ts',
  'lib/n8n/pipeline-catchup-user-message.ts',
  'lib/admin/blog-draft-edit-fields.ts',
  'lib/admin/oppfanget/view-state.ts',
  'lib/admin/oppfanget/service.ts',
  'lib/blog/about-suggestions-api.ts',
  'lib/blog/about-suggestions-sources.ts',
  'lib/blog/about-suggestions-store.ts',
  'lib/cms/payload-get-post.ts',
  'lib/stripe/subscription.ts',
  'lib/chat/rag.ts',
  'lib/reddit-signals',
] as const;

const SKIP_DIR_NAMES = new Set(['node_modules', '.next', 'dist', '.git']);
const SKIP_FILE = /\.test\.ts$/;

/** Interne merknader og env-navn som ikke skal vises for brukere. */
const BANNED_PHRASES = [
  'når betaling er aktivert',
  'når betalingsløsning er aktivert',
  'når e-postvarsler er aktivert',
  'uten persondata i teksten',
  'uten persondata',
  'enkeltpersonforetak',
  'org.nr',
  '934538498',
  'Coolify Expert',
  'ventende databasemigrasjon',
  'WEB_SEARCH_URL',
  'ANSWER_LLM',
  'BYOK_ENCRYPTION_KEY',
  'service role key',
  'ikke konfigurert i dette miljøet',
  'ikke slått på i dette miljøet',
  'Kommer senere.',
  'Betaling åpner snart',
  'Admin kan tildele',
  'Stripe ikke konfigurert',
  'Tekstgenerering er ikke satt opp',
  'ikke satt opp på app-serveren',
  'ikke satt opp på serveren',
  'ikke satt opp ennå',
  'database-migrasjon mangler',
  '(beta)',
  'mangler N8N_',
  '.env.example',
] as const;

const CHANGELOG_DATA_GLOBS = [
  'lib/appens-fremtid/changelog-published.ts',
  'lib/appens-fremtid/changelog-seed.ts',
];

function isSkippableFile(relativePath: string): boolean {
  if (SKIP_FILE.test(relativePath)) return true;
  if (relativePath.includes('/evals/')) return true;
  return CHANGELOG_DATA_GLOBS.some((p) => relativePath.endsWith(p));
}

function collectTsFilesUnder(absDir: string, relativePrefix: string, acc: string[]) {
  if (!fs.existsSync(absDir)) return;
  for (const ent of fs.readdirSync(absDir, { withFileTypes: true })) {
    const rel = relativePrefix ? `${relativePrefix}/${ent.name}` : ent.name;
    const full = path.join(absDir, ent.name);
    if (ent.isDirectory()) {
      if (SKIP_DIR_NAMES.has(ent.name)) continue;
      collectTsFilesUnder(full, rel, acc);
    } else if (ent.isFile() && /\.(tsx|ts)$/.test(ent.name) && !isSkippableFile(rel)) {
      acc.push(rel);
    }
  }
}

function collectLibTarget(rel: string, acc: string[]) {
  const full = path.join(ROOT, rel);
  if (!fs.existsSync(full)) return;
  const stat = fs.statSync(full);
  if (stat.isFile()) {
    if (!isSkippableFile(rel)) acc.push(rel);
    return;
  }
  collectTsFilesUnder(full, rel, acc);
}

function stripLineComments(line: string): string {
  const trimmed = line.trimStart();
  if (trimmed.startsWith('//')) return '';
  if (trimmed.startsWith('*') && !trimmed.includes("'") && !trimmed.includes('"')) return '';
  return line;
}

function scanContent(source: string): string {
  return source
    .split('\n')
    .map(stripLineComments)
    .filter(Boolean)
    .join('\n');
}

const files: string[] = [];
for (const dir of SCAN_DIRS) {
  collectTsFilesUnder(path.join(ROOT, dir), dir, files);
}
for (const libPath of SCAN_LIB_PATHS) {
  collectLibTarget(libPath, files);
}

assert.ok(files.length > 50, 'public-facing-copy: expected many scanned files');

const failures: string[] = [];
for (const relativePath of [...new Set(files)].sort()) {
  const raw = fs.readFileSync(path.join(ROOT, relativePath), 'utf8');
  const scanned = scanContent(raw);
  for (const phrase of BANNED_PHRASES) {
    const re = new RegExp(phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    if (re.test(scanned)) {
      failures.push(`${relativePath}: «${phrase}»`);
    }
  }
}

assert.equal(
  failures.length,
  0,
  `Forbidden public-facing phrases:\n${failures.join('\n')}`,
);

console.log(`landing/public-facing-copy.test.ts: ok (${files.length} files)`);