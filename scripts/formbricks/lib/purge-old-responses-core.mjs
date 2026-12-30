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
 * Simulerer sletting med alltid skip=0 til ingen gamle finnes på første side.
 */
export function purgePassSimulation(pages, cutoffMs, dryRun) {
  const queue = pages.map((rows) => [...rows]);
  let deleted = 0;
  let scanned = 0;

  while (queue.length > 0) {
    const page = queue.shift() ?? [];
    if (!page.length) break;
    let deletedThisPass = 0;
    for (const row of page) {
      scanned += 1;
      if (!isOlderThanCutoff(row, cutoffMs)) continue;
      if (!dryRun) {
        const next = queue[0] ?? [];
        queue[0] = next.filter((candidate) => candidate.id !== row.id);
      }
      deleted += 1;
      deletedThisPass += 1;
    }
    if (deletedThisPass === 0) break;
    if (queue.length === 0) break;
  }

  return { deleted, scanned };
}

export { PAGE_SIZE };