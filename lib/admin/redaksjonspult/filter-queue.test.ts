import assert from 'node:assert/strict';
import { mergeFilterAndSort } from '@/lib/admin/redaksjonspult/filter-queue';
import type { EditorialQueueItem } from '@/lib/admin/redaksjonspult/types';

function item(
  partial: Partial<EditorialQueueItem> & Pick<EditorialQueueItem, 'key' | 'contentType' | 'contentId'>,
): EditorialQueueItem {
  return {
    title: partial.title ?? 'Tittel',
    ingress: partial.ingress ?? null,
    status: partial.status ?? 'utkast',
    statusLabel: partial.statusLabel ?? 'Utkast',
    updatedAt: partial.updatedAt ?? '2026-12-20T10:00:00.000Z',
    calendarAt: partial.calendarAt ?? partial.updatedAt ?? '2026-12-20T10:00:00.000Z',
    sourceCount: partial.sourceCount ?? 0,
    factReceiptReadiness: partial.factReceiptReadiness ?? 'mangler',
    priority: partial.priority ?? 50,
    reviewHref: partial.reviewHref ?? '#',
    hint: partial.hint ?? null,
    ...partial,
  };
}

const sample: EditorialQueueItem[] = [
  item({
    key: 'blogginnlegg:a',
    contentType: 'blogginnlegg',
    contentId: 'a',
    title: 'Energipriser',
    priority: 80,
    updatedAt: '2026-12-24T08:00:00.000Z',
  }),
  item({
    key: 'debattutkast:b',
    contentType: 'debattutkast',
    contentId: 'b',
    title: 'Debatt om skatt',
    priority: 90,
    updatedAt: '2026-12-23T08:00:00.000Z',
  }),
  item({
    key: 'sak-utkast:c',
    contentType: 'sak-utkast',
    contentId: 'c',
    title: 'Skatteforslag',
    priority: 40,
    updatedAt: '2026-12-25T08:00:00.000Z',
  }),
];

const typeFiltered = mergeFilterAndSort(sample, {
  types: ['blogginnlegg'],
  statuses: null,
  search: '',
});
assert.equal(typeFiltered.length, 1);
assert.equal(typeFiltered[0]?.contentType, 'blogginnlegg');

const searchFiltered = mergeFilterAndSort(sample, {
  types: null,
  statuses: null,
  search: 'skatt',
});
assert.equal(searchFiltered.length, 2);

const sorted = mergeFilterAndSort(sample, { types: null, statuses: null, search: '' });
assert.equal(sorted[0]?.key, 'debattutkast:b', 'høyest prioritet først');

console.log('lib/admin/redaksjonspult/filter-queue.test.ts ok');