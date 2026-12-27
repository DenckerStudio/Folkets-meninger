import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const pollSuggestionsRoute = readFileSync(join(import.meta.dirname, 'route.ts'), 'utf8');
const pollsRoute = readFileSync(join(import.meta.dirname, '../polls/route.ts'), 'utf8');

assert.match(pollSuggestionsRoute, /updateFormbricksPollSuggestion/);
assert.match(pollSuggestionsRoute, /approveFormbricksPollSuggestion/);
assert.match(pollSuggestionsRoute, /action: z\.literal\('update'\)/);
assert.match(pollsRoute, /updateCitizenPollDraftText/);
assert.match(pollsRoute, /update_draft/);

console.log('apps/admin/app/api/e2e/formbricks/poll-suggestions/api-route.test.ts: ok');