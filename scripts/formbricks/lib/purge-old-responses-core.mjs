const PAGE_SIZE = 100;

export function responseCreatedMs(row) {
  if (!row) return Number.NaN;
  if (typeof row.createdAt === 'string') return Date.parse(row.createdAt);
  return Number(row.createdAt);
}

export function isOlderThanCutoff(row, cutoffMs) {
  const created = responseCreatedMs(row);
  return Number.isFinite(created) && created < cutoffMs;
}

/**
 * Paginerer gjennom alle sider (nyeste først). I dry-run øker offset med sidestørrelse.
 * Ved sletting: samme offset på nytt når noe ble slettet (listen krymper/rykker).
 *
 * @param {{ fetchPage: (offset: number) => Promise<object[]>, deleteResponse?: (id: string) => Promise<void>, cutoffMs: number, dryRun: boolean }} options
 */
export async function purgeOldResponsesPaginated(options) {
  const { fetchPage, deleteResponse, cutoffMs, dryRun } = options;
  let offset = 0;
  let deleted = 0;
  let scanned = 0;

  while (true) {
    const page = await fetchPage(offset);
    if (!page.length) break;

    if (dryRun) {
      for (const row of page) {
        scanned += 1;
        if (isOlderThanCutoff(row, cutoffMs)) deleted += 1;
      }
      offset += page.length;
      continue;
    }

    let deletedThisPass = 0;
    for (const row of page) {
      scanned += 1;
      if (!row?.id || !isOlderThanCutoff(row, cutoffMs)) continue;
      if (!deleteResponse) {
        throw new Error('deleteResponse mangler ved live purge');
      }
      await deleteResponse(row.id);
      deleted += 1;
      deletedThisPass += 1;
    }

    if (deletedThisPass > 0) {
      continue;
    }
    offset += page.length;
  }

  return { deleted, scanned };
}

export { PAGE_SIZE };