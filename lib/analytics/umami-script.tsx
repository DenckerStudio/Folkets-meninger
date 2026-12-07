import Script from 'next/script';
import { buildUmamiBeforeSendInline } from '@/lib/analytics/umami-paths';
import { isUmamiEnabled } from '@/lib/analytics/flags';

export function UmamiScript() {
  if (!isUmamiEnabled()) {
    return null;
  }

  const websiteId = process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID!.trim();

  const loader = `${buildUmamiBeforeSendInline()}(function(){var s=document.createElement("script");s.src="/stats/script.js";s.defer=true;s.setAttribute("data-website-id",${JSON.stringify(websiteId)});s.setAttribute("data-host-url","/stats");s.setAttribute("data-do-not-track","true");s.setAttribute("data-exclude-search","true");s.setAttribute("data-exclude-hash","true");s.setAttribute("data-before-send","__fmUmamiBeforeSend");document.head.appendChild(s);})();`;

  return <Script id="umami-loader" strategy="afterInteractive" dangerouslySetInnerHTML={{ __html: loader }} />;
}