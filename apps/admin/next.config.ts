import path from 'node:path';
import type { NextConfig } from 'next';
import { buildFmAdminLegacyNextRedirects } from './legacy-next-redirects';

const repoRoot = path.join(__dirname, '..', '..');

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
  devIndicators: false,
  serverExternalPackages: ['@napi-rs/canvas'],
  output: 'standalone',
  outputFileTracingRoot: repoRoot,
  outputFileTracingIncludes: {
    '/*': [
      './node_modules/pdf-parse/dist/worker/**',
      './node_modules/pdfjs-dist/legacy/build/**',
    ],
  },
  transpilePackages: ['motion'],
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          ...SECURITY_HEADERS,
        ],
      },
    ];
  },
  async redirects() {
    return buildFmAdminLegacyNextRedirects();
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**.supabase.co',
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
        protocol: 'http',
        hostname: 'localhost',
        port: '3001',
        pathname: '/**',
      },
    ],
  },
};

export default nextConfig;