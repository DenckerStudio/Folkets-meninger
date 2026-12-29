/**
 * Statiske 308-regler for next.config — må holdes i sync med ADMIN_LEGACY_PATH_REDIRECTS
 * (rader uten remapSearch/preserveQuery). Valideres i lib/admin/legacy-redirects-next.test.ts.
 */

export type FmAdminLegacyNextRedirect = {
  source: string;
  destination: string;
  permanent: true;
};

export function buildFmAdminLegacyNextRedirects(): FmAdminLegacyNextRedirect[] {
  const rules: FmAdminLegacyNextRedirect[] = [
    {
      source: '/dashboard/admin/sak',
      destination: '/dashboard/admin/innhold/sak-avstemninger',
      permanent: true,
    },
    {
      source: '/dashboard/admin/blogg',
      destination: '/dashboard/admin/innhold/publiseringsstudio?fane=blogg',
      permanent: true,
    },
    {
      source: '/dashboard/admin/stemme-plus',
      destination: '/dashboard/admin/brukere/stemme-plus',
      permanent: true,
    },
    {
      source: '/dashboard/admin/research',
      destination: '/dashboard/admin/data/research',
      permanent: true,
    },
    {
      source: '/dashboard/admin/forslag',
      destination: '/dashboard/admin/data/appens-fremtid',
      permanent: true,
    },
    {
      source: '/dashboard/admin/innhold/ord-vs-handling',
      destination: '/dashboard/admin/innhold/publiseringsstudio?fane=ord-vs-handling',
      permanent: true,
    },
    {
      source: '/dashboard/admin/innhold/blogg',
      destination: '/dashboard/admin/innhold/publiseringsstudio?fane=blogg',
      permanent: true,
    },
    {
      source: '/dashboard/admin/oppgaver',
      destination: '/dashboard/admin',
      permanent: true,
    },
  ];

  const withWildcards: FmAdminLegacyNextRedirect[] = [];
  for (const rule of rules) {
    withWildcards.push(rule);
    const [destPath, destQuery] = rule.destination.split('?');
    if (!destQuery && rule.source !== '/dashboard/admin') {
      withWildcards.push({
        source: `${rule.source}/:path*`,
        destination: `${destPath!.replace(/\/$/, '')}/:path*`,
        permanent: true,
      });
    }
  }

  withWildcards.push({
    source: '/dashboard/admin/research/:path*',
    destination: '/dashboard/admin/data/research/:path*',
    permanent: true,
  });

  return dedupeRedirects(withWildcards);
}

function dedupeRedirects(rules: FmAdminLegacyNextRedirect[]): FmAdminLegacyNextRedirect[] {
  const seen = new Set<string>();
  const out: FmAdminLegacyNextRedirect[] = [];
  for (const rule of rules) {
    const key = `${rule.source}\0${rule.destination}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(rule);
  }
  return out;
}