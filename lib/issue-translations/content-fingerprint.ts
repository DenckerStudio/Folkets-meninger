import { createHash } from 'node:crypto';

/** Speiler `public.issue_translation_content_fingerprint` (chr(30)-separator). Kun for tester. */
export function issueTranslationContentFingerprint(
  title: string | null | undefined,
  summary: string | null | undefined,
): string {
  const t = title?.trim() ?? '';
  const s = summary?.trim() ?? '';
  return createHash('sha256').update(`${t}\x1e${s}`).digest('hex');
}

/** Avvist innhold skal ikke tilbake i kø før teksten endres. */
export function translationRejectionStillApplies(
  rejectedFingerprint: string | null | undefined,
  title: string | null | undefined,
  summary: string | null | undefined,
): boolean {
  if (!rejectedFingerprint?.trim()) return false;
  return issueTranslationContentFingerprint(title, summary) === rejectedFingerprint.trim();
}