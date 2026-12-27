export type FormbricksRpcErrorCode =
  | 'formbricks_not_found'
  | 'formbricks_not_pending'
  | 'formbricks_concurrent_update'
  | 'formbricks_invalid_question'
  | 'formbricks_question_too_long'
  | 'formbricks_invalid_headline'
  | 'formbricks_invalid_summary'
  | 'formbricks_invalid_admin';

export function mapFormbricksRpcError(error: unknown): { status: number; error: string } {
  const message =
    error && typeof error === 'object' && 'message' in error
      ? String((error as { message?: unknown }).message ?? '')
      : error instanceof Error
        ? error.message
        : '';

  if (message.includes('formbricks_not_found')) {
    return { status: 404, error: 'Fant ikke ventende forslag' };
  }
  if (message.includes('formbricks_not_pending') || message.includes('formbricks_concurrent_update')) {
    return { status: 409, error: 'Forslaget er allerede behandlet' };
  }
  if (message.includes('formbricks_question_too_long')) {
    return { status: 400, error: 'Avstemningsspørsmålet kan være maks 130 tegn' };
  }
  if (message.includes('formbricks_invalid_question')) {
    return { status: 400, error: 'Avstemningsspørsmålet må fylles ut' };
  }
  if (message.includes('formbricks_invalid_headline')) {
    return { status: 400, error: 'Tema-tittel må fylles ut' };
  }
  if (message.includes('formbricks_invalid_summary')) {
    return { status: 400, error: 'Sammendrag må fylles ut' };
  }

  return { status: 500, error: 'Kunne ikke oppdatere forslaget' };
}