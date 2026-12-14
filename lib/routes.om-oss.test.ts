import assert from 'node:assert/strict';
import { routes } from '@/lib/routes';

assert.equal(routes.omOss, '/om-oss');

console.log('lib/routes.om-oss.test.ts ok');