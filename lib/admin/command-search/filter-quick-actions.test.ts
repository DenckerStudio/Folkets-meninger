import assert from 'node:assert/strict';
import { filterAdminCommandQuickActionsForSearch } from '@/lib/admin/command-search/filter-quick-actions';

const all = filterAdminCommandQuickActionsForSearch('', []);
assert.ok(all.length >= 3);

const filtered = filterAdminCommandQuickActionsForSearch('kortlenke', []);
assert.ok(filtered.some((row) => row.id === 'shlink-open'));

const deduped = filterAdminCommandQuickActionsForSearch('kortlenke', [
  {
    id: 'handling:shlink-open',
    group: 'handling',
    title: 'Opprett kortlenke',
    subtitle: null,
    href: '/x',
  },
]);
assert.equal(deduped.some((row) => row.id === 'shlink-open'), false);

console.log('lib/admin/command-search/filter-quick-actions.test.ts ok');