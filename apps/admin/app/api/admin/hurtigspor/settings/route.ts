import { handleHurtigsporSettingsPatch } from '@/lib/admin/hurtigspor/api';

export async function PATCH(request: Request): Promise<Response> {
  return handleHurtigsporSettingsPatch(request);
}