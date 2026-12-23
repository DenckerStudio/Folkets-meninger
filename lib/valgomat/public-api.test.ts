import assert from 'node:assert/strict';
import { parseValgomatPublicComputeBody, valgomatPublicRateLimitKey } from '@/lib/valgomat/public-api';

const ok = parseValgomatPublicComputeBody({
  stances: [
    { stortinget_issue_id: '200329', stance: 'enig', title: 'A' },
    { stortinget_issue_id: '200329', stance: 'uenig' },
    { stortinget_issue_id: '103102', stance: 'ikke_interessert' },
  ],
});
assert.equal(ok.ok, true);
if (ok.ok) {
  assert.equal(ok.stances.length, 1);
  assert.equal(ok.stances[0]?.stortinget_issue_id, '200329');
}

const bad = parseValgomatPublicComputeBody({ stances: [] });
assert.equal(bad.ok, false);

assert.match(valgomatPublicRateLimitKey('1.2.3.4'), /^valgomat-public:ip:1\.2\.3\.4$/);

console.log('lib/valgomat/public-api.test.ts ok');