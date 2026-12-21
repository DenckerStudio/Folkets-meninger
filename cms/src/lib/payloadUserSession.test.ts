import assert from 'node:assert/strict';
import {
  buildPayloadUserSessionUpdatePayload,
  type PayloadUserSessionPersistFields,
} from './payloadUserSession';

const persist: PayloadUserSessionPersistFields = {
  email: 'admin@example.com',
  role: 'admin',
  name: 'Administrator',
  createdAt: '2026-10-18T11:51:30.964Z',
};

const sessions = [
  {
    id: 'session-1',
    createdAt: new Date('2026-12-21T08:00:00.000Z'),
    expiresAt: new Date('2027-01-20T08:00:00.000Z'),
  },
];

const payload = buildPayloadUserSessionUpdatePayload({ sessions, persist });

assert.equal(payload.email, 'admin@example.com');
assert.equal(payload.role, 'admin');
assert.equal(payload.name, 'Administrator');
assert.equal(payload.createdAt, '2026-10-18T11:51:30.964Z');
assert.ok(Array.isArray(payload.sessions));
assert.equal((payload.sessions as unknown[]).length, 1);

assert.throws(
  () =>
    buildPayloadUserSessionUpdatePayload({
      sessions,
      persist: { ...persist, email: '  ' },
    }),
  /requires email/,
);

assert.throws(
  () =>
    buildPayloadUserSessionUpdatePayload({
      sessions,
      persist: { ...persist, role: '' },
    }),
  /requires role/,
);

const strippedEmailDoc = buildPayloadUserSessionUpdatePayload({
  sessions,
  persist: {
    email: 'admin@example.com',
    role: 'admin',
    name: 'Administrator',
    createdAt: persist.createdAt,
  },
});
assert.equal(strippedEmailDoc.email, 'admin@example.com', 'email required when read hook strips doc.email');

console.log('cms/src/lib/payloadUserSession.test.ts ok');