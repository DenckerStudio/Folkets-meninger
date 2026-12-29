import type { NextConfig } from 'next';
import { withSentryConfig } from '@sentry/nextjs';
import { ADMIN_URL } from './lib/routes';
import {
  buildEmbedContentSecurityPolicy,
  buildMainSiteContentSecurityPolicy,
} from './lib/security/content-security-policy';

const SECURITY_HEADERS = [
  {
    key: 'Strict-Transport-Security',
    value: 'max-age=63072000; includeSubDomains; preload',
  },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=(), payment=()',
  },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
] as const;

const nextConfig: NextConfig = {
  poweredByHeader: false,
  /** Speiler serverflagg til klient ved build (Coolify runtime-env alene når ikke rebuild). */
  env: {
    NEXT_PUBLIC_FM_PUBLIC_DONATIONS_ENABLED:
      process.env.NEXT_PUBLIC_FM_PUBLIC_DONATIONS_ENABLED ??
      process.env.FM_PUBLIC_DONATIONS_ENABLED ??
      '',
  },
  serverExternalPackages: ['capjs-core', 'esbuild'],
  async headers() {
    return [
      {
        source: '/(favicon\\.ico|favicon\\.svg|apple-icon\\.png|icon-.*\\.png)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=3600, must-revalidate',
          },
        ],
      },
      {
        source: '/brand/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=3600, must-revalidate',
          },
        ],
      },
      {
        // Embeddable widget: open to all hosts (the content is public and
        // votes cannot be cast inside the iframe).
        source: '/embed/:path*',
        headers: [
          {
            key: 'Content-Security-Policy',
            value: buildEmbedContentSecurityPolicy(),
          },
          ...SECURITY_HEADERS,
        ],
      },
      {
        // Everything else: block framing (clickjacking protection).
        source: '/((?!embed).*)',
        headers: [
          {
            key: 'Content-Security-Policy',
            value: buildMainSiteContentSecurityPolicy(),
          },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          ...SECURITY_HEADERS,
        ],
      },
    ];
  },
  async redirects() {
    return [
      { source: '/utforsk/reels', destination: '/dashboard/avstemninger', permanent: true },
      { source: '/utforsk', destination: '/dashboard/saker', permanent: true },
      { source: '/utforsk/:path*', destination: '/dashboard/saker/:path*', permanent: true },
      { source: '/saker/reels', destination: '/dashboard/avstemninger', permanent: true },
      { source: '/saker', destination: '/dashboard/saker', permanent: true },
      { source: '/saker/:id(\\d+)', destination: '/dashboard/sak/:id', permanent: true },
      { source: '/dashboard/utforsk/reels', destination: '/dashboard/avstemninger', permanent: true },
      { source: '/dashboard/utforsk', destination: '/dashboard/saker', permanent: true },
      { source: '/dashboard/utforsk/:path*', destination: '/dashboard/saker/:path*', permanent: true },
      { source: '/min-side', destination: '/dashboard/min-side', permanent: true },
      { source: '/varsler', destination: '/dashboard/saker', permanent: true },
      { source: '/dashboard/varsler', destination: '/dashboard/saker', permanent: false },
      { source: '/horinger', destination: '/dashboard/horinger', permanent: true },
      { source: '/horinger/:path*', destination: '/dashboard/horinger/:path*', permanent: true },
      { source: '/kalender', destination: '/dashboard/kalender', permanent: true },
      { source: '/avstemninger', destination: '/dashboard/avstemninger', permanent: true },
      { source: '/avstemninger/reels', destination: '/dashboard/avstemninger', permanent: true },
      { source: '/avstemninger/:path*', destination: '/dashboard/avstemninger/:path*', permanent: true },
      { source: '/initiativ', destination: '/dashboard/saker', permanent: true },
      { source: '/initiativ/:path*', destination: '/dashboard/saker', permanent: true },
      { source: '/dashboard/initiativ', destination: '/dashboard/saker', permanent: true },
      { source: '/dashboard/initiativ/:path*', destination: '/dashboard/saker', permanent: true },
      { source: '/forum', destination: '/dashboard/folkets-meninger', permanent: true },
      { source: '/forum/:path*', destination: '/dashboard/folkets-meninger', permanent: true },
      { source: '/dashboard/forum', destination: '/dashboard/folkets-meninger', permanent: true },
      { source: '/dashboard/forum/:path*', destination: '/dashboard/folkets-meninger', permanent: true },
      { source: '/sak/:id', destination: '/dashboard/sak/:id', permanent: true },
      { source: '/sok', destination: '/dashboard/sok', permanent: true },
      { source: '/valgomat', destination: '/dashboard/valgomat', permanent: true },
      { source: '/sammenlign', destination: '/dashboard/sammenlign', permanent: true },
      { source: '/politikere', destination: '/dashboard/politikere', permanent: true },
      { source: '/politikere/:path*', destination: '/dashboard/politikere/:path*', permanent: true },
      { source: '/representanter', destination: '/dashboard/representanter', permanent: true },
      { source: '/politiker-hub', destination: '/dashboard/politikere', permanent: true },
      { source: '/dashboard/politiker-hub', destination: '/dashboard/politikere', permanent: true },
      { source: '/dashboard/avstemninger/reels', destination: '/dashboard/avstemninger', permanent: true },
      { source: '/reels', destination: '/dashboard/avstemninger', permanent: true },
      { source: '/dashboard/reels', destination: '/dashboard/avstemninger', permanent: true },
      { source: '/dashboard/saker/reels', destination: '/dashboard/avstemninger', permanent: true },
      { source: '/dashboard/forslag', destination: '/dashboard/appens-fremtid', permanent: false },
      { source: '/forslag', destination: '/dashboard/appens-fremtid', permanent: false },
      { source: '/saksganger', destination: '/dashboard/saksganger', permanent: true },
      { source: '/sporsmal', destination: '/dashboard/sporsmal', permanent: true },
      {
        source: '/dashboard/admin',
        destination: `${ADMIN_URL}/dashboard/admin`,
        permanent: true,
      },
      {
        source: '/dashboard/admin/:path*',
        destination: `${ADMIN_URL}/dashboard/admin/:path*`,
        permanent: true,
      },
    ];
  },
  reactStrictMode: true,
  eslint: {
    ignoreDuringBuilds: false,
  },
  typescript: {
    ignoreBuildErrors: false,
  },
  // Allow access to remote image placeholder.
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'data.stortinget.no',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'upload.wikimedia.org',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'cms.folkets-meninger.no',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'supabase.heyklever.app',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'www.folkets-meninger.no',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'folkets-meninger.no',
        port: '',
        pathname: '/**',
      },
    ],
  },
  output: 'standalone',
  transpilePackages: ['motion'],
  webpack: (config, {dev}) => {
    // HMR is disabled in AI Studio via DISABLE_HMR env var.
    // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
    if (dev && process.env.DISABLE_HMR === 'true') {
      config.watchOptions = {
        ignored: /.*/,
      };
    }
    return config;
  },
};

const sentryAuthToken = process.env.SENTRY_AUTH_TOKEN?.trim();

export default sentryAuthToken
  ? withSentryConfig(nextConfig, {
      silent: true,
      telemetry: false,
      authToken: sentryAuthToken,
    })
  : nextConfig;
