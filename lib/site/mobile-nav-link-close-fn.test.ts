import assert from 'node:assert/strict';
import type { MouseEvent } from 'react';
import { describe, it } from 'node:test';

import { closeMobileMenuOnNavigateClick } from './mobile-nav-link-close';

function mockClick(
  overrides: Partial<MouseEvent<HTMLElement>> & {
    href?: string;
    linkTarget?: string;
    download?: boolean;
  },
): MouseEvent<HTMLElement> {
  const href = overrides.href ?? '/blogg';
  const anchor = {
    getAttribute: (name: string) => (name === 'href' ? href : null),
    target: overrides.linkTarget ?? '',
    hasAttribute: (name: string) =>
      name === 'download' ? Boolean(overrides.download) : false,
  } as HTMLAnchorElement;

  const target = {
    closest: () => anchor,
  } as unknown as HTMLElement;

  const { href: _h, linkTarget: _lt, download, ...rest } = overrides;
  void _h;
  return {
    button: 0,
    metaKey: false,
    ctrlKey: false,
    shiftKey: false,
    altKey: false,
    defaultPrevented: false,
    target,
    ...rest,
  } as MouseEvent<HTMLElement>;
}

describe('closeMobileMenuOnNavigateClick', () => {
  it('closes on internal link click even when defaultPrevented', () => {
    let closed = false;
    closeMobileMenuOnNavigateClick(
      mockClick({ defaultPrevented: true, href: routesHome() }),
      () => {
        closed = true;
      },
    );
    assert.equal(closed, true);
  });

  it('does not close on modified or new-tab clicks', () => {
    let closed = false;
    const close = () => {
      closed = true;
    };
    closeMobileMenuOnNavigateClick(mockClick({ metaKey: true }), close);
    assert.equal(closed, false);
    closeMobileMenuOnNavigateClick(mockClick({ ctrlKey: true }), close);
    assert.equal(closed, false);
    closeMobileMenuOnNavigateClick(mockClick({ button: 1 }), close);
    assert.equal(closed, false);
    closeMobileMenuOnNavigateClick(mockClick({ linkTarget: '_blank' }), close);
    assert.equal(closed, false);
  });
});

function routesHome() {
  return '/';
}