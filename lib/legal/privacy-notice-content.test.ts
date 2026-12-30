import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  PRIVACY_ARGUMENT_MAP_ANALYSIS,
  PRIVACY_AGE,
  PRIVACY_COMPLAINT,
  PRIVACY_COOKIES,
  PRIVACY_FORMBRICKS_SURVEYS,
  PRIVACY_NOTICE_UPDATED,
  PRIVACY_PROCESSING_TABLE,
  PRIVACY_RECIPIENTS_INTRO,
  PRIVACY_RIGHTS,
  PRIVACY_RYBBIT_ANALYTICS,
  PRIVACY_TRANSFERS,
} from '@/lib/legal/privacy-notice-content';

const HOSTNAME_APP_PATTERN = /\b[a-z0-9][a-z0-9-]*\.app\b/i;

function flattenPrivacyCopy(): string {
  const chunks: string[] = [
    PRIVACY_NOTICE_UPDATED,
    PRIVACY_RECIPIENTS_INTRO,
    PRIVACY_TRANSFERS,
    PRIVACY_RIGHTS,
    PRIVACY_COMPLAINT,
    PRIVACY_COOKIES,
    PRIVACY_FORMBRICKS_SURVEYS,
    PRIVACY_RYBBIT_ANALYTICS,
    PRIVACY_AGE,
    PRIVACY_ARGUMENT_MAP_ANALYSIS,
  ];
  for (const row of PRIVACY_PROCESSING_TABLE) {
    chunks.push(row.purpose, row.data, row.legalBasis, row.retention);
  }
  return chunks.join('\n');
}

const privacyText = flattenPrivacyCopy();

assert.ok(!/heyklever/i.test(privacyText), 'personvernstekst må ikke nevne heyklever');
assert.ok(
  !HOSTNAME_APP_PATTERN.test(privacyText),
  `personvernstekst må ikke inneholde .app-vertsnavn (fant ${privacyText.match(HOSTNAME_APP_PATTERN)?.[0] ?? ''})`,
);

function readPhase1SurveyUserCopy(): string {
  const jsonPath = path.join(process.cwd(), 'scripts/formbricks/phase1-surveys.json');
  return fs.readFileSync(jsonPath, 'utf8');
}

const phase1Copy = readPhase1SurveyUserCopy();
assert.ok(!/heyklever/i.test(phase1Copy));
assert.ok(!HOSTNAME_APP_PATTERN.test(phase1Copy));

console.log('lib/legal/privacy-notice-content.test.ts: ok');