import {
  getFormbricksPublicEnvironmentId,
  getFormbricksPublicWorkspaceId,
} from '@/lib/formbricks/public-config';

/** True when the public Formbricks workspace/environment id is configured. */
export function isFormbricksEnabled(): boolean {
  return Boolean(getFormbricksPublicWorkspaceId() || getFormbricksPublicEnvironmentId());
}

/** Samtykke-UI og fase-1-E2E (inline-blokker) uten levende workspace. */
export function isFormbricksConsentAndPhase1UiEnabled(): boolean {
  return isFormbricksEnabled() || process.env.NEXT_PUBLIC_FM_FORMBRICKS_PHASE1_E2E === '1';
}