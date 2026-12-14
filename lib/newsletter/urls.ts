import { absoluteUrl } from '@/lib/seo/metadata';
import { routes } from '@/lib/routes';

export function newsletterConfirmApiUrl(token: string): string {
  return absoluteUrl(`${routes.newsletterConfirmApi}?token=${encodeURIComponent(token)}`);
}

export function newsletterUnsubscribeApiUrl(token: string): string {
  return absoluteUrl(`${routes.newsletterUnsubscribeApi}?token=${encodeURIComponent(token)}`);
}