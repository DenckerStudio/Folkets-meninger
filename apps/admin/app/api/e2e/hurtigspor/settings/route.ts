import { isHurtigsporE2eMode } from '@/lib/admin/hurtigspor/e2e-mode';

export async function PATCH(): Promise<Response> {
  if (!isHurtigsporE2eMode()) {
    return Response.json({ error: 'E2E ikke aktivert' }, { status: 404 });
  }
  return Response.json({ settings: { shadowMode: true, killSwitch: true } });
}