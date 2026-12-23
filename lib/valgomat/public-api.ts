import { z } from 'zod';
import { ISSUE_STANCES } from '@/lib/stances/types';
import { normalizeValgomatIssueId } from '@/lib/valgomat/issue-id';
import type { EngagedUserStance } from '@/lib/valgomat/alignment';

export const VALGOMAT_PUBLIC_IP_LIMIT = 30;
export const VALGOMAT_PUBLIC_IP_WINDOW_MS = 60_000;

export function valgomatPublicRateLimitKey(ip: string): string {
  const normalized = ip.trim() || 'unknown';
  return `valgomat-public:ip:${normalized}`;
}

const guestStanceRowSchema = z.object({
  stortinget_issue_id: z.string().min(1).max(32),
  stance: z.enum(ISSUE_STANCES),
  title: z.string().max(500).nullable().optional(),
});

export const valgomatPublicComputeBodySchema = z.object({
  stances: z.array(guestStanceRowSchema).min(1).max(40),
});

export type ValgomatPublicComputeBody = z.infer<typeof valgomatPublicComputeBodySchema>;

export function parseValgomatPublicComputeBody(
  raw: unknown,
):
  | { ok: true; stances: EngagedUserStance[] }
  | { ok: false; error: string; status: number } {
  const parsed = valgomatPublicComputeBodySchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: 'Ugyldig forespørsel', status: 400 };
  }

  const stances: EngagedUserStance[] = [];
  const seen = new Set<string>();

  for (const row of parsed.data.stances) {
    if (row.stance !== 'enig' && row.stance !== 'uenig') continue;
    const issueId = normalizeValgomatIssueId(row.stortinget_issue_id);
    if (!issueId || seen.has(issueId)) continue;
    seen.add(issueId);
    stances.push({
      stortinget_issue_id: issueId,
      title: row.title ?? null,
      stance: row.stance,
      updated_at: new Date().toISOString(),
    });
  }

  if (stances.length === 0) {
    return {
      ok: false,
      error: 'Minst én enig/uenig-holdning kreves for partisamsvar',
      status: 400,
    };
  }

  return { ok: true, stances };
}