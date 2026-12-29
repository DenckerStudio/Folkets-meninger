import type { SomeDraftRow } from '@/lib/admin/publishing-studio/service';
import { resolveSomeCaseKey } from '@/lib/admin/publishing-studio/some-motor/case-key';
import { milestoneFromGenerationFingerprint } from '@/lib/admin/publishing-studio/some-motor/sak-milestone';

const ISSUE_ID_RE = /\b(\d{5,6})\b/;

export function extractIssueIdFromDraft(
  draft: Pick<SomeDraftRow, 'relatedKind' | 'relatedId' | 'generationFingerprint' | 'internalFactReceipt' | 'linkUrl'>,
  blogSlugToIssueId?: ReadonlyMap<string, string>,
): string | null {
  if (draft.relatedKind === 'blog' && draft.relatedId?.trim()) {
    const slug = draft.relatedId.trim();
    const mapped = blogSlugToIssueId?.get(slug);
    if (mapped) return mapped;
    const slugTail = /-(\d{5,6})$/.exec(slug);
    if (slugTail?.[1]) return slugTail[1];
    const receipt = draft.internalFactReceipt ?? {};
    const relatedSak = receipt.relatedSakId ?? receipt.issueId;
    if (typeof relatedSak === 'string' && /^\d{4,}$/.test(relatedSak.trim())) {
      return relatedSak.trim();
    }
  }

  if (draft.relatedKind === 'sak' && draft.relatedId?.trim()) {
    const id = draft.relatedId.trim();
    if (/^\d{4,}$/.test(id)) return id;
  }

  const fp = draft.generationFingerprint?.trim() ?? '';
  const fpMatch = /^sak:(\d{4,}):/.exec(fp);
  if (fpMatch?.[1]) return fpMatch[1];

  const receipt = draft.internalFactReceipt ?? {};
  const sources = Array.isArray(receipt.sources) ? receipt.sources : [];
  for (const src of sources) {
    if (!src || typeof src !== 'object') continue;
    const url = (src as { url?: string }).url;
    if (typeof url !== 'string') continue;
    const dash = /\/dashboard\/sak\/(\d{4,})/i.exec(url);
    if (dash?.[1]) return dash[1];
    const pub = /\/saker\/(\d{4,})/i.exec(url);
    if (pub?.[1]) return pub[1];
  }

  const link = draft.linkUrl?.trim() ?? '';
  const linkDash = /\/dashboard\/sak\/(\d{4,})/i.exec(link);
  if (linkDash?.[1]) return linkDash[1];
  const linkPub = /\/saker\/(\d{4,})/i.exec(link);
  if (linkPub?.[1]) return linkPub[1];

  const sakMilestone = typeof receipt.sakMilestone === 'string' ? receipt.sakMilestone : '';
  const m = milestoneFromGenerationFingerprint(fp || (sakMilestone ? `sak:x:${sakMilestone}:x` : ''));
  if (fpMatch) return fpMatch[1];

  void m;
  return null;
}

export function resolveCanonicalCaseKey(
  draft: Pick<
    SomeDraftRow,
    'relatedKind' | 'relatedId' | 'generationFingerprint' | 'internalFactReceipt' | 'linkUrl' | 'caseKey'
  >,
  blogSlugToIssueId?: ReadonlyMap<string, string>,
): string | null {
  const issueId = extractIssueIdFromDraft(draft, blogSlugToIssueId);
  if (issueId) return `sak:${issueId}`;
  return (
    draft.caseKey?.trim() ??
    resolveSomeCaseKey({
      relatedKind: draft.relatedKind,
      relatedId: draft.relatedId,
      issueId,
    })
  );
}

/** Kun samme sak på samme kanal (f.eks. to X-utkast eller blogg+sak på X). X + Bluesky er OK. */
export function buildCaseDedupIndex(
  drafts: SomeDraftRow[],
  blogSlugToIssueId?: ReadonlyMap<string, string>,
): {
  duplicateChannelKeys: Set<string>;
} {
  const perCanonicalChannel = new Map<string, number>();

  for (const draft of drafts) {
    if (draft.workflowStatus === 'avvist') continue;
    const key = resolveCanonicalCaseKey(draft, blogSlugToIssueId);
    if (!key) continue;
    const chKey = `${key}|${draft.channel}`;
    perCanonicalChannel.set(chKey, (perCanonicalChannel.get(chKey) ?? 0) + 1);
  }

  const duplicateChannelKeys = new Set(
    [...perCanonicalChannel.entries()].filter(([, n]) => n > 1).map(([k]) => k),
  );

  return { duplicateChannelKeys };
}

export function buildPublishedCaseKeysByChannel(
  drafts: SomeDraftRow[],
  jobChannels: Array<{ caseKey: string; channel: string; status: string }>,
): Set<string> {
  const out = new Set<string>();

  for (const row of jobChannels) {
    if (row.status === 'published' || row.status === 'scheduled') {
      out.add(`${row.channel}:${row.caseKey}`);
    }
  }

  /** Utkast med Postiz-ref og godkjent status behandles som allerede sendt til kanal. */
  for (const draft of drafts) {
    if (!draft.postizDraftRef?.trim()) continue;
    const key = resolveCanonicalCaseKey(draft);
    if (!key) continue;
    if (draft.workflowStatus === 'godkjent' || draft.workflowStatus === 'scheduled') {
      out.add(`${draft.channel}:${key}`);
    }
  }

  return out;
}