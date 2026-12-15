import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

describe('app-public-mobile-nav', () => {
  it('portals the drawer and closes on link navigation', () => {
    const src = readFileSync(
      path.join(root, 'components/site/app-public-mobile-nav.tsx'),
      'utf8',
    );
    assert.match(src, /createPortal\(drawer, document\.body\)/);
    assert.match(src, /onClick=\{close\}/);
    assert.match(src, /dashboardSidebarNavItemsForAdmin/);
  });

  it('delegates profile open to mobile chrome instead of nesting the sheet in the drawer', () => {
    const src = readFileSync(
      path.join(root, 'components/site/app-public-mobile-nav.tsx'),
      'utf8',
    );
    assert.match(src, /openProfileMenu/);
    assert.doesNotMatch(src, /ProfileMenuDropdown/);
  });
});

describe('site-mobile-chrome-context', () => {
  it('closes overlays when pathname changes', () => {
    const src = readFileSync(
      path.join(root, 'components/site/site-mobile-chrome-context.tsx'),
      'utf8',
    );
    assert.match(src, /useEffect\(\(\) => \{[\s\S]*dispatch\(\{ type: 'CLOSE_ALL' \}\)/);
    assert.match(src, /\[pathname\]/);
  });
});