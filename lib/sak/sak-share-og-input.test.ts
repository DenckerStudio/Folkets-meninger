import assert from 'node:assert/strict';
import { buildSakShareOgInput, SAK_OG_VOTE_CTA } from '@/lib/sak/sak-share-og-input';
import { describeUserStanceInFolket } from '@/lib/sak/stance-user-comparison';

const sakVedtak = { kortvedtak: null, vedtakstekst: null };

{
  const input = buildSakShareOgInput({
    title: 'Test sak',
    category: 'Helse',
    status: 'pending',
    sakKind: 'lovforslag',
    folk: { for: 0, against: 0, abstain: 0, total: 0 },
    voteringer: [],
    sakVedtak,
    poll: null,
  });
  assert.equal(input.stats?.length ?? 0, 0);
  assert.equal(input.footer, SAK_OG_VOTE_CTA);
  assert.ok(input.pills?.some((pill) => pill.label === 'Helse'));
}

{
  const input = buildSakShareOgInput({
    title: 'Test sak',
    category: null,
    status: 'pending',
    sakKind: null,
    folk: { for: 8, against: 2, abstain: 1, total: 10 },
    voteringer: [],
    sakVedtak,
    poll: null,
  });
  assert.ok((input.stats?.length ?? 0) >= 2);
  assert.match(input.footer, /Holdninger/);
}

{
  const copy = describeUserStanceInFolket({
    stance: 'enig',
    folk: { for: 1, against: 0, abstain: 0, total: 1 },
  });
  assert.match(copy.headline, /Du er enig/i);
  assert.doesNotMatch(copy.detail ?? '', /%/);
}

console.log('lib/sak/sak-share-og-input.test.ts: ok');