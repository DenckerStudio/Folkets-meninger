import type { SakssokDossier, SakssokFactReceipt, SakssokSourceFetchDiagnostic } from '@/lib/admin/research/sakssok/schema';
import type { SakssokSourceHit } from '@/lib/admin/research/sakssok/source-hit';
import { canonicalSakssokSourceUrl } from '@/lib/admin/research/sakssok/source-url-canonical';

function diagnosticMarksUnreadable(diag?: SakssokSourceFetchDiagnostic): boolean {
  if (!diag) return false;
  if (diag.unreadable) return true;
  const note = diag.note?.trim() ?? '';
  return /^HTTP 403\b/i.test(note);
}

export function buildSakssokFactReceipt(input: {
  hits: SakssokSourceHit[];
  dossier: SakssokDossier;
  fetchDiagnostics?: SakssokSourceFetchDiagnostic[];
}): SakssokFactReceipt {
  const claims = [
    ...input.dossier.arguments_for,
    ...input.dossier.arguments_against,
    ...input.dossier.positions,
  ];
  const verified = claims.filter((c) => c.verified).length;
  const flagged = claims.filter((c) => !c.verified || c.flag).length;
  const notes: string[] = [];
  if (input.dossier.missing_counterpart) {
    notes.push(input.dossier.missing_counterpart);
  }
  for (const gap of input.dossier.gaps) notes.push(gap);

  const diagByUrl = new Map<string, SakssokSourceFetchDiagnostic>();
  for (const row of input.fetchDiagnostics ?? []) {
    diagByUrl.set(canonicalSakssokSourceUrl(row.url), row);
  }

  return {
    schema: 'fm-admin-sakssok-fact-receipt-v1',
    sources_used: input.hits.map((hit) => {
      const diag = diagByUrl.get(canonicalSakssokSourceUrl(hit.url));
      const unreadable = Boolean(hit.unreadable || diagnosticMarksUnreadable(diag));
      return {
        title: hit.title,
        url: hit.url,
        domain: hit.domain,
        source_type: hit.sourceType,
        fetched_at: new Date().toISOString(),
        ...(unreadable ? { unreadable: true } : {}),
      };
    }),
    verified_claims: verified,
    flagged_claims: flagged,
    missing_counterpart: Boolean(input.dossier.missing_counterpart),
    notes,
  };
}

export function formatSakssokFactReceipt(receipt: SakssokFactReceipt): string {
  return JSON.stringify(receipt, null, 2);
}

export function formatSakssokFactReceiptSummary(receipt: SakssokFactReceipt): string {
  const lines: string[] = [
    `Faktakvittering: ${receipt.verified_claims} verifiserte påstander, ${receipt.flagged_claims} flagget.`,
    `${receipt.sources_used.length} kilder ble brukt i mappen.`,
  ];
  if (receipt.missing_counterpart) {
    lines.push('Mangler tydelig motpart i kildene.');
  }
  if (receipt.notes.length > 0) {
    lines.push(`Merknader: ${receipt.notes.slice(0, 4).join(' · ')}`);
  }
  const sourceSample = receipt.sources_used
    .slice(0, 6)
    .map((s) => s.title || s.domain || s.url)
    .join('; ');
  if (sourceSample) lines.push(`Eksempler: ${sourceSample}`);
  return lines.join('\n');
}