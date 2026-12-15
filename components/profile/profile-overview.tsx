'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Shield } from 'lucide-react';
import { ProfileImpactPanel } from '@/components/profile/profile-impact-panel';
import { ADMIN_URL } from '@/lib/routes';
import type { UserProfileImpact } from '@/lib/profile/user-impact-model';
import { cn } from '@/lib/utils';

type ProfileOverviewProps = {
  showAdminLink?: boolean;
};

export function ProfileOverview({ showAdminLink = false }: ProfileOverviewProps) {
  const [impact, setImpact] = useState<UserProfileImpact | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    fetch('/api/user/impact', { cache: 'no-store' })
      .then((res) => {
        if (!res.ok) {
          setError(true);
          return null;
        }
        return res.json();
      })
      .then((json) => {
        if (json && typeof json === 'object') {
          setImpact(json as UserProfileImpact);
        }
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-4">
      <ProfileImpactPanel impact={impact} loading={loading} error={error} />

      {showAdminLink ? (
        <Link
          href={ADMIN_URL}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            'inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-muted/30 px-4 py-3 text-sm font-medium text-foreground transition-colors',
            'hover:border-brand/40 hover:bg-muted/50',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2',
          )}
        >
          <Shield className="h-4 w-4 text-brand" aria-hidden />
          Åpne admin-hub
        </Link>
      ) : null}
    </div>
  );
}