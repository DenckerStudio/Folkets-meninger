import type { Metadata, Viewport } from 'next';
import './globals.css';
import { AdminPublicSiteLinksProvider } from '@/admin-components/admin-public-site-links-provider';
import { ThemeProvider } from '@/components/theme-provider';
import { THEME_INIT_SCRIPT } from '@/lib/preferences/theme-init-script';
import { Geist } from 'next/font/google';
import { cn } from '@/lib/utils';
import { AdminPwaRegister } from '@/admin-components/admin-notifications/admin-pwa-register';

const geist = Geist({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'optional',
  preload: true,
  adjustFontFallback: true,
});

export const metadata: Metadata = {
  title: 'Admin — Folkets Meninger',
  robots: { index: false, follow: false },
  applicationName: 'FM Admin',
  appleWebApp: {
    capable: true,
    title: 'FM Admin',
    statusBarStyle: 'default',
  },
  icons: {
    apple: [{ url: '/brand/png/app-icon-ios-180.png', sizes: '180x180', type: 'image/png' }],
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="nb" suppressHydrationWarning className={cn('font-sans', geist.variable)}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <link rel="manifest" href="/manifest.webmanifest" crossOrigin="use-credentials" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="FM Admin" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="theme-color" content="#00205b" />
      </head>
      <body
        className="bg-background text-foreground min-h-screen font-sans text-[0.9375rem] sm:text-base"
        suppressHydrationWarning
      >
        <ThemeProvider>
          <AdminPublicSiteLinksProvider>
            <AdminPwaRegister />
            {children}
          </AdminPublicSiteLinksProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}