import { validateAdminToolUrl } from '@/lib/admin/ops-tools/validate-admin-tool-url';
import {
  resolvePostizApiBase,
  resolvePostizAuthHeader,
} from '@/lib/admin/redaksjonell-kalender/channel-env';

export type PublishingStudioCapabilities = {
  some: {
    postizAdminUrl: string | null;
    postizSyncAvailable: boolean;
    channels: readonly string[];
  };
  newsletter: {
    listmonkAdminUrl: string | null;
    listmonkSyncAvailable: boolean;
  };
  storageReady: boolean;
};

function env(name: string): string | undefined {
  return process.env[name]?.trim() || undefined;
}

export function loadPublishingStudioCapabilities(): PublishingStudioCapabilities {
  const postizAdminUrl = validateAdminToolUrl(env('POSTIZ_ADMIN_URL'));
  const listmonkAdminUrl = validateAdminToolUrl(env('LISTMONK_ADMIN_URL'));

  const listmonkApiKey = env('LISTMONK_API_KEY');
  const listmonkApiBase = validateAdminToolUrl(env('LISTMONK_API_URL')) ?? listmonkAdminUrl;

  return {
    some: {
      postizAdminUrl,
      postizSyncAvailable: Boolean(resolvePostizApiBase() && resolvePostizAuthHeader()),
      channels: ['x', 'bluesky', 'facebook', 'linkedin'],
    },
    newsletter: {
      listmonkAdminUrl,
      listmonkSyncAvailable: Boolean(listmonkApiKey && listmonkApiBase),
    },
    storageReady: Boolean(env('SUPABASE_SERVICE_ROLE_KEY')),
  };
}