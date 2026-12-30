'use client';

import { useEffect } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { setFormbricksSuppression } from '@/lib/formbricks/suppression';
import { useAuth } from '@/hooks/use-auth';

export function FormbricksSuppressionHost() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { loading } = useAuth();
  const onLoginRoute = pathname.startsWith('/auth');
  const checkoutQuery = searchParams.get('checkout');

  useEffect(() => {
    setFormbricksSuppression({
      login: onLoginRoute || loading,
      onboarding: pathname.startsWith('/auth/onboarding'),
      payment:
        checkoutQuery === 'success' ||
        checkoutQuery === 'cancelled' ||
        pathname === '/stott',
    });
  }, [onLoginRoute, loading, pathname, checkoutQuery]);

  return null;
}