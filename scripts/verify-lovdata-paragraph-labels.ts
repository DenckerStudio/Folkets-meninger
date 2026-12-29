/**
 * Parse both Lovdata archives and report paragraph-label audit (no ordinal fallbacks).
 * npx tsx scripts/verify-lovdata-paragraph-labels.ts
 */
import { parseAllLovdataArchivesForStats } from '@/lib/lovdata/sync-archives';

async function main() {
  const stats = await parseAllLovdataArchivesForStats();
  console.log(
    JSON.stringify(
      {
        labelAudit: stats.labelAudit,
        archives: stats.archives,
      },
      null,
      2,
    ),
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});