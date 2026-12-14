import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { routes } from '@/lib/routes';

assert.equal(routes.newsletterUnsubscribed, '/nyhetsbrev/avmeldt');
assert.ok(
  existsSync(join(process.cwd(), 'app/nyhetsbrev/avmeldt/page.tsx')),
  'avmeldingssiden må finnes for GET /api/newsletter/unsubscribe',
);

console.log('lib/newsletter/unsubscribe-route-target.test.ts: ok');