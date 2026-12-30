import assert from 'node:assert/strict';
import { lockBodyScroll, resetBodyScrollLockForTests } from './body-scroll-lock';

resetBodyScrollLockForTests();

if (typeof document !== 'undefined') {
  document.body.style.overflow = 'auto';
  const release = lockBodyScroll();
  assert.equal(document.body.style.overflow, 'hidden');
  release();
  assert.equal(document.body.style.overflow, 'auto');
}

console.log('body-scroll-lock.test.ts: ok');