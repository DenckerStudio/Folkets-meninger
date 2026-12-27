import 'server-only';

import { runSomeMotorGeneration } from '@/lib/admin/publishing-studio/some-motor/run';
import {
  handleSomeMotorOpsGeneratePost as handleSomeMotorOpsGeneratePostCore,
  type SomeMotorOpsGenerateDeps,
  type SomeMotorOpsGenerateResult,
  type SomeMotorOpsScope,
} from '@/lib/admin/publishing-studio/some-motor/ops-generate-core';

export type { SomeMotorOpsGenerateResult, SomeMotorOpsScope };

export const someMotorOpsGenerateDeps: SomeMotorOpsGenerateDeps = {
  runSomeMotor: runSomeMotorGeneration,
};

export async function handleSomeMotorOpsGeneratePost(
  request: Request,
  hooks: { after?: (fn: () => void | Promise<void>) => void } = {},
): Promise<SomeMotorOpsGenerateResult> {
  return handleSomeMotorOpsGeneratePostCore(request, hooks, someMotorOpsGenerateDeps);
}