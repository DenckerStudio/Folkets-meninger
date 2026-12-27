import type {Metadata, Viewport} from 'next';
import './globals.css';
import { AppShell } from '@/components/app-shell';
import { MarketingFooterVisibility } from '@/components/marketing-footer-visibility';
import { ThemeProvider } from '@/components/theme-provider';
import { DASHBOARD_SIDEBAR_INIT_SCRIPT } from '@/lib/dashboard/desktop-sidebar-init-script';
import { THEME_INIT_SCRIPT } from '@/lib/preferences/theme-init-script';
import { Geist } from "next/font/google";
import { cn } from "@/lib/utils";
import { brandSvg } from '@/lib/brand/paths';
import { SITE_NAME, defaultSiteMetadata, getMetadataBase } from '@/lib/seo/metadata';
import { AnalyticsPageView } from '@/components/analytics/analytics-page-view';
import { isAnalyticsEnabled, isUmamiEnabled } from '@/lib/analytics/flags';
import { buildUmamiBeforeSendInline } from '@/lib/analytics/umami-paths';
import { RybbitScript } from '@/lib/analytics/rybbit-script';
import { UmamiScript } from '@/lib/analytics/umami-script';
import { FormbricksProvider } from '@/components/formbricks/formbricks-provider';
import { blogRssPath } from '@/lib/blog/urls';
import { PWA_THEME_COLOR } from '@/lib/pwa/manifest-config';
import { SERVICE_WORKER_REGISTRATION_SCRIPT } from '@/lib/pwa/service-worker-registration-script';
import { rssFeedDiscoveryTitle, sakerRssPath } from '@/lib/rss/feeds';

const geist = Geist({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'optional',
  preload: true,
  adjustFontFallback: true,
});

export const metadata: Metadata = {
  metadataBase: getMetadataBase(),
  applicationName: SITE_NAME,
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '48x48' },
      { url: brandSvg.favicon, type: 'image/svg+xml' },
    ],
    apple: [{ url: '/apple-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  appleWebApp: {
    capable: true,
    title: SITE_NAME,
    statusBarStyle: 'default',
  },
  other: {
    'mobile-web-app-capable': 'yes',
    'apple-mobile-web-app-capable': 'yes',
  },
  ...defaultSiteMetadata(),
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: PWA_THEME_COLOR },
    { media: '(prefers-color-scheme: dark)', color: PWA_THEME_COLOR },
  ],
  colorScheme: 'light dark',
};

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html lang="nb" suppressHydrationWarning className={cn("font-sans", geist.variable)}>
      <head>
        <link
          rel="alternate"
          type="application/rss+xml"
          title={rssFeedDiscoveryTitle('blogg')}
          href={blogRssPath()}
        />
        <link
          rel="alternate"
          type="application/rss+xml"
          title={rssFeedDiscoveryTitle('saker')}
          href={sakerRssPath()}
        />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: DASHBOARD_SIDEBAR_INIT_SCRIPT }} />
        {isUmamiEnabled() ? (
          <script dangerouslySetInnerHTML={{ __html: buildUmamiBeforeSendInline() }} />
        ) : null}
      </head>
      <body className="bg-background text-foreground min-h-screen font-sans" suppressHydrationWarning>
        <ThemeProvider>
          <AppShell marketingFooter={<MarketingFooterVisibility />}>{children}</AppShell>
        </ThemeProvider>
        {isAnalyticsEnabled() ? (
          <>
            <AnalyticsPageView />
            <UmamiScript />
          </>
        ) : null}
        <RybbitScript />
        <FormbricksProvider />
        {process.env.NODE_ENV === 'production' ? (
          <script dangerouslySetInnerHTML={{ __html: SERVICE_WORKER_REGISTRATION_SCRIPT }} />
        ) : null}
      </body>
    </html>
  );
}
