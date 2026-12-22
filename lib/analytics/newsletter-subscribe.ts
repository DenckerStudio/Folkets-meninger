declare global {
  interface Window {
    umami?: {
      track?: (event: string, data?: Record<string, string>) => void;
    };
  }
}

export function trackNewsletterSubscribe(source: string): void {
  if (typeof window === 'undefined') return;
  const umami = window.umami;
  umami?.track?.('newsletter_subscribe', { source });
}