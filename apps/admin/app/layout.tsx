import type { Metadata, Viewport } from 'next';
import './globals.css';
import { AdminPublicSiteLinksProvider } from '@/admin-components/admin-public-site-links-provider';
import { ThemeProvider } from '@/components/theme-provider';
import { THEME_INIT_SCRIPT } from '@/lib/preferences/theme-init-script';
import { Geist } from 'next/font/google';
import { cn } from '@/lib/utils';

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
      </head>
      <body
        className="bg-background text-foreground min-h-screen font-sans text-[0.9375rem] sm:text-base"
        suppressHydrationWarning
      >
        <ThemeProvider>
          <AdminPublicSiteLinksProvider>{children}</AdminPublicSiteLinksProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}