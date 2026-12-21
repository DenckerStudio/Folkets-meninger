import * as Sentry from '@sentry/nextjs';
import { glitchtipInitOptions } from '@/lib/glitchtip/sentry-options';

const dsn = process.env.NEXT_PUBLIC_GLITCHTIP_DSN?.trim();
if (dsn) {
  Sentry.init({
    ...glitchtipInitOptions(dsn),
    tunnel: '/api/glitchtip-tunnel',
  });
}

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;