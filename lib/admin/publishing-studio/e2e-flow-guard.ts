import { isPublishingStudioFlowE2eMode } from '@/lib/admin/publishing-studio/e2e-flow-mode';

export function assertPublishingStudioFlowE2eApi(): Response | null {
  if (!isPublishingStudioFlowE2eMode()) {
    return new Response(JSON.stringify({ error: 'E2E-flow er ikke aktivert.' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  return null;
}