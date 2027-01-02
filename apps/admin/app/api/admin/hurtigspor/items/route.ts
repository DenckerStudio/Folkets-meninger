import { handleHurtigsporItemsGet } from '@/lib/admin/hurtigspor/api';

export async function GET(): Promise<Response> {
  return handleHurtigsporItemsGet();
}