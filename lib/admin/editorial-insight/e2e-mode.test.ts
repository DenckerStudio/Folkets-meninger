import assert from 'node:assert/strict';
import { isEditorialInsight2cE2eMode } from '@/lib/admin/editorial-insight/e2e-mode';

const prevFlag = process.env.FM_ADMIN_MODERNIZATION_2C_E2E;
const prevCi = process.env.CI;

process.env.FM_ADMIN_MODERNIZATION_2C_E2E = '1';
process.env.CI = 'true';
assert.equal(isEditorialInsight2cE2eMode(), true);

process.env.FM_ADMIN_MODERNIZATION_2C_E2E = '1';
delete process.env.CI;
assert.equal(isEditorialInsight2cE2eMode(), true);

if (prevFlag === undefined) delete process.env.FM_ADMIN_MODERNIZATION_2C_E2E;
else process.env.FM_ADMIN_MODERNIZATION_2C_E2E = prevFlag;
if (prevCi === undefined) delete process.env.CI;
else process.env.CI = prevCi;

console.log('lib/admin/editorial-insight/e2e-mode.test.ts: ok');