type UnreadCountDeps = {
  currentUserId: () => Promise<string | null>;
  countUnread: (userId: string) => Promise<{ count: number | null; error: unknown }>;
};

const headers = { 'Cache-Control': 'private, no-store' };

/** An unavailable read is not evidence of zero unread notifications. */
export function unavailableUnreadCount() {
  return Response.json({ error: 'Kunne ikke hente antall uleste varsler' }, { status: 503, headers });
}

/** Preserve the guest count contract. Only a verified, nonnegative exact count is successful. */
export async function unreadCountResponse(deps: UnreadCountDeps) {
  try {
    const userId = await deps.currentUserId();
    if (!userId) return Response.json({ count: 0 }, { headers });
    const { count, error } = await deps.countUnread(userId);
    if (error || count === null || !Number.isSafeInteger(count) || count < 0) return unavailableUnreadCount();
    return Response.json({ count }, { headers });
  } catch {
    return unavailableUnreadCount();
  }
}
