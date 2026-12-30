import { notifyAdmin } from '@/lib/admin/notifications/notify';
import { verifyInternalAdminNotifyAuth } from '@/lib/admin/notifications/internal-notify-auth';
import { notifyAdminInputSchema } from '@/lib/admin/notifications/types';

export type InternalNotifyPostResult = {
  status: number;
  body: Record<string, unknown>;
};

export async function handleInternalAdminNotifyPost(
  request: Request,
  notifyFn: typeof notifyAdmin = notifyAdmin,
): Promise<InternalNotifyPostResult> {
  const auth = verifyInternalAdminNotifyAuth(request);
  if (!auth.ok) {
    return { status: auth.status, body: { error: auth.error } };
  }

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return { status: 400, body: { error: 'Ugyldig JSON' } };
  }

  const parsed = notifyAdminInputSchema.safeParse(json);
  if (!parsed.success) {
    return {
      status: 400,
      body: { error: 'Ugyldig innhold', details: parsed.error.flatten() },
    };
  }

  const notification = await notifyFn(parsed.data);
  return {
    status: 201,
    body: { id: notification.id, created_at: notification.created_at },
  };
}