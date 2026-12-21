import * as Sentry from '@sentry/nextjs';
import { glitchtipInitOptions } from '@/lib/glitchtip/sentry-options';

const dsn = process.env.GLITCHTIP_DSN?.trim();
if (dsn) {
  Sentry.init(glitchtipInitOptions(dsn));
}