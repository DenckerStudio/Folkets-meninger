import assert from 'node:assert/strict';
import {
  sakOversiktRelatertTocLabel,
  confirmedTopicAroundShowsInToc,
  shouldShowSakOversiktRelatertAnchor,
  similarIssuesShowsInToc,
  topicAroundShowsInToc,
} from '@/lib/sak/sak-oversikt-related-toc';

assert.equal(
  shouldShowSakOversiktRelatertAnchor({
    hasRelaterteSaker: false,
    similarShowsSection: false,
    hasTopicAround: false,
  }),
  false,
);

assert.equal(
  sakOversiktRelatertTocLabel({
    hasRelaterteSaker: false,
    similarShowsSection: false,
    hasTopicAround: false,
  }),
  null,
);

assert.equal(
  sakOversiktRelatertTocLabel({
    hasRelaterteSaker: false,
    similarShowsSection: true,
    hasTopicAround: false,
  }),
  'Liknende saker',
);

assert.equal(
  sakOversiktRelatertTocLabel({
    hasRelaterteSaker: true,
    similarShowsSection: false,
    hasTopicAround: false,
  }),
  'Relaterte saker',
);

assert.equal(
  sakOversiktRelatertTocLabel({
    hasRelaterteSaker: false,
    similarShowsSection: false,
    hasTopicAround: true,
  }),
  'Søk rundt temaet',
);

assert.equal(topicAroundShowsInToc(false), false);
assert.equal(topicAroundShowsInToc(true), true);
assert.equal(confirmedTopicAroundShowsInToc(true, false), false);
assert.equal(confirmedTopicAroundShowsInToc(false, true), false);
assert.equal(confirmedTopicAroundShowsInToc(true, true), true);
assert.equal(sakOversiktRelatertTocLabel({
  hasRelaterteSaker: false, similarShowsSection: false,
  hasTopicAround: confirmedTopicAroundShowsInToc(true, false),
}), null);
assert.equal(sakOversiktRelatertTocLabel({
  hasRelaterteSaker: false, similarShowsSection: true,
  hasTopicAround: confirmedTopicAroundShowsInToc(true, false),
}), 'Liknende saker');
assert.equal(sakOversiktRelatertTocLabel({
  hasRelaterteSaker: false, similarShowsSection: false,
  hasTopicAround: confirmedTopicAroundShowsInToc(true, true),
}), 'Søk rundt temaet');

assert.equal(similarIssuesShowsInToc({ loadStatus: 'ok', itemCount: 0 }), false);
assert.equal(similarIssuesShowsInToc({ loadStatus: 'error', itemCount: 0 }), true);
assert.equal(
  similarIssuesShowsInToc({ loadStatus: 'ok', itemCount: 0, clientLoading: true }),
  true,
);

console.log('lib/sak/sak-oversikt-related-toc.test.ts: ok');