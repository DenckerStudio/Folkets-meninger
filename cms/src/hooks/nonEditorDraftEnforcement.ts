import type {
  CollectionBeforeChangeHook,
  CollectionBeforeOperationHook,
  CollectionBeforeValidateHook,
} from 'payload';
import { APIError } from 'payload';
import { canWriteContent, isEditor, isReader, type UserLike } from '@/access/roles';
import type { PayloadRequest } from 'payload';
import { REVIEW_INTEREST_ONLY_CONTEXT } from '@/lib/reviewInterestFields';

type DraftableData = Record<string, unknown>;

export function isReviewInterestOnlyRequest(req: PayloadRequest): boolean {
  const context = req.context as Record<string, unknown> | undefined;
  return context?.[REVIEW_INTEREST_ONLY_CONTEXT] === true;
}

export function isNonEditorContentWriter(req: PayloadRequest): boolean {
  const user = req.user as UserLike;
  if (!user) return false;
  if (isReader(user)) return false;
  return canWriteContent(user) && !isEditor(user);
}

/** Force draft-only document shape for agent (and other non-editor) API writes. */
export function applyNonEditorDraftConstraints(data: DraftableData): DraftableData {
  data._status = 'draft';
  data.featured = false;
  delete data.publishedAt;
  if (data.review && typeof data.review === 'object') {
    data.review = { ...(data.review as DraftableData), state: 'ny' };
  }
  return data;
}

/**
 * Payload 3 only sets `isSavingDraft` when the REST `draft=true` query flag is set.
 * Body `_status: 'draft'` alone is not enough — publish creates can still persist `published`.
 */
export const enforceDraftQueryForNonEditors: CollectionBeforeOperationHook = ({
  args,
  operation,
  req,
}) => {
  if (operation !== 'create' && operation !== 'update') {
    return args;
  }
  if (!isNonEditorContentWriter(req)) {
    return args;
  }

  return {
    ...args,
    draft: true,
    publishAllLocales: false,
    unpublishAllLocales: false,
  };
};

export function constrainNonEditorAgentWrite(
  data: DraftableData,
  req: PayloadRequest,
  mode: 'validate' | 'change',
): DraftableData {
  if (isReviewInterestOnlyRequest(req)) {
    if (data._status === 'published') {
      if (mode === 'validate') {
        throw new APIError('Agenter kan ikke publisere innlegg via API', 403);
      }
      data._status = 'draft';
    }
    return data;
  }

  if (data._status === 'published' && mode === 'validate') {
    throw new APIError('Agenter kan ikke publisere innlegg via API', 403);
  }

  return applyNonEditorDraftConstraints(data);
}

export const enforceDraftDataBeforeValidate: CollectionBeforeValidateHook = ({ data, req }) => {
  if (!data || typeof data !== 'object') return data;
  if (!isNonEditorContentWriter(req)) return data;
  return constrainNonEditorAgentWrite(data as DraftableData, req, 'validate');
};

export const enforceDraftDataBeforeChange: CollectionBeforeChangeHook = ({ data, req }) => {
  if (!data || typeof data !== 'object') return data;
  if (!isNonEditorContentWriter(req)) return data;
  return constrainNonEditorAgentWrite(data as DraftableData, req, 'change');
};
