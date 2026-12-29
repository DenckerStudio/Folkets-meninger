import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

describe('mobile nav close on navigation', () => {
  it('public and landing drawers use shared link close helpers', () => {
    const publicNav = readFileSync(
      path.join(root, 'components/site/app-public-mobile-nav.tsx'),
      'utf8',
    );
    const landing = readFileSync(
      path.join(root, 'components/landing-mobile-menu.tsx'),
      'utf8',
    );
    assert.match(publicNav, /mobileNavLinkCloseHandlers/);
    assert.match(landing, /mobileNavLinkCloseHandlers/);
  });

  it('chrome providers close on pathname in layout effect', () => {
    const chrome = readFileSync(
      path.join(root, 'components/site/site-mobile-chrome-context.tsx'),
      'utf8',
    );
    assert.match(chrome, /useCloseMobileMenuOnPathname/);
  });
});