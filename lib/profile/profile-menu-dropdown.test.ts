import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

describe('profile-menu-dropdown Base UI structure', () => {
  it('coordinates chrome-managed profile menus with the mobile overlay context', () => {
    const src = readFileSync(
      path.join(root, 'components/profile/profile-menu-dropdown.tsx'),
      'utf8',
    );
    assert.match(src, /useSiteMobileChromeOptional/);
    assert.match(src, /chromeManaged/);
    assert.match(src, /notifyProfileMenuOpenChange/);
  });

  it('opens admin via external href helper (no Next router push)', () => {
    const src = readFileSync(
      path.join(root, 'components/profile/profile-menu-dropdown.tsx'),
      'utf8',
    );
    assert.match(src, /openExternalHref\(ADMIN_URL\)/);
    assert.doesNotMatch(src, /router\.push\(ADMIN_URL\)/);
  });

  it('keeps DropdownMenuLabel inside DropdownMenuGroup (MenuGroupContext)', () => {
    const src = readFileSync(
      path.join(root, 'components/profile/profile-menu-dropdown.tsx'),
      'utf8',
    );
    const desktopMenu = src.match(/<DropdownMenuContent[\s\S]*?<\/DropdownMenuContent>/)?.[0];
    assert.ok(desktopMenu, 'expected desktop DropdownMenuContent block');

    const groupIndex = desktopMenu.indexOf('<DropdownMenuGroup');
    const labelIndex = desktopMenu.indexOf('DropdownMenuLabel');
    const groupCloseIndex = desktopMenu.indexOf('</DropdownMenuGroup>');

    assert.notEqual(groupIndex, -1, 'expected DropdownMenuGroup');
    assert.notEqual(labelIndex, -1, 'expected DropdownMenuLabel in avatar/header menu');
    assert.ok(
      labelIndex > groupIndex && labelIndex < groupCloseIndex,
      'DropdownMenuLabel must render inside DropdownMenuGroup for Base UI',
    );
  });
});