import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

describe('profile-menu-dropdown Base UI structure', () => {
  it('keeps DropdownMenuLabel inside DropdownMenuGroup (MenuGroupContext)', () => {
    const src = readFileSync(
      path.join(root, 'components/profile/profile-menu-dropdown.tsx'),
      'utf8',
    );
    const desktopMenu = src.match(
      /<DropdownMenuContent align="end"[\s\S]*?<\/DropdownMenuContent>/,
    )?.[0];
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