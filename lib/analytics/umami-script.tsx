import Script from 'next/script';
import { isUmamiEnabled } from '@/lib/analytics/flags';

export function UmamiScript() {
  if (!isUmamiEnabled()) {
    return null;
  }

  const websiteId = process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID!.trim();

  return (
    <Script
      id="umami-tracker"
      src="/stats/script.js"
      strategy="afterInteractive"
      data-website-id={websiteId}
      data-host-url="/stats"
      data-do-not-track="true"
      data-exclude-search="true"
      data-exclude-hash="true"
      data-before-send="__fmUmamiBeforeSend"
    />
  );
}