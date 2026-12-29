import assert from 'node:assert/strict';
import { validateStatusSummaryAgainstSources } from '@/lib/admin/research/sakssok/local-ai';

assert.equal(
  validateStatusSummaryAgainstSources({
    summary: 'Sakssøk med 999 verifiserte påstander fra mange kilder.',
    verifiedCount: 4,
    sourceCount: 10,
    sourceHaystacks: ['Motor.no: EU godkjenner Teslas system'],
  }),
  false,
);

assert.equal(
  validateStatusSummaryAgainstSources({
    summary:
      'Sakssøk med 4 verifiserte påstander fra 10 kilder, inkludert artikkel om godkjenner selvkjørings-system.',
    verifiedCount: 4,
    sourceCount: 10,
    sourceHaystacks: ['Motor.no: EU godkjenner Teslas selvkjørings-system'],
  }),
  true,
);

console.log('local-ai-status.test.ts: ok');