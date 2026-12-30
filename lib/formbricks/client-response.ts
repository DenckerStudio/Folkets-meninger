'use client';

import {
  prepareFormbricksInlineFreeTextForSubmit,
  sanitizeUrlForFormbricksMeta,
} from '@/lib/formbricks/meta-url';
import {
  getFormbricksPublicAppUrl,
  getFormbricksPublicEnvironmentId,
  getFormbricksPublicWorkspaceId,
} from '@/lib/formbricks/public-config';

export type FormbricksClientResponsePayload = {
  surveyId: string;
  data: Record<string, string>;
  finished?: boolean;
  meta?: {
    source?: string;
    url?: string;
  };
};

function sanitizeResponseData(data: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(data)) {
    if (typeof value !== 'string') continue;
    out[key] = prepareFormbricksInlineFreeTextForSubmit(value);
  }
  return out;
}

export async function submitFormbricksClientResponse(
  payload: FormbricksClientResponsePayload,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const workspaceId = getFormbricksPublicWorkspaceId() || getFormbricksPublicEnvironmentId();
  const appUrl = getFormbricksPublicAppUrl();
  if (!workspaceId || !payload.surveyId.trim()) {
    return { ok: false, error: 'Formbricks er ikke konfigurert' };
  }

  const url = `${appUrl.replace(/\/+$/, '')}/api/v1/client/${encodeURIComponent(workspaceId)}/responses`;

  if (process.env.NEXT_PUBLIC_FM_FORMBRICKS_PHASE1_E2E === '1') {
    return { ok: true };
  }

  const pageUrl =
    sanitizeUrlForFormbricksMeta(
      payload.meta?.url ?? (typeof window !== 'undefined' ? window.location.href : undefined),
    ) ?? undefined;

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        surveyId: payload.surveyId,
        data: sanitizeResponseData(payload.data),
        finished: payload.finished ?? true,
        meta: {
          source: payload.meta?.source ?? 'folkets-meninger-inline',
          url: pageUrl,
        },
      }),
    });
    if (!res.ok) {
      return { ok: false, error: 'Kunne ikke sende tilbakemeldingen' };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Kunne ikke sende tilbakemeldingen' };
  }
}

export async function createFormbricksDisplay(surveyId: string): Promise<void> {
  const workspaceId = getFormbricksPublicWorkspaceId() || getFormbricksPublicEnvironmentId();
  const appUrl = getFormbricksPublicAppUrl();
  if (!workspaceId || !surveyId.trim() || process.env.NEXT_PUBLIC_FM_FORMBRICKS_PHASE1_E2E === '1') {
    return;
  }

  const url = `${appUrl.replace(/\/+$/, '')}/api/v1/client/${encodeURIComponent(workspaceId)}/displays`;
  try {
    await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ surveyId }),
    });
  } catch {
    // display is best-effort
  }
}