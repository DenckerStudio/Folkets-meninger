import { validateAdminToolUrl } from '@/lib/admin/ops-tools/validate-admin-tool-url';

function env(name: string): string {
  return process.env[name]?.trim() ?? '';
}

export function resolveListmonkApiBase(): string | null {
  return validateAdminToolUrl(env('LISTMONK_API_URL')) ?? validateAdminToolUrl(env('LISTMONK_ADMIN_URL'));
}

export function resolveListmonkAdminBase(): string | null {
  return validateAdminToolUrl(env('LISTMONK_ADMIN_URL')) ?? resolveListmonkApiBase();
}

export function resolveListmonkAuthHeader(): string | null {
  const rawKey = env('LISTMONK_API_KEY');
  if (!rawKey) return null;
  if (rawKey.includes(':')) {
    return `token ${rawKey}`;
  }
  const user = env('LISTMONK_API_USER') || 'api';
  return `token ${user}:${rawKey}`;
}

export function isListmonkCalendarConfigured(): boolean {
  return Boolean(resolveListmonkApiBase() && resolveListmonkAuthHeader());
}

export function resolvePostizApiBase(): string | null {
  const explicit = validateAdminToolUrl(env('POSTIZ_API_URL'));
  if (explicit) return explicit.replace(/\/+$/, '');
  const admin = validateAdminToolUrl(env('POSTIZ_ADMIN_URL'));
  if (!admin) return null;
  return `${admin.replace(/\/+$/, '')}/public/v1`;
}

export function resolvePostizAdminBase(): string | null {
  const fromAdmin = validateAdminToolUrl(env('POSTIZ_ADMIN_URL'));
  if (fromAdmin) return fromAdmin;
  const api = resolvePostizApiBase();
  return api ? api.replace(/\/public\/v1$/, '') : null;
}

export function resolvePostizAuthHeader(): string | null {
  const key = env('POSTIZ_API_KEY');
  return key ? key : null;
}

export function isPostizCalendarConfigured(): boolean {
  return Boolean(resolvePostizApiBase() && resolvePostizAuthHeader());
}

export function listmonkCampaignAdminUrl(campaignId: number | string): string | null {
  const base = resolveListmonkAdminBase();
  if (!base) return null;
  return `${base.replace(/\/+$/, '')}/admin/campaigns/${encodeURIComponent(String(campaignId))}`;
}

export function postizPostAdminUrl(postId: string): string | null {
  const base = resolvePostizAdminBase();
  if (!base) return null;
  return `${base.replace(/\/+$/, '')}/posts/${encodeURIComponent(postId)}`;
}