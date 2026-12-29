/**
 * Parse both Lovdata archives and report paragraph-label audit (no ordinal fallbacks).
 * npx tsx scripts/verify-lovdata-paragraph-labels.ts
 */
import { parseAllLovdataArchivesForStats } from '@/lib/lovdata/sync-archives';

async function main() {
  const stats = await parseAllLovdataArchivesForStats();
  const { headingAudit, labelAudit, archives } = stats;
  if (headingAudit.leadingPunctuationHeadings > 0 || headingAudit.dotOnlyHeadings > 0) {
    console.error(
      JSON.stringify({ headingAudit, labelAudit, archives }, null, 2),
    );
    process.exit(1);
  }
  console.log(JSON.stringify({ headingAudit, labelAudit, archives }, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});