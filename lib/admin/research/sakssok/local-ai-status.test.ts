import assert from 'node:assert/strict';
import {
  buildStatusSummaryFromArgumentBalance,
  validateStatusSummaryAgainstSources,
} from '@/lib/admin/research/sakssok/local-ai';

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

const mixed = buildStatusSummaryFromArgumentBalance({
  problemStatement: 'forbud mot fossilreklame',
  argumentsFor: 2,
  argumentsAgainst: 5,
  verifiedCount: 7,
  sourceCount: 12,
});
assert.match(mixed, /2 verifiserte argumenter for og 5 verifiserte argumenter mot/);
assert.match(mixed, /ulike syn/);

const singleFor = buildStatusSummaryFromArgumentBalance({
  problemStatement: 'test',
  argumentsFor: 1,
  argumentsAgainst: 3,
  verifiedCount: 4,
  sourceCount: 5,
});
assert.match(singleFor, /1 verifisert argument for/);
assert.doesNotMatch(singleFor, /1 verifiserte argumenter for/);

const forOnly = buildStatusSummaryFromArgumentBalance({
  problemStatement: 'bompenger',
  argumentsFor: 3,
  argumentsAgainst: 0,
  verifiedCount: 3,
  sourceCount: 8,
});
assert.match(forOnly, /taler for/);
assert.match(forOnly, /ingen mot/);

const singleAgainst = buildStatusSummaryFromArgumentBalance({
  problemStatement: 'Tesla FSD godkjenning i Norge',
  argumentsFor: 0,
  argumentsAgainst: 1,
  verifiedCount: 1,
  sourceCount: 3,
});
assert.match(singleAgainst, /1 verifisert argument mot/);
assert.doesNotMatch(singleAgainst, /hovedsakelig/);

const zeroArgs = buildStatusSummaryFromArgumentBalance({
  problemStatement: 'ulvejakt',
  argumentsFor: 0,
  argumentsAgainst: 0,
  verifiedCount: 0,
  sourceCount: 1,
});
assert.match(zeroArgs, /1 relevant kilde/);
assert.doesNotMatch(zeroArgs, /1 relevante kilder/);

console.log('local-ai-status.test.ts: ok');