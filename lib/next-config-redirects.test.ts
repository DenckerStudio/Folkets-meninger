import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const nextConfigPath = join(process.cwd(), 'next.config.ts');
const nextConfigContent = readFileSync(nextConfigPath, 'utf-8');

type RedirectRule = {
  source: string;
  destination: string;
  permanent: boolean;
};

function extractRedirects(content: string): RedirectRule[] {
  const rules: RedirectRule[] = [];
  const block = content.match(/async redirects\(\)\s*\{[\s\S]*?return\s*\[([\s\S]*?)\];\s*\}/);
  if (!block) {
    throw new Error('Could not find redirects() return array in next.config.ts');
  }
  const body = block[1];
  const entryRe =
    /\{\s*source:\s*['"]([^'"]+)['"]\s*,\s*destination:\s*['"]([^'"]+)['"]\s*,\s*permanent:\s*(true|false)\s*\}/g;
  let match: RegExpExecArray | null;
  while ((match = entryRe.exec(body)) !== null) {
    rules.push({
      source: match[1],
      destination: match[2],
      permanent: match[3] === 'true',
    });
  }
  return rules;
}

const redirects = extractRedirects(nextConfigContent);
assert.ok(redirects.length > 10, 'expected many redirect rules');

const sources = new Set(redirects.map((r) => r.source));

for (const rule of redirects) {
  assert.equal(
    sources.has(rule.destination),
    false,
    `redirect destination must not itself be a redirect source (chain): ${rule.source} → ${rule.destination}`,
  );
}

const utforskRoot = redirects.find((r) => r.source === '/utforsk');
assert.ok(utforskRoot, 'missing /utforsk redirect');
assert.equal(utforskRoot.destination, '/dashboard/saker');
assert.equal(utforskRoot.permanent, true);

const utforskReels = redirects.find((r) => r.source === '/dashboard/utforsk/reels');
assert.ok(utforskReels, 'missing /dashboard/utforsk/reels redirect');
assert.equal(utforskReels.destination, '/dashboard/avstemninger');

const utforskWildcardIdx = redirects.findIndex((r) => r.source === '/dashboard/utforsk/:path*');
assert.ok(utforskWildcardIdx >= 0, 'missing /dashboard/utforsk/:path*');
assert.ok(
  utforskReels && redirects.indexOf(utforskReels) < utforskWildcardIdx,
  '/dashboard/utforsk/reels must appear before /dashboard/utforsk/:path*',
);

const sakerIssue = redirects.find(
  (r) => r.destination === '/dashboard/sak/:id' && /^\/saker\/:id\(.+\)$/.test(r.source),
);
assert.ok(sakerIssue, 'missing /saker/:id numeric redirect');
assert.match(sakerIssue.source, /\\d/, 'expected numeric path-to-regexp on /saker/:id');
assert.ok(
  !redirects.some((r) => r.source === '/saker/:path*'),
  '/saker/rss.xml must not be swept into a /saker/:path* → dashboard redirect',
);

const varsler = redirects.find((rule) => rule.source === '/varsler');
assert.equal(varsler?.destination, '/dashboard/varsler');
assert.ok(!redirects.some((rule) => rule.source === '/dashboard/varsler'), 'authenticated inbox must not be shadowed by a legacy redirect');

console.log(`lib/next-config-redirects.test.ts: ok (${redirects.length} rules, no redirect chains)`);