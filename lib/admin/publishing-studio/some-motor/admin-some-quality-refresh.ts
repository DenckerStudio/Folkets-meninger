import type { SomeDraftRow } from '@/lib/admin/publishing-studio/service';
import type { SomeDraftQualityContext } from '@/lib/admin/publishing-studio/some-quality-storage';
import { rebuildSomeDraftQualityFields } from '@/lib/admin/publishing-studio/some-motor/some-draft-refresh';
import {
  createSomeDraftQualityEnvironment,
  type SomeDraftQualityEnvironment,
} from '@/lib/admin/publishing-studio/some-motor/some-draft-source-loader';

export type SomeDraftQualityRefreshPatch = {
  case_key: string | null;
  thread_parts: Array<{ partIndex: number; bodyText: string }>;
  quality_gate: Record<string, unknown>;
  body_text: string;
};

export async function prepareAdminSomeQualityRefresh(
  options?: { cmsDir?: string },
): Promise<{
  environment: SomeDraftQualityEnvironment;
}> {
  const environment = await createSomeDraftQualityEnvironment(options);
  return { environment };
}

export function buildSomeDraftQualityContext(
  drafts: SomeDraftRow[],
  environment: SomeDraftQualityEnvironment,
  jobChannelRows: SomeDraftQualityContext['jobChannelRows'] = [],
): SomeDraftQualityContext {
  return {
    allDrafts: drafts,
    jobChannelRows,
    blogSlugToIssueId: environment.blogSlugToIssueId,
  };
}

export async function refreshSomeDraftQualityFields(
  draft: SomeDraftRow,
  context: SomeDraftQualityContext,
  environment: SomeDraftQualityEnvironment,
): Promise<SomeDraftQualityRefreshPatch | null> {
  const fields = await rebuildSomeDraftQualityFields(draft, context, {
    environment,
    regenerateThread: true,
  });
  if (!fields) return null;
  return {
    case_key: fields.case_key,
    thread_parts: fields.thread_parts,
    quality_gate: fields.quality_gate,
    body_text: fields.body_text,
  };
}