import type {Metadata, Viewport} from 'next';
import './globals.css';
import { AppShell } from '@/components/app-shell';
import { GuestNavVisibilityProvider } from '@/components/guest-nav-visibility-provider';
import { ThemeProvider } from '@/components/theme-provider';
import { loadGuestHiddenNavHrefs } from '@/lib/public-pages/guest-nav-visibility';
import { THEME_INIT_SCRIPT } from '@/lib/preferences/theme-init-script';
import { Geist } from "next/font/google";
import { cn } from "@/lib/utils";
import { SITE_NAME, defaultSiteMetadata, getMetadataBase } from '@/lib/seo/metadata';
import { AnalyticsPageView } from '@/components/analytics/analytics-page-view';
import { isAnalyticsEnabled } from '@/lib/analytics/flags';
import { UmamiScript } from '@/lib/analytics/umami-script';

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
  ...defaultSiteMetadata(),
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default async function RootLayout({children}: {children: React.ReactNode}) {
  const guestHiddenNavHrefs = await loadGuestHiddenNavHrefs();

  return (
    <html lang="nb" suppressHydrationWarning className={cn("font-sans", geist.variable)}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="bg-background text-foreground min-h-screen font-sans" suppressHydrationWarning>
        <ThemeProvider>
          <GuestNavVisibilityProvider hiddenHrefs={guestHiddenNavHrefs}>
            <AppShell>{children}</AppShell>
          </GuestNavVisibilityProvider>
        </ThemeProvider>
        {isAnalyticsEnabled() ? (
          <>
            <AnalyticsPageView />
            <UmamiScript />
          </>
        ) : null}
      </body>
    </html>
  );
}
