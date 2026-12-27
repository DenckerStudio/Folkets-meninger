import 'server-only';

import { randomBytes } from 'node:crypto';

import {
  formbricksManagementRequest,
  resolveFormbricksManagementConfig,
  type FormbricksFetchFn,
} from '@/lib/admin/formbricks/management-http';
import { isFormbricksE2eMode } from '@/lib/admin/formbricks/e2e-mode';
import type { FormbricksSurveyStatus } from '@/lib/admin/formbricks/types';

export type CreateFormbricksSurveyDraftInput = {
  name: string;
  openTextHeadline?: string;
  type?: 'app' | 'link';
};

export type FormbricksMutationResult =
  | { ok: true; surveyId: string; status: string }
  | { ok: false; status: number; error: string; unsupported?: boolean };

function formbricksLocalId(): string {
  return randomBytes(12).toString('hex').slice(0, 24);
}

const STATUS_ACTIONS: Record<
  'start' | 'pause' | 'complete',
  { next: FormbricksSurveyStatus; confirmCopy: string }
> = {
  start: { next: 'inProgress', confirmCopy: 'Undersøkelsen blir synlig for besøkende.' },
  pause: { next: 'paused', confirmCopy: 'Nye svar samles ikke inn før undersøkelsen startes igjen.' },
  complete: {
    next: 'completed',
    confirmCopy: 'Undersøkelsen avsluttes. Eksisterende svar beholdes.',
  },
};

export function resolveFormbricksStatusAction(
  action: string,
): (typeof STATUS_ACTIONS)[keyof typeof STATUS_ACTIONS] | null {
  if (action === 'start' || action === 'pause' || action === 'complete') {
    return STATUS_ACTIONS[action];
  }
  return null;
}

export async function createFormbricksSurveyDraft(
  input: CreateFormbricksSurveyDraftInput,
  options?: { fetchImpl?: FormbricksFetchFn },
): Promise<FormbricksMutationResult> {
  if (isFormbricksE2eMode()) {
    const name = input.name.trim();
    if (name.length < 2) {
      return { ok: false, status: 400, error: 'Navnet må ha minst to tegn' };
    }
    return {
      ok: true,
      surveyId: `e2e-created-${Date.now().toString(36)}`,
      status: 'draft',
    };
  }

  const config = resolveFormbricksManagementConfig();
  if (!config) {
    return { ok: false, status: 503, error: 'Formbricks er ikke konfigurert' };
  }
  if (!config.workspaceId) {
    return {
      ok: false,
      status: 503,
      unsupported: true,
      error:
        'Kan ikke opprette undersøkelse uten workspace-ID. Sett FORMBRICKS_WORKSPACE_ID eller FORMBRICKS_ENVIRONMENT_ID, eller opprett i Formbricks.',
    };
  }

  const name = input.name.trim().slice(0, 120);
  if (name.length < 2) {
    return { ok: false, status: 400, error: 'Navnet må ha minst to tegn' };
  }

  const questionId = formbricksLocalId();
  const endingId = formbricksLocalId();
  const headline = (input.openTextHeadline?.trim() || 'Hva lurer du på?').slice(0, 200);
  const surveyType = input.type === 'link' ? 'link' : 'app';

  const body = {
    name,
    status: 'draft',
    type: surveyType,
    workspaceId: config.workspaceId,
    questions: [
      {
        id: questionId,
        type: 'openText',
        headline: { default: headline },
        subheader: { default: 'Svaret brukes kun til redaksjonell innsikt.' },
        required: false,
        inputType: 'text',
        placeholder: { default: 'Skriv her …' },
      },
    ],
    endings: [
      {
        id: endingId,
        type: 'endScreen',
        headline: { default: 'Takk for tilbakemeldingen!' },
        subheader: { default: 'Svaret ditt hjelper redaksjonen å forstå hva folk lurer på.' },
      },
    ],
    welcomeCard: {
      enabled: true,
      headline: { default: 'Et kjapt spørsmål' },
      html: { default: '<p>Tilbakemeldingen din er anonym.</p>' },
    },
    hiddenFields: { enabled: false, fieldIds: [] },
    languages: [],
    triggers: [],
  };

  const result = await formbricksManagementRequest('/api/v1/management/surveys', {
    method: 'POST',
    body,
    apiKey: config.apiKey,
    appUrl: config.appUrl,
    fetchImpl: options?.fetchImpl,
  });

  if (!result.ok) {
    const unsupported = result.error.status === 404 || result.error.status === 405;
    return {
      ok: false,
      status: result.error.status || 502,
      unsupported,
      error: result.error.message,
    };
  }

  const data =
    result.data && typeof result.data === 'object' && 'data' in result.data
      ? (result.data as { data?: unknown }).data
      : result.data;
  const surveyId =
    data && typeof data === 'object' && typeof (data as { id?: unknown }).id === 'string'
      ? (data as { id: string }).id
      : '';
  if (!surveyId) {
    return { ok: false, status: 502, error: 'Formbricks returnerte ikke survey-ID' };
  }

  return { ok: true, surveyId, status: 'draft' };
}

export async function updateFormbricksSurveyStatus(args: {
  surveyId: string;
  action: 'start' | 'pause' | 'complete';
  fetchImpl?: FormbricksFetchFn;
}): Promise<FormbricksMutationResult> {
  if (isFormbricksE2eMode()) {
    const resolved = resolveFormbricksStatusAction(args.action);
    if (!resolved) {
      return { ok: false, status: 400, error: 'Ugyldig handling' };
    }
    return { ok: true, surveyId: args.surveyId, status: resolved.next };
  }

  const resolved = resolveFormbricksStatusAction(args.action);
  if (!resolved) {
    return { ok: false, status: 400, error: 'Ugyldig handling' };
  }

  const config = resolveFormbricksManagementConfig();
  if (!config) {
    return { ok: false, status: 503, error: 'Formbricks er ikke konfigurert' };
  }

  const path = `/api/v1/management/surveys/${encodeURIComponent(args.surveyId)}`;
  const result = await formbricksManagementRequest(path, {
    method: 'PUT',
    body: { status: resolved.next },
    apiKey: config.apiKey,
    appUrl: config.appUrl,
    fetchImpl: args.fetchImpl,
  });

  if (!result.ok) {
    const unsupported = result.error.status === 404 || result.error.status === 405;
    return {
      ok: false,
      status: result.error.status || 502,
      unsupported,
      error: result.error.message,
    };
  }

  return { ok: true, surveyId: args.surveyId, status: resolved.next };
}