import { E2E_NYHETSBREV_DRAFT } from '@/lib/admin/nyhetsbrev/e2e-fixtures';

export const e2eNyhetsbrevState = {
  updatedAt: E2E_NYHETSBREV_DRAFT.updatedAt,
};

export function bumpE2eNyhetsbrevUpdatedAt(): string {
  e2eNyhetsbrevState.updatedAt = new Date().toISOString();
  return e2eNyhetsbrevState.updatedAt;
}