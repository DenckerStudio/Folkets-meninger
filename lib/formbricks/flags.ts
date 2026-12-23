import {
  getFormbricksPublicEnvironmentId,
  getFormbricksPublicWorkspaceId,
} from '@/lib/formbricks/public-config';

/** True when the public Formbricks workspace/environment id is configured. */
export function isFormbricksEnabled(): boolean {
  return Boolean(getFormbricksPublicWorkspaceId() || getFormbricksPublicEnvironmentId());
}