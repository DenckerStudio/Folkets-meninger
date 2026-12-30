import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { computePopoverPosition } from '@/lib/onboarding/product-tour-popover-position';

describe('computePopoverPosition', () => {
  it('velger side som ikke overlapper mål på desktop', () => {
    const target = { top: 400, left: 200, width: 280, height: 120 };
    const size = { width: 320, height: 200 };
    const pos = computePopoverPosition({
      target,
      size,
      placement: 'bottom',
      viewport: { width: 1440, height: 900 },
      avoidTargetOverlap: true,
      preferSideOnDesktop: true,
    });
    const pop = { top: pos.top, left: pos.left, width: size.width, height: size.height };
    const overlaps =
      pop.left + pop.width > target.left &&
      target.left + target.width > pop.left &&
      pop.top + pop.height > target.top &&
      target.top + target.height > pop.top;
    assert.equal(overlaps, false);
  });
});